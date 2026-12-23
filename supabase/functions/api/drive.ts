// 구글 드라이브 자동 백업 (v3.5.4) — 서버가 매일/매주 각자 구글 드라이브의 '나의 서재 백업' 폴더에
// 파일(.json, 다시 불러오기용)과 구글 시트(책 · 필사 · 독서 기록 · 노트 · 메모 탭)를 저장해요. 최근 15개씩 보관.
// 비밀값 (Supabase → Edge Functions → Secrets): GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
// 권한은 drive.file — 이 앱이 만든 파일과 폴더만 보고 고칠 수 있어요.
// deno-lint-ignore-file no-explicit-any
type Row = Record<string, any>;
const env = (k: string) => (Deno.env.get(k) || '').trim();
const G_TOKEN = 'https://oauth2.googleapis.com/token';
const G_FILES = 'https://www.googleapis.com/drive/v3/files';
const G_UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const KEEP = 15;
const FOLDER_NAME = '나의 서재 백업';
const kstNow = () => new Date(Date.now() + 9 * 3600e3);
const kstDay = () => kstNow().toISOString().slice(0, 10);

/* ---------- 열쇠 ---------- */
function needSecrets() {
  if (!env('GOOGLE_CLIENT_ID') || !env('GOOGLE_CLIENT_SECRET')) throw new Error('서버에 구글 드라이브 설정(GOOGLE_CLIENT_ID · GOOGLE_CLIENT_SECRET)이 아직 없어요');
}
async function tokenCall(body: Record<string, string>) {
  needSecrets();
  const res = await fetch(G_TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env('GOOGLE_CLIENT_ID'), client_secret: env('GOOGLE_CLIENT_SECRET'), ...body }) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(j.error_description || j.error || ('구글 응답 ' + res.status)); (e as any).code = j.error; throw e; }
  return j;
}
async function accessToken(admin: any, uid: string, refresh: string) {
  try { return (await tokenCall({ grant_type: 'refresh_token', refresh_token: refresh })).access_token as string; }
  catch (e) {
    if ((e as any).code === 'invalid_grant') {   // 사용자가 구글 계정에서 권한을 끊었어요
      await admin.from('drive_links').update({ refresh_token: null, updated_at: new Date().toISOString() }).eq('user_id', uid);
      throw new Error('드라이브 연결이 끊겼어요. 다시 연결해 주세요');
    }
    throw e;
  }
}
async function g(token: string, url: string, init: RequestInit = {}) {
  const res = await fetch(url, { ...init, headers: { Authorization: 'Bearer ' + token, ...(init.headers || {}) } });
  if (!res.ok) { const t = await res.text(); throw new Error('드라이브 ' + res.status + ': ' + t.slice(0, 160)); }
  return res.status === 204 ? null : res.json();
}

/* ---------- 기록 모으기 ---------- */
async function all(admin: any, table: string, uid: string, cols = '*') {
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from(table).select(cols).eq('user_id', uid).eq('deleted', false).range(from, from + 999);
    if (error) throw new Error(table + ': ' + error.message);
    out.push(...(data || [])); if (!data || data.length < 1000) break;
  }
  return out;
}
async function gather(admin: any, uid: string) {
  const [books, snippets, notes, memos, read_logs] = await Promise.all([
    all(admin, 'books', uid, 'id, data'), all(admin, 'snippets', uid, 'id, data'), all(admin, 'notes', uid, 'id, data'),
    all(admin, 'memos', uid, 'id, data'), all(admin, 'read_logs', uid, 'id, book_id, day, page, base_page')]);
  return { books, snippets, notes, memos, read_logs };
}

/* ---------- 스프레드시트(xlsx) 만들기 — 구글 드라이브가 구글 시트로 바꿔 저장 ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u8: Uint8Array) => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zip(files: { name: string; text: string }[], type: string) {
  const enc = new TextEncoder(), parts: BlobPart[] = [], central: BlobPart[] = []; let off = 0, csize = 0;
  files.forEach(f => {
    const name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, crc, true);
    h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
    parts.push(h.buffer, name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(c.buffer, name); csize += 46 + name.length; off += 30 + name.length + data.length;
  });
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, e.buffer], { type });
}
const esc = (v: unknown) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, 45000)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colName = (i: number) => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
function sheetXml(rows: unknown[][]) {
  const body = rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
    const ref = colName(ci) + (ri + 1);
    if (typeof v === 'number' && isFinite(v)) return `<c r="${ref}"><v>${v}</v></c>`;
    const t = esc(v); return t ? `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${t}</t></is></c>` : '';
  }).join('')}</row>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>${body}</sheetData></worksheet>`;
}
function xlsx(sheets: { name: string; rows: unknown[][] }[]) {
  const ns = 'http://schemas.openxmlformats.org';
  return zip([
    { name: '[Content_Types].xml', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
    { name: '_rels/.rels', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: 'xl/workbook.xml', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${ns}/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>` },
    ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, text: sheetXml(s.rows) })),
  ], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}
const BOOK_COLS = ['제목', '저자', '옮긴이', '출판사', '상태', '시작일', '완독일', '완독일수', '분량', '현재쪽수', '플랫폼', '경로', '대분류', '중분류', '개인분류', '별점', '한줄평', '수령일', '반납일', 'ISBN', '표지URL'];
const MEMO_SEP = '\n\n[메모] ';
const num = (v: unknown) => { const n = Number(v); return v !== '' && v != null && isFinite(n) ? n : v; };
function sheetOf(d: Row) {
  const title: Record<string, string> = {}; d.books.forEach((b: Row) => title[b.id] = (b.data || {})['제목'] || '');
  const split = (t: unknown) => { const s = String(t || ''), i = s.lastIndexOf(MEMO_SEP); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + MEMO_SEP.length)]; };
  const dateOf = (s: Row) => s['작성일'] || '';
  return xlsx([
    { name: '책', rows: [['ID', ...BOOK_COLS], ...d.books.map((b: Row) => { const x = b.data || {}; return [b.id, ...BOOK_COLS.map(k => ['분량', '현재쪽수', '별점', '완독일수'].includes(k) ? num(x[k]) : x[k])]; })] },
    { name: '필사', rows: [['책', '유형', '제목', '내용', '메모', '쪽수', '키워드', '인생', '공개', 'ID'],
      ...d.snippets.map((s: Row) => { const x = s.data || {}, [t, m] = split(x['내용']); return [title[x['책ID']] || '', x['유형'], x['제목'], t, m, x['쪽수'], x['키워드'], num(x['인생']), x['공개'] ? '공개' : '', s.id]; })] },
    { name: '독서기록', rows: [['날짜', '책', '여기까지(쪽)', '시작 쪽'],
      ...d.read_logs.slice().sort((a: Row, b: Row) => String(a.day).localeCompare(String(b.day))).map((l: Row) => [String(l.day), title[l.book_id] || '', l.page, l.base_page ?? ''])] },
    { name: '노트', rows: [['제목', '상태', '묶음', '키워드', '작성일', '수정일', '발행링크', '본문'],
      ...d.notes.map((n: Row) => { const x = n.data || {}; return [x['제목'], x['상태'], x['묶음'], x['키워드'], x['작성일'], x['수정일'], x['발행링크'], x['본문']]; })] },
    { name: '메모', rows: [['종류', '내용', '완료', '마감일', '마감시간', '책', '작성일'],
      ...d.memos.map((m: Row) => { const x = m.data || {}; return [x['종류'], x['내용'], x['완료'] ? '완료' : '', x['마감일'], x['마감시간'], x['책ID'] ? (title[x['책ID']] || '') : '', dateOf(x)]; })] },
  ]);
}

/* ---------- 올리기 ---------- */
async function upload(token: string, meta: Row, blob: Blob) {
  const fd = new FormData();
  fd.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
  fd.append('file', blob);
  return g(token, G_UPLOAD + '?uploadType=multipart&fields=id,name', { method: 'POST', body: fd });
}
async function ensureFolder(admin: any, uid: string, token: string, folderId: string | null) {
  if (folderId) {
    try { const f = await g(token, `${G_FILES}/${folderId}?fields=id,trashed`); if (f && !f.trashed) return folderId; } catch { /* 지워졌으면 새로 */ }
  }
  const f = await g(token, G_FILES + '?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder', description: '나의 서재 앱이 만든 백업 폴더예요' }) });
  await admin.from('drive_links').update({ folder_id: f.id }).eq('user_id', uid);
  return f.id as string;
}
async function prune(token: string, folder: string) {
  const q = encodeURIComponent(`'${folder}' in parents and trashed = false`);
  const r = await g(token, `${G_FILES}?q=${q}&orderBy=createdTime desc&pageSize=200&fields=files(id,mimeType)`);
  const files: Row[] = (r && r.files) || [];
  const old = [...files.filter(f => f.mimeType === 'application/json').slice(KEEP), ...files.filter(f => f.mimeType === 'application/vnd.google-apps.spreadsheet').slice(KEEP)];
  for (const f of old) { try { await g(token, `${G_FILES}/${f.id}`, { method: 'DELETE' }); } catch { /* 다음에 */ } }
}

/** 한 사람 백업: 파일 + 구글 시트 */
export async function driveBackupFor(admin: any, uid: string) {
  const { data: row } = await admin.from('drive_links').select('refresh_token, folder_id').eq('user_id', uid).maybeSingle();
  if (!row || !row.refresh_token) throw new Error('구글 드라이브가 연결되어 있지 않아요');
  try {
    const token = await accessToken(admin, uid, row.refresh_token);
    const folder = await ensureFolder(admin, uid, token, row.folder_id);
    const d = await gather(admin, uid);
    const stamp = kstNow().toISOString().slice(0, 16).replace('T', ' ').replace(':', '시 ') + '분';
    const name = `나의서재-백업-${kstDay()}`;
    const desc = `나의 서재 백업 ${stamp} · 책 ${d.books.length} · 필사 ${d.snippets.length}`;
    const out = { app: '나의 서재', made: new Date().toISOString(), user_id: uid, tables: d };
    await upload(token, { name: name + '.json', mimeType: 'application/json', parents: [folder], description: desc }, new Blob([JSON.stringify(out)], { type: 'application/json' }));
    await upload(token, { name, mimeType: 'application/vnd.google-apps.spreadsheet', parents: [folder], description: desc }, sheetOf(d));
    await prune(token, folder);
    const now = new Date().toISOString();
    await admin.from('drive_links').update({ last_at: now, last_name: name, last_err: null, last_err_at: null, updated_at: now }).eq('user_id', uid);
    return { name, books: d.books.length, snippets: d.snippets.length };
  } catch (e) {
    const now = new Date().toISOString();
    await admin.from('drive_links').update({ last_err: String((e as Error).message || e).slice(0, 300), last_err_at: now, updated_at: now }).eq('user_id', uid);
    throw e;
  }
}

/* ---------- 화면에서 부르는 것 ---------- */
export async function driveStatus(admin: any, uid: string) {
  const { data: r } = await admin.from('drive_links').select('refresh_token, auto, freq, folder_id, last_at, last_name, last_err, last_err_at').eq('user_id', uid).maybeSingle();
  return { ready: !!(env('GOOGLE_CLIENT_ID') && env('GOOGLE_CLIENT_SECRET')), connected: !!(r && r.refresh_token),
    auto: r ? r.auto : true, freq: r ? r.freq : 'week', folder: r ? r.folder_id : null,
    last_at: r ? r.last_at : null, last_name: r ? r.last_name : null, last_err: r ? r.last_err : null, last_err_at: r ? r.last_err_at : null };
}
/** 화면에서 받은 허락 코드(code)를 열쇠로 바꿔 보관하고, 바로 한 번 백업 */
export async function driveConnect(admin: any, uid: string, code: string) {
  if (!code) throw new Error('허락 코드가 없어요');
  const t = await tokenCall({ grant_type: 'authorization_code', code, redirect_uri: 'postmessage' });
  if (!t.refresh_token) throw new Error('구글이 자동 백업용 열쇠를 주지 않았어요. 구글 계정 → 보안 → 타사 앱 연결에서 ‘나의 서재’를 지우고 다시 연결해 주세요');
  const now = new Date().toISOString();
  const { error } = await admin.from('drive_links').upsert({ user_id: uid, refresh_token: t.refresh_token, updated_at: now }, { onConflict: 'user_id' });
  if (error) throw new Error(error.message);
  try { await driveBackupFor(admin, uid); } catch { /* 상태에 실패 이유가 남아요 */ }
  return driveStatus(admin, uid);
}
export async function driveSet(admin: any, uid: string, opt: Row) {
  const patch: Row = { updated_at: new Date().toISOString() };
  if (typeof opt.auto === 'boolean') patch.auto = opt.auto;
  if (opt.freq === 'day' || opt.freq === 'week') patch.freq = opt.freq;
  const { error } = await admin.from('drive_links').upsert({ user_id: uid, ...patch }, { onConflict: 'user_id' });
  if (error) throw new Error(error.message);
  return driveStatus(admin, uid);
}
export async function driveDisconnect(admin: any, uid: string) {
  const { data: r } = await admin.from('drive_links').select('refresh_token').eq('user_id', uid).maybeSingle();
  if (r && r.refresh_token) { try { await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(r.refresh_token), { method: 'POST' }); } catch { /* 무시 */ } }
  await admin.from('drive_links').update({ refresh_token: null, updated_at: new Date().toISOString() }).eq('user_id', uid);
  return driveStatus(admin, uid);
}

/** 예약 작업 (매시간): 때가 된 사람 몇 명씩 */
export async function driveCron(admin: any) {
  if (!env('GOOGLE_CLIENT_ID') || !env('GOOGLE_CLIENT_SECRET')) return { skipped: 'no secrets' };
  const { data } = await admin.from('drive_links').select('user_id, freq, last_at, last_err_at').eq('auto', true).not('refresh_token', 'is', null);
  const now = Date.now();
  const due = (data || []).filter((r: Row) => {
    const gap = r.freq === 'day' ? 20 * 3600e3 : 6.5 * 86400e3;
    if (r.last_err_at && now - new Date(r.last_err_at).getTime() < 3 * 3600e3) return false;   // 실패했으면 3시간 뒤 다시
    return !r.last_at || now - new Date(r.last_at).getTime() >= gap;
  }).slice(0, 8);
  const res: Row[] = [];
  for (const r of due) { try { res.push(await driveBackupFor(admin, r.user_id)); } catch (e) { res.push({ error: String((e as Error).message || e) }); } }
  return { due: due.length, res };
}

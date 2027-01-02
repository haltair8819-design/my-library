// 짝꿍이 쓴 기록 알림 (v3.13): 10분마다 확인해서, 쓰기를 멈추면 그동안 바뀐 것을 한 번에 묶어 알려요.
// · 짝꿍에게 보이는 것만 봐요: 공개한 책 · 그 책의 읽은 쪽수 · 보여주기로 고른 문장 (소식에서 숨긴 것은 빼요)
// · 지난번에 본 모습을 private.kv에 짧게 적어 두고(문장은 내용 대신 확인용 숫자만) 지금과 견줘요. 기록 표는 읽기만 해요
type Row = Record<string, any>;
type Push = { title: string; body: string; url?: string; tag?: string };
type PushTo = (admin: any, uid: string, msg: Push, pref?: string) => Promise<number>;
export type Snap = { b: Record<string, [string, string, string]>; s: Record<string, string>; l: Record<string, number> };
export type Seen = { b: Row[]; s: Row[]; l: Row[] };

const QUIET_MS = 10 * 60e3;   // 마지막으로 쓴 뒤 이만큼 조용하면 보내요
const MAX_WAIT_MS = 60 * 60e3;   // 계속 쓰고 있어도 한 시간이 넘으면 한 번 보내요
const sleeping = (now: number) => { const h = new Date(now + 9 * 3600e3).getUTCHours(); return h >= 23 || h < 8; };   // 한국 밤 11시 ~ 아침 8시

function hash(s: string) { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
const str = (v: unknown) => String(v ?? '');
export function snapOf(v: Seen): Snap {
  const out: Snap = { b: {}, s: {}, l: {} };
  v.b.forEach(r => out.b[r.id] = [str(r.data['상태']), str(r.data['별점']), str(r.data['한줄평']) && hash(str(r.data['한줄평']))]);
  v.s.forEach(r => out.s[r.id] = hash([r.data['제목'], r.data['내용'], r.data['쪽수']].map(str).join('\n')));
  v.l.forEach(r => out.l[r.id] = r.page);
  return out;
}

// 지난 모습과 견줘서 책마다 한 줄씩
export function diffLines(old: Snap, now: Snap, v: Seen, hidden: string[] = []) {
  const hid = new Set(hidden), by: Record<string, { pages: number; add: number; edit: number; book: string[] }> = {};
  const of = (id: string) => (by[id] = by[id] || { pages: 0, add: 0, edit: 0, book: [] });
  v.b.forEach(r => {
    const [st, star, line] = now.b[r.id], was = old.b[r.id], book: string[] = [];
    if (!was || was[0] !== st) {
      if (st === '완독' && !hid.has('done:' + r.id)) book.push('다 읽음');
      else if (st === '읽는중' && !hid.has('start:' + r.id)) book.push('읽기 시작');
      else if (st === '읽을예정' && !hid.has('wish:' + r.id)) book.push('읽고 싶은 책에 담음');
      else if (st === '중단' && was) book.push('읽기를 멈춤');
    }
    if (Number(star) && (!was || was[1] !== star)) book.push('별점 ' + '★'.repeat(Number(star)));
    if (line && (!was || was[2] !== line)) book.push(was && was[2] ? '한줄평 고침' : '한줄평 남김');
    if (book.length) of(r.id).book = book;
  });
  const logs: Record<string, Row[]> = {}; v.l.forEach(r => (logs[r.book_id] = logs[r.book_id] || []).push(r));
  Object.entries(logs).forEach(([bid, list]) => {
    let prev: number | null = null;
    list.sort((a, b) => str(a.day).localeCompare(str(b.day))).forEach(r => {
      const from = prev ?? r.base_page ?? 0; prev = r.page;
      if (old.l[r.id] === r.page || hid.has(`log:${bid}:${str(r.day).slice(0, 10)}`)) return;
      // 이미 알린 기록의 쪽수를 고쳤으면 늘어난 만큼만
      const n = r.page - Math.max(from, old.l[r.id] ?? 0); if (n > 0) of(bid).pages += n;
    });
  });
  v.s.forEach(r => {
    if (old.s[r.id] === now.s[r.id] || hid.has('snip:' + r.id)) return;
    if (old.s[r.id]) of(r.book_id).edit++; else of(r.book_id).add++;
  });
  const title: Record<string, string> = {}; v.b.forEach(r => title[r.id] = str(r.data['제목']).replace(/\s*\([^)]*\)\s*$/, ''));
  return Object.entries(by).filter(([id]) => title[id]).map(([id, x]) => ({ id, text: `『${title[id].length > 20 ? title[id].slice(0, 20) + '…' : title[id]}』 ` +
    [x.pages ? x.pages + '쪽 읽음' : '', ...x.book, x.add ? `새 문장 ${x.add}개` : '', x.edit ? `고친 문장 ${x.edit}개` : ''].filter(Boolean).join(' · ') }))
    .filter(x => !x.text.endsWith('』 '));
}

async function all(q: () => any): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await q().order('id').range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data || [])); if (!data || data.length < 1000) return out;
  }
}
async function visible(admin: any, uid: string): Promise<Seen> {
  const [b, s, l] = await Promise.all([
    all(() => admin.from('books').select('id, data').eq('user_id', uid).eq('shared', true).eq('deleted', false)),
    all(() => admin.from('snippets').select('id, book_id, data').eq('user_id', uid).eq('shared', true).eq('deleted', false)),
    all(() => admin.from('read_logs').select('id, book_id, day, page, base_page').eq('user_id', uid).eq('deleted', false))]);
  const ok = new Set(b.map(r => r.id));
  return { b, s: s.filter(r => ok.has(r.book_id)), l: l.filter(r => ok.has(r.book_id)) };
}
// 마지막(또는 after 뒤 처음)으로 바뀐 시각
async function edge(admin: any, uid: string, after = '') {
  const ts = await Promise.all(['books', 'snippets', 'read_logs'].map(async t => {
    let q = admin.from(t).select('updated_at').eq('user_id', uid); if (after) q = q.gt('updated_at', after);
    const { data, error } = await q.order('updated_at', { ascending: !!after }).limit(1);
    if (error) throw new Error(error.message);
    return data && data[0] ? String(data[0].updated_at) : '';
  }));
  const list = ts.filter(Boolean).sort((a, b) => Date.parse(a) - Date.parse(b));
  return (after ? list[0] : list[list.length - 1]) || '';
}

async function newsFrom(admin: any, writer: string, reader: string, pushTo: PushTo, now: number) {
  const key = `news:${writer}:${reader}`;
  const { data: raw, error } = await admin.rpc('app_kv_get', { key }); if (error) throw new Error(error.message);
  const save = async (val: string) => { const { error } = await admin.rpc('app_kv_set', { key, val }); if (error) throw new Error(error.message); };
  const [{ data: subs, error: e2 }, { data: rp }] = await Promise.all([
    admin.from('push_subs').select('prefs').eq('user_id', reader), admin.from('profiles').select('settings').eq('user_id', reader).maybeSingle()]);
  if (e2) throw new Error(e2.message);
  const want = (subs || []).some((s: Row) => !(s.prefs && s.prefs.news === false)) && ((rp && rp.settings) || {}).together !== false;
  if (!want) { if (raw) await save(''); return 'off'; }   // 꺼 둔 동안은 기억하지 않아요 → 다시 켠 뒤의 기록부터 알려요
  const last = await edge(admin, writer);
  const old = raw ? JSON.parse(raw) as { at: string; snap: Snap } : null;
  if (!last || (old && old.at === last)) return 'same';
  if (old && now - Date.parse(last) < QUIET_MS) {
    const first = await edge(admin, writer, old.at);
    if (!first || now - Date.parse(first) < MAX_WAIT_MS) return 'writing';
  }
  const v = await visible(admin, writer), snap = snapOf(v);
  await save(JSON.stringify({ at: last, snap }));   // 먼저 적어 둬서 같은 소식이 두 번 가지 않게
  if (!old) return 'first';   // 처음에는 지금 모습만 기억해요
  const { data: wp } = await admin.from('profiles').select('name, settings').eq('user_id', writer).maybeSingle();
  const lines = diffLines(old.snap, snap, v, ((wp && wp.settings) || {}).feedHidden || []);
  if (!lines.length) return 'nothing';
  const sent = await pushTo(admin, reader, { title: `${(wp && wp.name) || '짝꿍'}님이 기록을 남겼어요`,
    body: lines.slice(0, 3).map(x => x.text).join('\n') + (lines.length > 3 ? `\n외 ${lines.length - 3}권` : ''),
    url: './?view=together' + (lines.length === 1 ? '&pbook=' + encodeURIComponent(lines[0].id) : ''), tag: 'news-' + now }, 'news');
  return 'sent ' + sent;
}
export async function newsCron(admin: any, pushTo: PushTo, now = Date.now()) {
  if (sleeping(now)) return 'sleeping';
  const { data: ps, error } = await admin.from('partnerships').select('inviter, invitee').eq('status', 'accepted');
  if (error) throw new Error(error.message);
  const out: string[] = [];
  for (const p of ps || []) for (const [w, r] of [[p.inviter, p.invitee], [p.invitee, p.inviter]]) {
    try { out.push(await newsFrom(admin, w, r, pushTo, now)); } catch (e) { out.push('ERR ' + String((e as Error).message || e)); }
  }
  return out;
}

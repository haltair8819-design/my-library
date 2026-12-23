/* 스프레드시트 백업 (v3.5.3): 책 · 필사 · 독서 기록 · 노트 · 메모를 탭 하나씩 엑셀(xlsx) 파일로 — 구글 드라이브가 구글 시트로 바꿔 저장해요 */
import { S, book, sText, sMemo, type Rec } from './core'
import { readLogs, parseLog, isLogRow, type Log } from './logs'
import { makeZip } from './zip'

type Sheet = { name: string; rows: unknown[][] }
const BOOK_COLS = ['제목', '저자', '옮긴이', '출판사', '상태', '시작일', '완독일', '완독일수', '분량', '현재쪽수', '플랫폼', '경로', '대분류', '중분류', '개인분류', '별점', '한줄평', '수령일', '반납일', 'ISBN', '표지URL']

const esc = (v: unknown) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, 45000)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const colName = (i: number) => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26) } return s }
function sheetXml(rows: unknown[][]) {
  const body = rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
    const ref = colName(ci) + (ri + 1)
    if (typeof v === 'number' && isFinite(v)) return `<c r="${ref}"><v>${v}</v></c>`
    const t = esc(v); return t ? `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${t}</t></is></c>` : ''
  }).join('')}</row>`).join('')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>${body}</sheetData></worksheet>`
}
function xlsx(sheets: Sheet[]) {
  const ns = 'http://schemas.openxmlformats.org'
  const files = [
    { name: '[Content_Types].xml', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
    { name: '_rels/.rels', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${ns}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: 'xl/workbook.xml', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="${ns}/spreadsheetml/2006/main" xmlns:r="${ns}/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', text: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${ns}/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${ns}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>` },
    ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, text: sheetXml(s.rows) })),
  ]
  return makeZip(files, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
}
const num = (v: unknown) => { const n = Number(v); return v !== '' && v != null && isFinite(n) ? n : v }
const title = (id: string) => (book(id) || {} as Rec)['제목'] || ''

/** 내 기록 전체를 탭 5개짜리 스프레드시트로 */
export function backupSheet() {
  const books: Sheet = { name: '책', rows: [['ID', ...BOOK_COLS], ...S.books.map((b: Rec) => [b.ID, ...BOOK_COLS.map(k => ['분량', '현재쪽수', '별점', '완독일수'].includes(k) ? num(b[k]) : b[k])])] }
  const snips: Sheet = { name: '필사', rows: [['책', '유형', '제목', '내용', '메모', '쪽수', '키워드', '인생', '공개', 'ID'],
    ...S.snips.map((s: Rec) => [title(s['책ID']), s['유형'], s['제목'], sText(s), sMemo(s), s['쪽수'], s['키워드'], num(s['인생']), s['공개'] ? '공개' : '', s.ID])] }
  const logs: Sheet = { name: '독서기록', rows: [['날짜', '책', '여기까지(쪽)', '시작 쪽'],
    ...(readLogs().map(parseLog).filter(Boolean) as Log[]).sort((a, b) => a.date.localeCompare(b.date)).map(l => [l.date, title(l.bid), l.page, l.base ?? ''])] }
  const notes: Sheet = { name: '노트', rows: [['제목', '상태', '묶음', '키워드', '작성일', '수정일', '발행링크', '본문'],
    ...S.notes.map((n: Rec) => [n['제목'], n['상태'], n['묶음'], n['키워드'], n['작성일'], n['수정일'], n['발행링크'], n['본문']])] }
  const memos: Sheet = { name: '메모', rows: [['종류', '내용', '완료', '마감일', '마감시간', '책', '작성일'],
    ...S.memos.filter((m: Rec) => !isLogRow(m)).map((m: Rec) => [m['종류'], m['내용'], m['완료'] ? '완료' : '', m['마감일'], m['마감시간'], m['책ID'] ? title(m['책ID']) : '', m['작성일']])] }
  return xlsx([books, snips, logs, notes, memos])
}

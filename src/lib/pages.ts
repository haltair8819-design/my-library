/* 필사할 쪽 (v3.12): 읽으면서 쪽수 · 간단 메모만 먼저 적어 두고, 필사를 마치면 목록에서 빠져요
 * 저장은 memos 표의 한 줄 — 종류 '필사할쪽', 내용 "11, 12쪽 간단 메모", 책ID. 앱 안에서는 독서 기록처럼 S.logs에 따로 모아요 */
import { S, LS, emit, book, uid, resolveId, snipPage, type Rec } from './core'
import { queue, upsertLocal } from './store/local'
import { isPageRow } from './logs'
import { deleteSnip, snipFull } from './book'

export type PageItem = { m: Rec; id: string; bid: string; page: string; note: string }
const PAGE_RE = /^(?:p\.?\s*)?(\d{1,4}(?:\.\d+)?(?:\s*[,~·-]\s*\d{1,4})*)\s*(%|쪽|페이지|p(?![a-z]))?(.*)$/i
// "11, 12 간단 메모" · "164,165" · "121쪽 메모" · "45% 메모" → { page: '11, 12', note: '간단 메모' } (두 쪽은 한 항목)
export function parsePage(text: string): { page: string; note: string } | null {
  const m = PAGE_RE.exec(String(text || '').replace(/\s+/g, ' ').trim()); if (!m) return null
  let page = m[1].replace(/\s*[,·]\s*/g, ', ').replace(/\s*([~-])\s*/g, '$1'), rest = m[3]
  if (!m[2] && /^\d+$/.test(page)) {   // "11 12 메모"처럼 띄어 쓴 이어진 두 쪽
    const two = /^ (\d{1,4})\s*(?:쪽|p(?![a-z]))?(?= |$)/i.exec(rest)
    if (two && Number(two[1]) === Number(page) + 1) { page += ', ' + two[1]; rest = rest.slice(two[0].length) }
  }
  return { page: page + (m[2] === '%' ? '%' : ''), note: rest.replace(/^[\s.,:·-]+/, '').trim() }
}
export const pageName = (page: string) => /%$/.test(page) ? page : page + '쪽'
export const pageObj = (page: string) => pageName(page) + (/%$/.test(page) ? '를' : '을')
const pageText = (page: string, note: string) => (pageName(page) + ' ' + note).trim()

export function allPages(): PageItem[] {
  return (S.logs || []).filter(isPageRow).map((m: Rec) => { const r = parsePage(String(m['내용'] || '')); return r && { m, id: m.ID, bid: m['책ID'], ...r } }).filter((x: PageItem | null) => x && book(x.bid)) as PageItem[]
}
export function pagesOf(bid: string): PageItem[] {
  const b = book(bid), at = (x: PageItem) => snipPage({ '쪽수': x.page, '책ID': bid }, b) ?? 0
  return allPages().filter(x => x.bid === bid).sort((a, c) => at(a) - at(c))
}
function put(bid: string, page: string, note: string, ex?: Rec) {
  const data = { ID: ex ? ex.ID : 'T' + uid(), '종류': '필사할쪽', '내용': pageText(page, note), '완료': false, '마감일': '', '마감시간': '', '책ID': bid }
  const local = Object.assign({ '작성일': S.today }, ex || {}, data)
  upsertLocal('logs', local); queue({ fn: 'saveMemo', list: 'logs', data, local })
  return data.ID as string
}
export function addPage(bid: string, text: string) { const r = parsePage(text); if (!r) return null; const id = put(bid, r.page, r.note); emit(); return { id, ...r } }
export function editPage(id0: string, text: string) {
  const id = resolveId(id0), r = parsePage(text), x = (S.logs || []).find((m: Rec) => m.ID === id); if (!r || !x) return false
  put(x['책ID'], r.page, r.note, x); emit(); return true
}
export function removePage(id0: string) { const id = resolveId(id0); S.logs = S.logs.filter((x: Rec) => x.ID !== id); queue({ fn: 'deleteMemo', list: 'logs', id }); emit() }
// 필사를 마쳤을 때 뺄 항목: 목록에서 눌러 열었으면 그 항목, 위젯에서 왔으면 쪽수 · 메모가 같은 항목
export function pageToFinish(bid: string, page: string, note: string, id0?: string): PageItem | undefined {
  const list = pagesOf(bid)
  if (id0) { const id = resolveId(id0); return list.find(x => x.id === id) }
  const want = parsePage(page); return want ? list.find(x => x.page === want.page && x.note === note.trim()) : undefined
}

/* ----- 쪽수만 적어 둔 예전 필사 → 필사할 쪽으로 옮기기 ----- */
// 쪽수 칸이 비어 있고, 모든 줄이 '쪽수' 또는 '쪽수 + 짧은 메모'인 필사만
export function pagesInSnip(s: Rec): { page: string; note: string }[] | null {
  if (String(s['쪽수'] ?? '').trim() || !['인용', '메모'].includes(s['유형'] || '인용')) return null
  const lines = String(s['내용'] || '').split('\n').map(x => x.trim()).filter(Boolean); if (!lines.length) return null
  const out = lines.map(l => /^(p\.?\s*)?\d{1,4}(\s*[,~·-]\s*\d{1,4})*\s*(쪽|페이지|p|%)?(\s|$)/i.test(l) ? parsePage(l) : null)
  return out.every(x => x && x.note.length <= 30) ? out as { page: string; note: string }[] : null
}
export type OldPages = { s: Rec; list: { page: string; note: string }[] }
export const oldPages = (bid?: string): OldPages[] => S.snips.filter((s: Rec) => (!bid || s['책ID'] === bid) && book(s['책ID'])).map((s: Rec) => ({ s, list: pagesInSnip(s) })).filter((x: { list: unknown }) => x.list) as OldPages[]
// 옮기기: 새 항목을 먼저 넣고, 그다음에 원래 필사를 지움 표시 (되돌리는 함수를 돌려줘요)
export function movePages(x: OldPages): { n: number; undo: () => void } {
  const bid = x.s['책ID'], have = new Set(pagesOf(bid).map(p => p.page + '|' + p.note)), ids: string[] = []
  x.list.forEach(p => { const k = p.page + '|' + p.note; if (!have.has(k)) { have.add(k); ids.push(put(bid, p.page, p.note)) } })
  deleteSnip(x.s.ID); emit()
  return { n: x.list.length, undo: () => { upsertLocal('snips', x.s); queue({ fn: 'saveSnippet', data: snipFull(x.s, {}), local: x.s }); ids.forEach(removePage); emit() } }
}
export const pagesCount = () => allPages().length
export const hasOldPages = () => oldPages().length > 0

/* ----- 위젯 「필사할 쪽」의 '앱으로 보내기' (v3.14) -----
 * 주소: /?quick=pages#p=번호~책~쪽수~메모!번호~책~… (책 = 책ID, 없으면 '=제목'). 글이 서버 기록에 안 남게 # 뒤에 담아요 */
const HASH0 = typeof location === 'undefined' ? '' : location.hash   // 앱이 켜지면서 주소가 정리되기 전에 읽어 두기
export type SentPage = { key: string; bid: string; name: string; page: string; note: string }
const plain = (s: unknown) => String(s || '').replace(/\s+/g, '').toLowerCase()
export function readSent(hash = HASH0): SentPage[] {
  const dec = (x: string) => { try { return decodeURIComponent(x || '') } catch { return '' } }
  return (/^#p=(.+)$/.exec(hash)?.[1] || '').split('!').slice(0, 200).map(row => {
    const [no, bk, pg, nt] = row.split('~'), named = (bk || '').startsWith('='), name = named ? dec(bk.slice(1)) : '', id = named ? '' : dec(bk), r = parsePage(dec(pg))
    const same = named ? S.books.filter((b: Rec) => plain(b['제목']) === plain(name)) : [], b = named ? (same.length === 1 ? same[0] : null) : book(id)
    return r && { key: [no, id || name, r.page, dec(nt)].join('|').slice(0, 300), bid: b ? b.ID : '', name: b ? b['제목'] : name || '책을 못 찾은 쪽', page: r.page, note: dec(nt).replace(/\s+/g, ' ').trim().slice(0, 120) }
  }).filter(Boolean) as SentPage[]
}
const SENT_KEY = 'widget_sent_v1'
const sentKeys = (): string[] => { try { return JSON.parse(LS.get(SENT_KEY) || '[]') || [] } catch { return [] } }
// 새로 넣을 것 · 이미 목록에 있는 것 · 예전에 넣었거나 필사까지 마친 것으로 나누기
export function sortSent(list: SentPage[]) {
  const keys = new Set(sentKeys()), fresh: SentPage[] = [], have: SentPage[] = [], past: SentPage[] = [], seen = new Set<string>()
  list.forEach(x => {
    const k = [x.bid || x.name, x.page, x.note].join('|'), at = parsePage(x.page)!.page
    if (seen.has(k)) return
    seen.add(k)
    if (x.bid && pagesOf(x.bid).some(p => p.page === at && p.note === x.note)) have.push(x)
    else if (keys.has(x.key) || (x.bid && x.note && S.snips.some((s: Rec) => s['책ID'] === x.bid && parsePage(String(s['쪽수'] ?? ''))?.page === at && String(s['제목'] || '').trim() === x.note))) past.push(x)
    else fresh.push(x)
  })
  return { fresh, have, past }
}
export function takeSent(list: SentPage[], where: Record<string, string>) {
  const done = list.filter(x => x.bid || where[x.name])
  done.forEach(x => put(x.bid || where[x.name], x.page, x.note))
  LS.set(SENT_KEY, JSON.stringify([...new Set([...done.map(x => x.key), ...sentKeys()])].slice(0, 500)))
  emit(); return done.length
}

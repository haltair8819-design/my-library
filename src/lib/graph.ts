/* 독서 연결망 자료: 기간 고르기 · 키워드가 함께 나온 횟수 (그림은 sky.ts, v3.8) */
import { S, book, uniq, splitKw, type Rec } from './core'
import { splitAuthors } from './book'
import { isTree, leafColor } from './tree'
import { isPaper, inkColor } from './paper'

// 지금 보는 것: 키워드(cur)나 책(book) 하나와 함께 고른 키워드(other), 또는 색 묶음(hl) · 저자나 개인분류(grp: 'a:이름' · 'c:이름')
// top = 보여줄 키워드 수 (0 = 전체), au · cat = '책과 주제'에 저자 · 개인분류 점도 넣기. 그리는 일은 sky.ts
type GState = { mode: 'topic' | 'book'; top: number; cur: string; other: string; book: string; hl: number | null; grp: string; opt: { au: boolean; cat: boolean }; q: string; period: { y: string; m: string } }
export const G: GState = { mode: 'topic', top: 10, cur: '', other: '', book: '', hl: null, grp: '', opt: { au: false, cat: false }, q: '', period: { y: '', m: '' } }
// 밤하늘에서 잘 보이는 주제 8색 (묶음 크기 순서대로), 그 밖은 회색
const NIGHT = ['#7db4f5', '#f2a06f', '#5fd0a0', '#f0c24f', '#f09dbd', '#8bd06a', '#b3a8f5', '#f08a86']
export const clusterColor = (i: number | undefined) => isTree() ? leafColor(i) : isPaper() ? inkColor(i) : (i != null && NIGHT[i]) || '#9fb0c6'

/* 기간 고르기 (v2.12.1): 전체 · 연도 · 월 — 그 책을 읽은 때(완독일, 없으면 시작일) 기준
 * 날짜가 없는 책은 기간을 고르면 빠지고, 지금 읽는 중인 책은 '지금 읽는 중' 칸에 따로 */
export const bookDay = (b: Rec | undefined) => (!b || b['상태'] === '읽는중' || b['상태'] === '읽을예정') ? '' : String(b['완독일'] || b['시작일'] || '').slice(0, 10)
export const snipDay = (s: Rec) => bookDay(book(s['책ID']))
export const gReading = () => G.period.y === 'reading'
const gPrefix = () => G.period.y && !gReading() ? (G.period.m ? `${G.period.y}-${G.period.m}` : G.period.y) : ''
const isReadingBook = (b: Rec | undefined) => !!b && b['상태'] === '읽는중'
export function gSnips(): Rec[] { if (gReading()) return S.snips.filter((s: Rec) => isReadingBook(book(s['책ID']))); const p = gPrefix(); return p ? S.snips.filter((s: Rec) => snipDay(s).startsWith(p)) : S.snips }
export function gBooks(): Rec[] { if (gReading()) return S.books.filter(isReadingBook); const p = gPrefix(); return p ? S.books.filter((b: Rec) => bookDay(b).startsWith(p)) : S.books }
export function gPeriodLabel() { return gReading() ? '지금 읽는 중인' : `${G.period.y}년${G.period.m ? ' ' + Number(G.period.m) + '월' : ''}에 읽은` }
export function gYears() { return uniq(S.snips.map((s: Rec) => snipDay(s).slice(0, 4)).filter((y: string) => /^\d{4}$/.test(y))).sort().reverse() as string[] }

/* 키워드끼리 얼마나 함께 나오나 + 주제 묶음 (데이터가 바뀔 때만 다시 계산) */
export type Cluster = { i: number; kws: string[]; loners: boolean }
export type Topic = { cnt: Record<string, number>; co: Record<string, number>; nb: Record<string, Record<string, number>>; kwBooks: Record<string, Record<string, number>>; bookKw: Record<string, Record<string, number>>; clusters: Cluster[]; clusterOf: Record<string, number>; ranked: string[] }
let TOPIC: Topic | null = null, TOPIC_KEY = ''
export function topicData(): Topic {
  const SN = gSnips()
  const key = gPrefix() + (gReading() ? 'R' : '') + '|' + SN.length + ':' + SN.reduce((t: number, s: Rec) => t + String(s['키워드'] || '').length, 0)
  if (TOPIC && TOPIC_KEY === key) return TOPIC
  const cnt: Record<string, number> = {}, co: Record<string, number> = {}, kwBooks: Record<string, Record<string, number>> = {}, bookKw: Record<string, Record<string, number>> = {}
  SN.forEach(s => {
    const ks = uniq(splitKw(s['키워드'])); const bid = s['책ID']
    ks.forEach(k => { cnt[k] = (cnt[k] || 0) + 1; (kwBooks[k] = kwBooks[k] || {})[bid] = (kwBooks[k][bid] || 0) + 1; (bookKw[bid] = bookKw[bid] || {})[k] = (bookKw[bid][k] || 0) + 1 })
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
      const [a, b] = [ks[i], ks[j]].sort(); const kk = a + '\u0001' + b; co[kk] = (co[kk] || 0) + 1
    }
  })
  // 연관 강도: 함께 나온 횟수를 두 키워드 크기로 나눠서, '사랑'처럼 어디에나 있는 말이 모두를 삼키지 않게
  const nb: Record<string, Record<string, number>> = {}; Object.keys(cnt).forEach(k => nb[k] = {})
  const addW = (a: string, b: string, w: number) => { nb[a][b] = (nb[a][b] || 0) + w; nb[b][a] = (nb[b][a] || 0) + w }
  Object.entries(co).forEach(([kk, w]) => { const [a, b] = kk.split('\u0001'); addW(a, b, w / Math.sqrt(cnt[a] * cnt[b])) })
  Object.values(bookKw).forEach(m => { const ks = Object.keys(m); if (ks.length > 40) return
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) addW(ks[i], ks[j], 0.15 / Math.sqrt(cnt[ks[i]] * cnt[ks[j]])) })
  // 주제 묶기 (모듈성 최대화 한 단계)
  const ks = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a] || a.localeCompare(b))
  const deg: Record<string, number> = {}; ks.forEach(k => deg[k] = Object.values(nb[k]).reduce((a, b) => a + b, 0))
  const m2 = ks.reduce((t, k) => t + deg[k], 0) || 1
  const com: Record<string, string> = {}, tot: Record<string, number> = {}; ks.forEach(k => { com[k] = k; tot[k] = deg[k] })
  for (let it = 0, moved = true; moved && it < 30; it++) {
    moved = false
    ks.forEach(k => {
      const cur = com[k], links: Record<string, number> = {}
      Object.entries(nb[k]).forEach(([o, w]) => links[com[o]] = (links[com[o]] || 0) + w)
      tot[cur] -= deg[k]
      let best = cur, gain = (links[cur] || 0) - tot[cur] * deg[k] / m2
      Object.entries(links).forEach(([c, w]) => { const g = w - tot[c] * deg[k] / m2; if (g > gain + 1e-9) { gain = g; best = c } })
      tot[best] += deg[k]; if (best !== cur) { com[k] = best; moved = true }
    })
  }
  const groups: Record<string, string[]> = {}; ks.forEach(k => { if (deg[k] > 0) (groups[com[k]] = groups[com[k]] || []).push(k) })
  const cl = Object.values(groups).map(g => ({ kws: g, size: g.reduce((t, k) => t + cnt[k], 0) }))
  // 색은 8개뿐이라, 작은 묶음은 가장 많이 이어진 묶음에 합쳐서 8개 이하로
  while (cl.length > 8) {
    cl.sort((a, b) => a.size - b.size)
    const small = cl.shift()!
    let best = cl[0], bw = -1
    cl.forEach(c => { let w = 0; c.kws.forEach(k => small.kws.forEach(o => { w += (nb[k][o] || 0) })); if (w > bw) { bw = w; best = c } })
    best.kws = best.kws.concat(small.kws); best.size += small.size
  }
  const loners = ks.filter(k => !(deg[k] > 0))   // 다른 키워드와 한 번도 같이 안 나온 것 → 회색
  const clusters: Cluster[] = cl.map(c => ({ i: 0, loners: false, kws: c.kws.sort((a, b) => cnt[b] - cnt[a]), size: c.size }))
    .sort((a, b) => b.size - a.size || a.kws[0].localeCompare(b.kws[0]))
  if (loners.length) clusters.push({ i: 99, kws: loners, loners: true })
  const clusterOf: Record<string, number> = {}; clusters.forEach((c, i) => { c.i = c.loners ? 99 : i; c.kws.forEach((k: string) => clusterOf[k] = c.i) })
  TOPIC = { cnt, co, nb, kwBooks, bookKw, clusters, clusterOf, ranked: ks }; TOPIC_KEY = key
  return TOPIC
}
// 전체 필사의 키워드 수 (기간과 상관없이, 글쓰기 '필사 넣기'에서 씀)
export function keywordCounts() { const c: Record<string, number> = {}; S.snips.forEach((s: Rec) => uniq(splitKw(s['키워드'])).forEach(k => c[k] = (c[k] || 0) + 1)); return c }
export const pairCount = (T: Topic, a: string, b: string) => T.co[a < b ? a + '\u0001' + b : b + '\u0001' + a] || 0
export function relatedKw(k: string, n: number) {
  const T = topicData()
  return Object.keys(T.nb[k] || {}).map(o => ({ k: o, c: pairCount(T, k, o), w: T.nb[k][o] }))
    .filter(x => x.c > 0).sort((a, b) => b.c - a.c || b.w - a.w).slice(0, n)
}
// 지금 보는 것과 함께 나온 키워드 (그림에는 6개, 아래 단추에는 더 많이)
export function around(n = 6): { k: string; c: number }[] {
  if (G.cur) return relatedKw(G.cur, n)
  const T = topicData()
  return Object.entries(T.bookKw[G.book] || {}).sort((a, b) => b[1] - a[1] || T.cnt[b[0]] - T.cnt[a[0]]).slice(0, n).map(([k, c]) => ({ k, c }))
}
// 주제가 겹치는 책: 이 책의 주요 키워드 15개 중 2개 이상을 나눈 책
export function alike(id: string): Record<string, number> {
  const T = topicData(), m: Record<string, number> = {}
  Object.entries(T.bookKw[id] || {}).sort((a, b) => b[1] - a[1]).slice(0, 15).forEach(([k]) => Object.keys(T.kwBooks[k] || {}).forEach(o => { if (o !== id) m[o] = (m[o] || 0) + 1 }))
  return Object.fromEntries(Object.entries(m).filter(([, n]) => n >= 2))
}
// 책이 2권 이상인 저자('a:') · 개인분류('c:')와 그 책들
export function groups(kind: 'a' | 'c'): [string, Rec[]][] {
  const m: Record<string, Rec[]> = {}
  gBooks().forEach(b => (kind === 'a' ? splitAuthors(b['저자']) : [String(b['개인분류'] || '').trim()]).forEach(x => { if (x) (m[x] = m[x] || []).push(b) }))
  return Object.entries(m).filter(([, bs]) => bs.length >= 2).map(([x, bs]) => [kind + ':' + x, bs])
}
// 가장 많이 이어진 짝 (문장이 많은 키워드를 앞에)
export function topPairs(n: number): [string, string, number][] {
  const T = topicData()
  return Object.entries(T.co).sort((a, b) => b[1] - a[1]).slice(0, n).map(([kk, c]) => { const [a, b] = kk.split('\u0001'); return T.cnt[a] >= T.cnt[b] ? [a, b, c] : [b, a, c] })
}
// 지금 보는 것의 문장: 낱말이 글에 바로 나오고 길이가 알맞은 것부터, 책을 번갈아
export function picked(): { list: Rec[]; books: number } {
  if (G.hl != null) {
    const set = new Set(topicData().clusters.find(c => c.i === G.hl)?.kws), L = gSnips().filter(s => splitKw(s['키워드']).some(k => set.has(k)))
    return { list: L, books: new Set(L.map(s => s['책ID'])).size }
  }
  const ws = [G.cur, G.other].filter(Boolean)
  const L = gSnips().filter(s => (!G.book || s['책ID'] === G.book) && (!ws.length || (ks => ws.every(w => ks.includes(w)))(splitKw(s['키워드']))))
  if (G.book) return { list: L, books: 1 }
  const score = new Map(L.map(s => { const t = String(s['내용'] || ''); return [s, ws.reduce((n, w) => n + ((t + s['제목']).includes(w) ? 1 : 0), 0) + (t.length > 40 && t.length < 330 ? .6 : 0)] }))
  L.sort((a, b) => score.get(b)! - score.get(a)!)
  const by = new Map<string, Rec[]>(); L.forEach(s => by.set(s['책ID'], [...(by.get(s['책ID']) || []), s]))
  const out: Rec[] = []; for (let r = 0; out.length < L.length; r++) for (const a of by.values()) if (a[r]) out.push(a[r])
  return { list: out, books: by.size }
}

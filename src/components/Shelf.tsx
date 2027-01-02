/* 서재 책장 보기 (v3.8): 세로로 꽂기(두께 = 쪽수, 색 = 대분류) · 달마다 쌓기
 * 같은 시리즈와 같은 글쓴이의 책은 같은 옷을 입어요. 고른 보기와 순서는 이 기기에만 저장 */
import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { LS, emit, snipsOf, platOf, progressOf, bookTones, type Rec } from '../lib/core'
import { go } from '../lib/nav'
import { realOn, useReal, type Hue, type Real } from '../lib/spines'

/* ===== 보기 방식 ===== */
export const shelfOn = () => LS.get('lib_view') === 'shelf'
export const pileOn = () => LS.get('lib_pile') === '1'   // 설정 → 화면에서 켜고 꺼요
export const setPile = (v: boolean) => { LS.set('lib_pile', v ? '1' : ''); emit() }
/** 목록(PC는 표지) ⇄ 책장: 눌러도 되고 좌우로 밀어도 돼요 */
export function ShelfSwitch({ first }: { first: string }) {
  const on = shelfOn(), from = useRef<number | null>(null), slid = useRef(false)
  const set = (v: boolean) => { if (v !== shelfOn()) { LS.set('lib_view', v ? 'shelf' : 'list'); emit() } }
  const click = (v: boolean) => { if (slid.current) slid.current = false; else set(v) }
  return <div className={'bs-sw' + (on ? ' r' : '')} role="group" aria-label="보기 방식"
    onPointerDown={e => { from.current = e.clientX; slid.current = false }}
    onPointerMove={e => { const d = from.current === null ? 0 : e.clientX - from.current; if (Math.abs(d) > 24) { from.current = null; slid.current = true; set(d > 0) } }}
    onPointerUp={() => { from.current = null }} onPointerCancel={() => { from.current = null }} onPointerLeave={() => { from.current = null }}>
    <button type="button" className={on ? '' : 'on'} aria-pressed={!on} onClick={() => click(false)}>
      <svg viewBox="0 0 24 24" aria-hidden="true">{first === '목록' ? <path d="M4 6h16M4 12h16M4 18h16" /> : <path d="M4 4h6v7H4zM14 4h6v7h-6zM4 15h6v5H4zM14 15h6v5h-6z" />}</svg>{first}</button>
    <button type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => click(true)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4v16H5zM9 7h4v13H9zM14.2 6.6l3.6-1 3.4 13.3-3.6 1zM3 20h18" /></svg>책장</button>
  </div>
}

/* ===== 책 하나의 겉모습 ===== */
// 대분류마다 [파스텔, 더 옅은 색, 조금 진한 파스텔, 진한 색(글자색)]
const COLORS: Record<string, [string, string, string, string]> = {
  '한국 문학': ['#f1c6c9', '#f9e3e2', '#e5a3aa', '#7a3040'], '해외 문학': ['#bbd2ea', '#dfeaf6', '#92b5d9', '#244a73'],
  '인문학': ['#c2dcc5', '#e3f0e3', '#97c09f', '#2b573b'], '경제/경영': ['#f5e0a0', '#fbf1d0', '#e8c870', '#69500f'],
  '자기계발': ['#f7ccae', '#fce7d7', '#eba981', '#82411a'], '역사/문화': ['#dac8b4', '#efe5d9', '#c0a78b', '#57402d'],
  '과학': ['#b3dddc', '#ddf1f0', '#85c2c1', '#1b5759'], '예술/대중문화': ['#d4c5e8', '#ece4f6', '#b39dd5', '#4c3776'],
  '정치/사회': ['#c8cfdc', '#e6e9ef', '#a1abbe', '#37425a'], '기타': ['#dad7ce', '#eeece6', '#bbb7ab', '#4b483f'],
}
const ORDER = Object.keys(COLORS)
const str = (v: unknown) => String(v ?? '').trim()
const catOf = (b: Rec) => { const c = str(b['대분류']); return COLORS[c] ? c : '기타' }
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h }
const seed = (b: Rec) => hash(str(b['제목']).replace(/[\s:]*[0-9]+$/, '') + str(b['저자']))   // 끝 번호를 떼서 시리즈는 같은 값
function skin(b: Rec) {
  const k = seed(b) >>> 3, v = k % 9, [p, l, m, i] = COLORS[catOf(b)], deco = ['plain', 'rule', 'dot'][(k >>> 4) % 3]
  const same = realOn(), tone = same ? null : bookTones(catOf(b))   // 실제 책등을 켜면 디자인과 상관없이 같은 색
  if (tone) {   // 은하수 · 숲 테마: 책마다 밤하늘과 숲의 다른 자리를 잘라 입혀요
    const h = hash(str(b['제목'])), pale = v === 2 || v === 5 || v === 7
    return { cls: (v === 8 ? 'band' : deco) + (pale ? ' pale' : ''), style: { '--b': pale ? tone[2] : tone[v % 2], '--at': `${h % 720}px`, '--up': `${(h >>> 9) % 720}px` } as CSSProperties }
  }
  const [bg, tx, pt, su, cls] = v < 2 ? [p, i, i, i + 'c0', deco] : v < 4 ? [l, i, m, i + 'b8', deco] : v < 5 ? [m, i, i, i + 'd0', deco]
    : v < 6 ? [l, i, m, i, 'band'] : [i, l, m, p, deco]
  return { cls: (same ? 'hue ' : '') + cls, style: { '--b': bg, '--t': tx, '--l': pt, '--s': su, '--c': su } as CSSProperties }
}
/** 실제 책등을 켰는데 사진이 없는 책: 표지에서 뽑은 색으로 */
function dress(b: Rec, hue?: Hue) {
  if (!hue) return skin(b)
  return { cls: 'hue ' + ['band', 'rule', 'dot', 'plain'][(seed(b) >>> 3) % 4], style: { '--b': hue.b, '--t': hue.t, '--l': hue.l, '--s': hue.s, '--c': hue.c } as CSSProperties }
}
const pages = (b: Rec) => Number(b['분량']) || 0
type Pg = (b: Rec) => number   // 쪽수가 없으면 평균으로 그리기
const thick = (n: number) => realOn() ? Math.round(Math.max(15, Math.min(70, 5 + n * .052))) : Math.round(Math.min(110, 7 + n * .088))   // 실제 책등 옆에서는 진짜 두께에 가깝게
const tall = (b: Rec) => (realOn() ? 216 : 190) + (seed(b) >>> 5) % 5 * 7
// 글쓴이는 한 사람만, 긴 이름은 마지막 낱말만
function author(b: Rec) {
  const a = str(b['저자']).split(',')[0].replace(/ 외$/, '').replace(/\(.*/, '').trim()
  return a.replace(/\s/g, '').length > 4 ? a.split(' ').pop() || '' : a.replace(/\s/g, '')
}
const monthOf = (b: Rec) => {
  if (b['상태'] === '읽는중') return '읽는 중'
  if (b['상태'] === '읽을예정') return '읽고 싶은'
  const d = str(b['완독일'] || b['시작일'])
  return /^\d{4}-\d\d/.test(d) ? `${d.slice(0, 4)}. ${Number(d.slice(5, 7))}` : '날짜 없음'
}

/* ===== 책등 ===== */
// 글자를 한 자씩 세워 쌓아요 (세로쓰기는 글꼴에 따라 잘리거나 겹쳐서)
const wordsOf = (t: string) => t.replace(/[()[\]…:?,]/g, ' ').replace(/['‘’"“”]/g, '').trim().split(/\s+/).filter(Boolean)
const lenOf = (ws: string[]) => ws.reduce((n, w) => n + w.length * 1.07, 0) + Math.max(0, ws.length - 1) * .42
function halves(ws: string[]): [string[], string[], number] {
  let best: [string[], string[], number] = [ws, [], lenOf(ws)]
  for (let i = 1; i < ws.length; i++) { const q = Math.max(lenOf(ws.slice(0, i)), lenOf(ws.slice(i))); if (q < best[2]) best = [ws.slice(0, i), ws.slice(i), q] }
  return best
}
const Col = ({ ws, cls }: { ws: string[]; cls: string }) => <span className={cls}>{ws.map((w, i) => [i ? <u key={'u' + i} /> : null, ...[...w].map((c, j) => <b key={i + '-' + j}>{c}</b>)])}</span>
type SpineProps = { b: Rec; n: number; on: boolean; real?: Real; hue?: Hue; open: boolean; lean: boolean; onPick: (id: string) => void }
function Spine({ b, n, hue, open, lean, onPick }: SpineProps) {
  const w = thick(n), h = tall(b), { cls, style } = dress(b, hue), a = author(b), ws = wordsOf(str(b['제목'])), dot = cls.includes('dot') ? 15 : 0
  const capH = cls.includes('band') && w >= 20 ? Math.round(Math.max(h * .26, a.length * 11 + 22)) : 0, top = (capH ? capH + 12 : 16) + dot
  const aH = a && !capH ? a.length * 10.8 + (cls.includes('rule') ? 24 : 18) : 0, [h1, h2, hl] = halves(ws), L = Math.max(1, lenOf(ws))
  // 글쓴이를 넣을지 · 한 줄인지 두 줄인지: 제목이 12px 이상 되는 첫 번째, 없으면 가장 큰 것
  const opts = ([[true, false], [false, false], [true, true], [false, true]] as const).map(([au, two]) => {
    const room = h - top - (au ? aH + 8 : 12)
    return { au, two, f: two ? Math.min(14.5, (w - 4) / 2.3, room / Math.max(1, hl)) : Math.min(18, w * .42, (w - 3) / 1.05, room / L) }
  })
  const o = opts.find(x => x.f >= 12) || opts.reduce((m, x) => x.f > m.f + .3 ? x : m)
  return <button type="button" className={`bs-bk ${cls}${open ? ' on' : ''}${lean ? ' lean' : ''}`} aria-expanded={open}
    aria-label={[str(b['제목']), str(b['저자']), pages(b) ? pages(b) + '쪽' : '쪽수 없음'].filter(Boolean).join(', ')}
    style={{ ...style, width: w, height: h, marginLeft: lean ? Math.round(h * .07) : undefined }} onClick={() => onPick(b.ID)}>
    {capH > 0 && <i className="cp" style={{ height: capH }}>{a && <Col ws={[a]} cls="an" />}</i>}
    <span className="tt" style={{ top, fontSize: o.f.toFixed(2) + 'px' }}>{o.two ? <><Col ws={h2} cls="co" /><Col ws={h1} cls="co" /></> : <Col ws={ws} cls="co" />}</span>
    {o.au && aH > 0 && <Col ws={[a]} cls="au" />}
    {b['상태'] === '읽는중' && <i className="rib" />}
  </button>
}
/** 실제 책등 사진: 너비는 사진 비율 그대로 */
const realW = (b: Rec, x: Real) => Math.max(10, Math.round(tall(b) * x.r))
function RealSpine({ b, real, open, lean, onPick }: SpineProps & { real: Real }) {
  const h = tall(b)
  return <button type="button" className={`bs-bk real${open ? ' on' : ''}${lean ? ' lean' : ''}`} aria-expanded={open}
    aria-label={[str(b['제목']), str(b['저자']), pages(b) ? pages(b) + '쪽' : '쪽수 없음'].filter(Boolean).join(', ')}
    style={{ width: realW(b, real), height: h, marginLeft: lean ? Math.round(h * .07) : undefined }} onClick={() => onPick(b.ID)}>
    <img src={real.src} alt="" />{b['상태'] === '읽는중' && <i className="rib" />}</button>
}
const One = (p: SpineProps) => p.real ? <RealSpine {...p} real={p.real} /> : <Spine {...p} />
const SpineM = memo(One, (p, q) => p.b === q.b && p.real?.src === q.real?.src && p.on === q.on && p.hue?.b === q.hue?.b && p.n === q.n && p.open === q.open && p.lean === q.lean && p.b['상태'] === q.b['상태'])

/* ===== 누른 책 카드 ===== */
function Card({ b, real, onClose }: { b: Rec; real?: Real; onClose: () => void }) {
  const p = b['상태'] === '읽는중' ? progressOf(b) : null, n = snipsOf(b.ID).length, done = str(b['완독일'])
  const state = b['상태'] === '완독' ? (done ? done.slice(0, 10).replaceAll('-', '.') + ' 완독' : '완독') : b['상태'] === '읽는중' ? '읽는 중' : b['상태'] === '읽을예정' ? '읽고 싶은 책' : str(b['상태'])
  return <div className="bs-open">
    <div className={'cv' + (realOn() ? ' hue' : '')} style={skin(b).style}>{b['표지URL'] ? <img src={b['표지URL']} alt="" /> : b['제목']}</div>
    <div className="tx"><h3>{b['제목']}</h3>
      <p>{[b['저자'], b['대분류']].filter(Boolean).join(' · ')}</p>
      <p>{[pages(b) ? pages(b).toLocaleString() + '쪽' : '쪽수를 아직 안 적었어요', state, platOf(b), b['별점'] ? '★'.repeat(Number(b['별점']) || 0) : '', n ? '필사 · 생각 ' + n : ''].filter(Boolean).join(' · ')}</p>
      {p && <div className="mini-bar"><i style={{ width: p.pct + '%' }} /></div>}
      <button type="button" className="btn" onClick={() => go('book', b.ID)}>책 열기</button>
      {real?.link && <a className="bs-yes" href={real.link} target="_blank" rel="noreferrer">예스24에서 보기</a>}</div>
    <button type="button" className="x" aria-label="닫기" onClick={onClose}>✕</button>
  </div>
}

/* ===== 책장 ===== */
type Sort = 'new' | 'cat' | 'thick'
type PartProps = { rows: Rec[]; pg: Pg; real: Map<string, Real>; hue: Map<string, Hue>; open: string; pick: (id: string) => void }
function Rows({ rows, pg, real, hue, open, pick, sort, width }: PartProps & { sort: Sort; width: number }) {
  const out: ReactNode[] = [], W = width - 2, pad = W > 700 ? 40 : 24
  const wide = (b: Rec) => { const x = real.get(b.ID); return x ? realW(b, x) : thick(pg(b)) }
  let i = 0, last: string | null = null
  while (i < rows.length) {
    const first = i, marks: ReactNode[] = []; let x = pad / 2, end = x
    while (i < rows.length && (i === first || x + wide(rows[i]) <= W - pad / 2)) {
      const b = rows[i], k: string | null = sort === 'cat' ? catOf(b) : sort === 'thick' ? null : monthOf(b)
      if (k && (k !== last || i === first) && (x >= end - 1 || i === first)) { marks.push(<span key={b.ID} style={{ left: x }}>{k}</span>); end = x + k.length * 9 + 20 }
      last = k; x += wide(b) + 1; i++
    }
    const line = rows.slice(first, i), tail = line[line.length - 1]
    const lean = line.length > 2 && W - pad / 2 - x > 34 && tail.ID !== open   // 자리가 남는 줄은 마지막 책을 살짝 기대요
    out.push(<div key={first}>
      <div className="bs-row">{line.map(b => <SpineM key={b.ID} b={b} n={pg(b)} on={realOn()} real={real.get(b.ID)} hue={hue.get(b.ID)} open={b.ID === open} lean={lean && b === tail} onPick={pick} />)}</div>
      <div className="bs-board" />
      {sort !== 'thick' && <div className="bs-marks">{marks}</div>}
      {line.map(b => b.ID === open && <Card key={b.ID} b={b} real={real.get(b.ID)} onClose={() => pick(b.ID)} />)}
    </div>)
  }
  return <div className="bs-case">{out}</div>
}
function Piles({ rows, pg, real, hue, open, pick }: PartProps) {
  const M = new Map<string, Rec[]>(); rows.forEach(b => { const k = monthOf(b); M.set(k, [...(M.get(k) || []), b]) })
  const cur = rows.find(b => b.ID === open)
  return <>{cur && <div className="bs-opened"><Card b={cur} real={real.get(cur.ID)} onClose={() => pick(cur.ID)} /></div>}
    <div className="bs-case"><div className="bs-piles">{[...M].map(([k, a]) => <div className="bs-pl" key={k}>
      {a.slice().sort((x, y) => pg(x) - pg(y)).map(b => { const { cls, style } = dress(b, hue.get(b.ID)), h = hash(str(b['제목'])), x = real.get(b.ID)
        if (x) return <button type="button" key={b.ID} className={`bs-fb real${b.ID === open ? ' on' : ''}`} aria-expanded={b.ID === open} aria-label={str(b['제목'])} onClick={() => pick(b.ID)}
          style={{ aspectRatio: String(1 / x.r), width: 84 + h % 13 + '%', marginLeft: h % 4 + '%' }}><img src={x.src} alt="" style={{ width: x.r * 100 + '%', height: 100 / x.r + '%' }} /></button>
        return <button type="button" key={b.ID} className={`bs-fb ${cls}${b.ID === open ? ' on' : ''}`} aria-expanded={b.ID === open} onClick={() => pick(b.ID)}
          style={{ ...style, height: Math.round(Math.max(18, 12 + Math.min(1200, pg(b)) * (realOn() ? .032 : .056))), width: 80 + h % 17 + '%', marginLeft: h % 4 + '%' }}>
          <span>{b['제목']}</span><i>{pages(b) || '?'}</i></button> })}
      <div className="bs-board" /><div className="cap"><b>{k}</b>{a.length}권 · {a.reduce((n, b) => n + pages(b), 0).toLocaleString()}쪽</div>
    </div>)}</div></div></>
}
export function Shelf({ rows }: { rows: Rec[] }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0), [open, setOpen] = useState('')
  const [sort, setSort] = useState<Sort>(() => { const v = LS.get('lib_sort'); return v === 'cat' || v === 'thick' ? v : 'new' })
  useEffect(() => {
    const el = box.current; if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth)); ro.observe(el); return () => ro.disconnect()
  }, [])
  const { real, hue } = useReal(rows)
  const known = rows.filter(pages), total = known.reduce((n, b) => n + pages(b), 0), avg = known.length ? Math.round(total / known.length) : 300
  const pg: Pg = b => pages(b) || avg
  const pick = (id: string) => setOpen(o => o === id ? '' : id)
  const now = (b: Rec) => b['상태'] === '읽는중' ? 0 : 1, day = (b: Rec) => str(b['완독일'] || b['시작일'])
  const recent = (a: Rec, b: Rec) => now(a) - now(b) || day(b).localeCompare(day(a))
  // '달마다 쌓기'를 켜면 다 읽은 책은 눕혀서 쌓고, 나머지만 세워서 꽂아요
  const pile = pileOn(), done = pile ? rows.filter(b => b['상태'] === '완독').sort(recent) : [], stand = pile ? rows.filter(b => b['상태'] !== '완독') : rows.slice()
  const list = stand.sort(sort === 'thick' ? (a, b) => pg(b) - pg(a) : sort === 'cat' ? (a, b) => ORDER.indexOf(catOf(a)) - ORDER.indexOf(catOf(b)) || recent(a, b) : recent)
  return <div className="bs" ref={box}>
    <div className="bs-sum"><span><b>{rows.length}권</b> · {total.toLocaleString()}쪽{total > 2000 ? ` · 쌓으면 약 ${(total * .055 / 1000).toFixed(1)}m` : ''}</span>
      {list.length > 0 && <select aria-label="꽂는 순서" value={sort} onChange={e => { const v = e.target.value as Sort; LS.set('lib_sort', v); setSort(v); setOpen('') }}>
        <option value="new">읽은 순서</option><option value="cat">분야별</option><option value="thick">두꺼운 순서</option></select>}</div>
    {width > 0 && list.length > 0 && <Rows rows={list} pg={pg} real={real} hue={hue} open={open} pick={pick} sort={sort} width={width} />}
    {done.length > 0 && <>{list.length > 0 && <div className="bs-sub"><b>다 읽은 책</b> {done.length}권</div>}<Piles rows={done} pg={pg} real={real} hue={hue} open={open} pick={pick} /></>}
    {realOn() && real.size > 0 && <p className="bs-src">도서 정보 제공: <a href="https://www.yes24.com" target="_blank" rel="noreferrer">예스24</a></p>}
  </div>
}

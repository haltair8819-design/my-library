/* 나의 밤하늘(예전 독서 연결망) 화면 (v3.8) + 키워드 정리 창 */
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { S, emit, book, isThought, sText, pgLabel, hasPage, splitKw, uniq, type Rec } from '../lib/core'
import { G, topicData, gSnips, gPeriodLabel, gYears, gReading, snipDay, around, alike, groups, topPairs, picked, clusterColor } from '../lib/graph'
import * as sky from '../lib/sky'
import { placeName } from '../lib/tree'
import { keywordStats, call } from '../lib/book'
import { go } from '../lib/nav'
import { modal, closeModal, toast } from '../lib/ui'
import { $ } from '../lib/voice'
import { Sub } from '../components/common'
import { openSnipInBook } from './Book'

S.gQi = 0; S.gLimit = 6
// 보는 것을 바꾸기: 키워드 · 책 · 색 묶음 · 저자나 개인분류 · 전체
function look(p: { cur?: string; book?: string; other?: string; hl?: number; grp?: string }) { G.hl = p.hl ?? null; G.grp = p.grp || ''; G.cur = p.cur || ''; G.book = p.book || ''; G.other = p.other || ''; G.q = ''; S.gQi = 0; S.gLimit = 6; emit() }
function side(k: string) { G.other = G.other === k ? '' : k; S.gQi = 0; S.gLimit = 6; emit() }
function toStage() { document.getElementById('g-stage')?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }
const withWord = (w: string) => { const c = w.charCodeAt(w.length - 1) - 44032; return w + (c >= 0 && c < 11172 && c % 28 ? '과' : '와') }
const titleOf = (id: string) => String((book(id) || {})['제목'] || '')
const clusterNow = () => topicData().clusters.find(c => c.i === G.hl)
const heading = () => G.hl != null ? (clusterNow()?.kws.slice(0, 3).join(' · ') || '') + ' 묶음' : G.grp ? G.grp.slice(2) : G.book ? titleOf(G.book) + (G.other ? ' · ' + G.other : '') : G.other ? `${withWord(G.cur)} ${G.other} 사이` : G.cur

function Mark({ text }: { text: string }) {
  const ws = [G.cur, G.other].filter(Boolean); if (!ws.length) return <>{text}</>
  const re = new RegExp('(' + ws.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')')
  return <>{text.split(re).map((p, i) => i % 2 ? <mark key={i}>{p}</mark> : <Fragment key={i}>{p}</Fragment>)}</>
}
const where = (s: Rec) => [titleOf(s['책ID']), hasPage(s) ? pgLabel(s['쪽수']) : ''].filter(Boolean).join(' · ')

const groupBooks = () => groups(G.grp[0] as 'a' | 'c').find(([id]) => id === G.grp)?.[1] || []
// 칩이 많으면 몇 개만, '+ n개 더'로 펼치기
function Chips({ id, items, n }: { id: string; items: React.ReactNode[]; n: number }) {
  const [open, setOpen] = useState('')
  if (!items.length) return null
  const all = open === id
  return <div className="kw-chips">{all ? items : items.slice(0, n)}{items.length > n && <button className="chip more-chip" onClick={() => setOpen(all ? '' : id)}>{all ? '접기' : `+ ${items.length - n}개 더`}</button>}</div>
}
// 밤하늘 아래쪽 글 카드
function Glass({ list }: { list: Rec[] }) {
  if (G.grp) return <small>{G.grp[0] === 'a' ? '저자' : '개인분류'} · {heading()} · 책 {groupBooks().length}권</small>
  if (!G.cur && !G.book && G.hl == null) {
    const P = topPairs(3)
    return P.length ? <><small>많이 이어진 짝</small><div className="ps">{P.map(([a, b, c]) => <button key={a + b} onClick={() => look({ cur: a, other: b })}>{a} – {b}<b>{c}</b></button>)}</div></> : <small>키워드를 누르면 이어진 생각이 모여요</small>
  }
  const s = list[S.gQi % Math.max(1, list.length)]; if (!s) return <small>{heading()} · 문장이 없어요</small>
  return <><small>{heading()} · 문장 {list.length}개</small><blockquote onClick={() => openSnipInBook(s.ID)}><Mark text={sText(s).replace(/\n\s*\n/g, '\n')} /></blockquote>
    <div className="gb"><span>{where(s)}</span>{list.length > 1 && <button onClick={() => { S.gQi++; emit() }}>다음 문장</button>}</div></>
}
function Cards({ list }: { list: Rec[] }) {
  const lim = S.gLimit as number
  return <><div className="nx-cards">{list.slice(0, lim).map(s => <article key={s.ID} className={'snip ' + (isThought(s) ? 'thought' : 'quote')} onClick={() => openSnipInBook(s.ID)}>
    <div className="bk2"><span>{titleOf(s['책ID'])}</span><em>{hasPage(s) ? pgLabel(s['쪽수']) : ''}</em></div>
    {s['제목'] && <div className="stitle">{s['제목']}</div>}<div className="txt cut"><Mark text={sText(s)} /></div></article>)}</div>
    {list.length > lim && <button className="btn" style={{ width: '100%' }} onClick={() => { S.gLimit = lim + 12; emit() }}>더보기 ({list.length - lim}개 남음)</button>}</>
}
const bookChips = (m: Record<string, number>) => Object.entries(m).filter(([id]) => book(id)).sort((a, b) => b[1] - a[1]).map(([id, c]) => <button key={id} className="chip" onClick={() => go('book', id)}>{titleOf(id)}<b>{c}</b></button>)
// 아래쪽: 고른 키워드 · 책(또는 기간)의 문장
function Detail({ list, books }: { list: Rec[]; books: number }) {
  const T = topicData(), kwBtn = (k: string) => <button key={k} className="chip" onClick={() => { look({ cur: k }); toStage() }}>#{k}<b>{T.cnt[k] || 0}</b></button>
  if (G.grp) return <><h2>{heading()}</h2><p>{G.grp[0] === 'a' ? '저자' : '개인분류'} · 책 {groupBooks().length}권</p>{groupBooks().map(b => <button key={b.ID} className="mini" onClick={() => go('book', b.ID)}><b>{b['제목']}</b><span>{b['저자']}</span></button>)}</>
  if (G.hl != null) { const kws = clusterNow()?.kws || []
    return <><h2><i className="dot" style={{ background: clusterColor(G.hl) }} />{heading()}</h2><p>키워드 {kws.length}개 · 문장 {list.length}개 · 책 {books}권</p><Chips id={'hl' + G.hl} n={10} items={kws.map(kwBtn)} /><Cards list={list} /></> }
  if (!G.cur && !G.book) {
    if (!G.period.y) return <div className="drill">원을 누르면 이어진 키워드 6개와 문장이 모여요. 색 이름표를 누르면 그 주제만 밝게 보여요. 두 손가락으로 확대하고, 끌어서 움직일 수 있어요.</div>
    const all = gSnips().slice().sort((a, b) => snipDay(b).localeCompare(snipDay(a)) || String(a['책ID']).localeCompare(String(b['책ID'])))
    const bc: Record<string, number> = {}; all.forEach(s => { bc[s['책ID']] = (bc[s['책ID']] || 0) + 1 })
    return <><h2>{gPeriodLabel()} 책의 필사</h2><p>문장 {all.length}개 · 책 {Object.keys(bc).length}권</p><Chips id="pb" n={6} items={bookChips(bc)} />{T.ranked.length > 0 && <><div className="ic-lb">많이 나온 키워드</div><Chips id="pk" n={8} items={T.ranked.map(kwBtn)} /></>}<Cards list={all} /></>
  }
  return <><h2>{heading()}</h2><p>문장 {list.length}개{G.book ? '' : ` · 책 ${books}권`} <span>문장을 누르면 그 책으로 가요</span></p>
    {G.book && <button className="btn" onClick={() => go('book', G.book)}>책 열기</button>}
    <Chips id={'r' + G.cur + G.book} n={8} items={around(16).map(({ k, c }) => <button key={k} className={'chip ' + (G.other === k ? 'on' : '')} aria-pressed={G.other === k} onClick={() => side(k)}>{k}<b>{c}</b></button>)} />
    {G.other && <button className="btn" onClick={() => { look({ cur: G.other }); toStage() }}>{G.other} 가운데로 보기</button>}
    {G.cur && !G.other && <><div className="ic-lb">이 키워드가 나온 책</div><Chips id={'b' + G.cur} n={8} items={bookChips(T.kwBooks[G.cur] || {})} /></>}
    {G.book && !G.other && Object.keys(alike(G.book)).length > 0 && <><div className="ic-lb">주제가 겹치는 책 <span className="small">숫자 = 함께 나온 키워드 수</span></div><Chips id={'s' + G.book} n={6} items={bookChips(alike(G.book))} /></>}
    <Cards list={list} /></>
}
// 색 이름표: 누르면 그 주제만 밝게. '책과 주제'에서는 점 모양도 알려줘요
function Legend() {
  const T = topicData(), shown = new Set((G.top ? T.ranked.slice(0, G.top) : T.ranked).map(k => T.clusterOf[k]))
  return <div className="nx-legend">
    {T.clusters.filter(c => shown.has(c.i)).map(c => c.loners ? <span key="l" className="muted"><i style={{ background: clusterColor(99) }} />혼자 쓰인 키워드</span>
      : <button key={c.i} className={G.hl === c.i ? 'on' : ''} aria-pressed={G.hl === c.i} onClick={() => look(G.hl === c.i ? {} : { hl: c.i })}><i style={{ background: clusterColor(c.i) }} />{c.kws.slice(0, 3).join(' · ')}</button>)}
    {G.mode === 'book' && G.opt.au && <span className="muted"><em style={{ color: '#d9826a' }}>◆</em>저자 (2권 이상)</span>}
    {G.mode === 'book' && G.opt.cat && <span className="muted"><em style={{ color: '#4fae9b' }}>▲</em>개인분류 (2권 이상)</span>}
  </div>
}
function Suggest() {
  const q = G.q.trim().replace(/^#/, '').toLowerCase()
  if (!q) return <div id="g-sug" className="g-sug" />
  const T = topicData(), has = new Set(gSnips().map(s => s['책ID']))
  const kws = T.ranked.filter(k => k.toLowerCase().includes(q)).slice(0, 8).map(k => ({ id: 'k' + k, t: '#' + k, s: T.cnt[k] + '문장', f: () => look({ cur: k }) }))
  const bs = S.books.filter((b: Rec) => has.has(b.ID) && (String(b['제목']) + String(b['저자'])).toLowerCase().includes(q)).slice(0, 5).map((b: Rec) => ({ id: 'b' + b.ID, t: b['제목'], s: '책', f: () => look({ book: b.ID }) }))
  const all = kws.concat(bs)
  return <div id="g-sug" className="g-sug">{all.length ? all.map(x => <button key={x.id} className="chip" data-n={x.id} onClick={x.f}>{x.t} <span className="small">{x.s}</span></button>) : <span className="small">찾는 키워드나 책이 없어요</span>}</div>
}
export function GraphView() {
  const cv = useRef<HTMLCanvasElement>(null), glass = useRef<HTMLDivElement>(null)
  const T = topicData(), hasKw = T.ranked.length > 0
  if (G.cur && !T.cnt[G.cur]) G.cur = G.other = ''
  if (G.book && !book(G.book)) G.book = G.other = ''
  if (G.hl != null && !T.clusters.some(c => c.i === G.hl)) G.hl = null
  const one = !!(G.cur || G.book), foc = one || G.hl != null || !!G.grp
  const key = [G.mode, G.top, G.period.y, G.period.m, G.cur, G.book, G.hl, G.grp, G.opt.au, G.opt.cat, S.gRebuild || 0, S.snips.length, hasKw].join('|')
  useEffect(() => cv.current ? sky.mount(cv.current, () => glass.current, t => {
    if (!t) { if (G.cur || G.book || G.hl != null || G.grp) look({}) } else if (t.kind === 'a' || t.kind === 'c') { const id = t.kind + ':' + t.ref; look(G.grp === id ? {} : { grp: id }) } else if (t.main && (G.cur || G.book)) { G.other = ''; S.gQi = 0; emit() } else look(t.kind === 'b' ? { book: t.ref } : { cur: t.ref })
  }) : undefined, [])
  useLayoutEffect(() => { sky.build() }, [key])
  useEffect(() => { sky.kick() }, [G.other])  // eslint-disable-line react-hooks/exhaustive-deps
  const { list, books } = foc ? picked() : { list: [] as Rec[], books: 0 }
  const ys = gYears(), y = G.period.y, rd = gReading()
  const months = y && !rd ? uniq(S.snips.map(snipDay).filter((d: string) => d.startsWith(y)).map((d: string) => d.slice(5, 7)).filter(Boolean)).sort() as string[] : []
  const setPeriod = (py: string, m: string) => { G.period = { y: py, m }; look({}) }
  return <section id="v-graph">
    <div className="view-head ai-head"><div><h1>{placeName().title}</h1><p>{y ? <><b>{gPeriodLabel()}</b> 책만 보고 있어요</> : '책 속 생각들이 서로 이어지는 곳'}</p></div>
      <button className="btn" onClick={() => openKwManager()}>키워드 정리</button></div>
    <div className="g-search"><input className="field" id="g-q" type="search" placeholder="키워드 · 책 찾기" value={G.q} autoComplete="off" onChange={e => { G.q = e.target.value; emit() }}
      onKeyDown={e => { if (e.key === 'Enter') document.querySelector<HTMLButtonElement>('#g-sug [data-n]')?.click() }} /><Suggest /></div>
    <div className="chips" id="g-modes">
      {([['topic', '주제 지도'], ['book', '책과 주제']] as const).map(([v, t]) => <button key={v} className={'chip ' + (G.mode === v ? 'on' : '')} onClick={() => { G.mode = v; look({}) }}>{t}</button>)}
      <span className="g-sep" />
      {([[10, '간단히'], [20, '조금 더'], [40, '많이'], [0, '전체']] as const).map(([n, t]) => <button key={n} className={'chip ' + (G.top === n ? 'on' : '')} onClick={() => { G.top = n; look({}) }}>{t}</button>)}
      {G.mode === 'book' && <><span className="g-sep" />{([['au', '저자'], ['cat', '개인분류']] as const).map(([k, t]) => <button key={k} className={'chip ' + (G.opt[k] ? 'on' : '')} aria-pressed={G.opt[k]} onClick={() => { G.opt[k] = !G.opt[k]; look({}) }}>{t}</button>)}</>}
    </div>
    <div className="g-period"><span>기간</span>
      <select className="field" aria-label="연도" value={rd ? 'reading' : y} onChange={e => setPeriod(e.target.value, '')}><option value="">전체</option><option value="reading">지금 읽는 중</option>{ys.map(x => <option key={x} value={x}>{x}년</option>)}</select>
      {y && !rd && <select className="field" aria-label="월" value={G.period.m} onChange={e => setPeriod(y, e.target.value)}><option value="">1년 전체</option>{months.map(m => <option key={m} value={m}>{Number(m)}월</option>)}</select>}
      <em>{y ? `문장 ${gSnips().length.toLocaleString()}개` : ''}</em></div>
    {!hasKw && <div className="notice">{y ? '이 기간에 읽은 책에는 키워드가 달린 문장이 없어요.' : '아직 키워드가 달린 문장이 없어요. 필사 문장에 키워드를 달면 ' + placeName().fill + '.'}</div>}
    <div className="nx">
      <div className={'nx-stage' + (foc ? ' on' : '')} id="g-stage">
        <canvas id="g-canvas" ref={cv} aria-label={placeName().title + '. 위 찾기 칸으로도 키워드를 고를 수 있어요.'} />
        <div className="nx-top">{foc ? <button type="button" onClick={() => look({})}>← 전체 보기</button> : <b>{placeName().cap}</b>}</div>
        {!one && <div className="nx-zoom"><button onClick={() => sky.zoomBy(1.3)} aria-label="확대">＋</button><button onClick={() => sky.zoomBy(.77)} aria-label="축소">－</button><button onClick={sky.fit} aria-label="처음 모습으로">⤢</button></div>}
        <div className="nx-glass" ref={glass}><Glass list={list} /></div>
      </div>
      {hasKw && <aside className="nx-side">
        <section className="pc-card"><h3>많이 기록한 키워드</h3><div className="rk">{T.ranked.slice(0, 8).map(k => <button key={k} onClick={() => { look({ cur: k }); toStage() }}>{k}<b>{T.cnt[k]}</b></button>)}</div></section>
        <section className="pc-card"><h3>많이 이어진 짝</h3>{topPairs(6).map(([a, b, c]) => <button key={a + b} onClick={() => { look({ cur: a, other: b }); toStage() }}>{a} – {b}<b>{c}</b></button>)}</section></aside>}
      <div className="nx-detail" id="g-info">{hasKw && !one && <Legend />}<Detail list={list} books={books} /></div>
    </div>
  </section>
}

/* ---------- 키워드 정리 ---------- */
function KwManager({ filter }: { filter?: string }) {
  const [f, setF] = useState(filter || '')
  const all = keywordStats()
  return <>
    <h3>키워드 정리 <Sub>{all.length}개</Sub></h3>
    <input className="field" id="kw-filter" type="search" placeholder="키워드 찾기" value={f} onChange={e => setF(e.target.value)} autoComplete="off" />
    <div className="kw-list" id="kw-list">{all.filter(k => !f || k.kw.includes(f.trim().replace(/^#/, ''))).map(k => <div className="kw-row" key={k.kw} onClick={() => modal(<KwEdit k={k.kw} />)}><b>#{k.kw}</b><span>문장 {k.n} · 책 {k.books.size}</span></div>)}</div>
    <div className="actions"><button className="btn grow" onClick={closeModal}>닫기</button></div>
  </>
}
function KwEdit({ k }: { k: string }) {
  const others = keywordStats().map(x => x.kw).filter(x => x !== k)
  useEffect(() => { setTimeout(() => $('kw-to')?.focus(), 50) }, [])
  const apply = async (to0: string) => {
    const to = String(to0 || '').replace(/^#/, '').trim()
    if (!to && !confirm(`#${k} 키워드를 모든 문장에서 지울까요?`)) return
    let n: number; try { n = await call('renameKeyword', k, to) } catch { return }
    S.snips.forEach((s: Rec) => {
      const ks = splitKw(s['키워드']); if (!ks.includes(k)) return
      const next: string[] = []; ks.forEach(x => { const v = x === k ? to : x; if (v && !next.includes(v)) next.push(v) })
      s['키워드'] = next.join(', ')
    })
    toast(to ? `#${k} → #${to} (${n}개 문장)` : `#${k} 삭제 (${n}개 문장)`)
    if (G.cur === k) G.cur = to
    if (G.other === k) G.other = ''
    S.gRebuild = (S.gRebuild || 0) + 1; openKwManager()
  }
  return <>
    <h3>#{k}</h3>
    <label>바꿀 이름 · 합칠 키워드 <span style={{ fontWeight: 400, color: 'var(--faint)' }}>기존 키워드를 고르면 합쳐져요</span></label>
    <input className="field" id="kw-to" list="kw-all" placeholder="예: 고독" /><datalist id="kw-all">{others.map(v => <option key={v} value={v} />)}</datalist>
    <div className="actions">
      <button className="btn danger" onClick={() => apply('')}>키워드 지우기</button>
      <button className="btn" onClick={() => openKwManager()}>뒤로</button>
      <button className="btn primary grow" onClick={() => apply($('kw-to')?.value || '')}>바꾸기</button></div>
  </>
}
export function openKwManager(filter?: string) { modal(<KwManager filter={filter} />) }

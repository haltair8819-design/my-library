/* PC 모드 화면 (화면 폭 1100px 이상, v3.3)
 * 서재 = 위쪽 카드(독서 · 지금 읽는 책 · 다시 만나는 문장) + 표지 책장
 * 책 = 예전 책 화면 + 필사 카드 여러 줄(또는 읽기 모드 + 제목 목차) + 오른쪽 쓰기 칸 */
import { useState } from 'react'
import { S, LS, emit, FILTERS, FILTER_LABEL, PLATS, platOf, snipsOf, isThought, progressOf, spineColor, book, pgLabel, hasPage, type Rec } from '../lib/core'
import { orderedSnips } from '../lib/book'
import { go } from '../lib/nav'
import { StatsRow, Goal, ReadStrip, DueList, TodayQuote, List } from './Library'
import { DriveCard } from './Welcome'
import { Shelf, ShelfSwitch, shelfOn } from '../components/Shelf'
import { BookView } from './Book'
import { PC_ED, InlineSnipEditor, closePcEditor } from './SnipForm'

/* ===== 서재 ===== */
function shelfRows(): Rec[] {
  let rows: Rec[] = S.books.filter((b: Rec) => S.filter === '전체' ? b['상태'] !== '읽을예정' : b['상태'] === S.filter)
  if (S.plat) rows = rows.filter(b => platOf(b) === S.plat)
  return rows.sort((a, b) => String(b['완독일'] || b['시작일']).localeCompare(String(a['완독일'] || a['시작일'])))
}
function Cover({ b }: { b: Rec }) {
  const mine = snipsOf(b.ID), nQ = mine.filter(x => !isThought(x)).length
  const p = b['상태'] === '읽는중' ? progressOf(b) : null
  const when = b['완독일'] ? String(b['완독일']).slice(0, 7).replace('-', '.') : b['시작일'] ? String(b['시작일']).slice(5).replace('-', '.') + ' ~' : ''
  return <button type="button" className="pc-cover" onClick={() => go('book', b.ID)}>
    <span className="pc-cv" style={{ background: spineColor(b) }}>
      {b['표지URL'] ? <img src={b['표지URL']} alt="" /> : <><b>{b['제목']}</b><span>{b['저자']}</span></>}
    </span>
    {b['표지URL'] && <span className="pc-cv-t">{b['제목']}</span>}
    <span className="pc-cv-m">
      {b['상태'] === '읽는중' && <span className="badge reading">읽는 중</span>}
      {b['상태'] === '읽을예정' && <span className="badge">읽고 싶은</span>}
      {nQ > 0 && <span className="badge">필사 {nQ}</span>}
      {when && <span>{when}</span>}
    </span>
    {p && <span className="mini-bar"><i style={{ width: p.pct + '%' }} /></span>}
  </button>
}
function ReadingNow() {
  const list = S.books.filter((b: Rec) => b['상태'] === '읽는중')
  return <section className="pc-card">
    <h3>지금 읽는 책</h3>
    {list.length ? list.slice(0, 4).map((b: Rec) => { const p = progressOf(b)
      return <button type="button" key={b.ID} className="pc-now" onClick={() => go('book', b.ID)}>
        <span className="pc-now-t"><b>{b['제목']}</b><span>{p ? p.pct + '%' : b['저자']}</span></span>
        {p && <span className="mini-bar"><i style={{ width: p.pct + '%' }} /></span>}
      </button> }) : <div className="small">읽는 중인 책이 없어요</div>}
  </section>
}
export function PcHome() {
  const q = S.q.trim()
  const rows = S.loaded && !q ? shelfRows() : []
  return <div className="pc-home">
    {S.loaded && !q && <div className="pc-dash">
      <section className="pc-card"><h3>{S.today.slice(0, 4)}년 독서</h3><StatsRow /><Goal /></section>
      <ReadingNow />
      <div className="pc-dash-wide"><ReadStrip /><DueList field="반납일" icon="📚" label="반납 챙기세요" /><DueList field="수령일" icon="📬" label="예약한 책 받으러 가요" /><DriveCard /><TodayQuote /></div>
    </div>}
    <div className="pc-shelf-bar">
      <h2>책장</h2>
      {!q && S.loaded && <ShelfSwitch first="표지" />}
      <div className="chips">
        {FILTERS.map(f => <button key={f} className={'chip ' + (S.filter === f ? 'on' : '')} onClick={() => { S.filter = f; emit() }}>{FILTER_LABEL[f] || f}</button>)}
        <span className="chip-sep" />
        {PLATS.filter(p => p !== '오디오북' || S.books.some((b: Rec) => platOf(b) === p)).map(p => <button key={p} className={'chip sub ' + (S.plat === p ? 'on' : '')} onClick={() => { S.plat = S.plat === p ? '' : p; emit() }}>{p}</button>)}
      </div>
      <input className="search" type="search" placeholder="책 · 저자 · 문장 · #키워드 검색" autoComplete="off" value={S.q} onChange={e => { S.q = e.target.value; S.hitLimit = 30; emit() }} />
    </div>
    {q || !S.loaded ? <div className="pc-results"><List /></div>
      : rows.length ? shelfOn() ? <Shelf rows={rows} /> : <div className="pc-shelf">{rows.map(b => <Cover key={b.ID} b={b} />)}</div>
        : <div className="empty">{S.filter === '읽을예정' ? '읽고 싶은 책을 ＋ 책 추가에서 상태 ‘읽을예정’으로 담아 보세요' : '이 칸에 책이 없어요'}</div>}
  </div>
}

/* ===== 책 ===== */
const viewMode = () => LS.get('pc_snip_mode') === 'read' ? 'read' : 'card'
export function PcBook() {
  const [, rerender] = useState(0)
  const b = book(S.bookId)
  if (!b) return <div className="pc-bookwrap"><BookView /></div>
  const mode = viewMode()
  const open = PC_ED.open === b.ID
  const tab = S.bookTab === '생각' ? '생각' : '필사'
  const list = orderedSnips(b.ID).filter(s => tab === '생각' ? isThought(s) : !isThought(s))
  const editId = open && PC_ED.edit && PC_ED.edit.bid === b.ID ? PC_ED.edit.id : null
  const setMode = (m: string) => { LS.set('pc_snip_mode', m); rerender(x => x + 1) }
  const jump = (id: string) => { const el = document.getElementById('s-' + id); if (el) { el.scrollIntoView({ block: 'start', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600) } }
  return <div className={'pc-bookwrap mode-' + mode + (open ? ' pane-open' : '')}>
    {editId && <style>{`#s-${CSS.escape(editId)}{border-color:var(--accent)!important;box-shadow:0 0 0 1px var(--accent)!important}`}</style>}
    {mode === 'read' && <nav className="pc-toc" aria-label="제목 목차">
      <div className="pc-toc-h">제목 목차 <span>{list.length}</span></div>
      {list.map(s => <button type="button" key={s.ID} onClick={() => jump(s.ID)}><i>{hasPage(s) ? pgLabel(s['쪽수']) : ''}</i><span>{s['제목'] || String(s['내용'] || '').slice(0, 24)}</span></button>)}
    </nav>}
    <div className="pc-bookmain">
      <BookView extra={<div className="seg pc-mode-seg"><button className={mode === 'card' ? 'on' : ''} onClick={() => setMode('card')}>카드</button><button className={mode === 'read' ? 'on' : ''} onClick={() => setMode('read')}>읽기 모드</button></div>} />
    </div>
    {open && <aside className="pc-pane" aria-label="쓰기 칸">
      <div className="pc-pane-h"><b>{editId ? '문장 고치기' : '이 책에 쓰기'}</b><button type="button" className="btn" onClick={closePcEditor}>닫기</button></div>
      <InlineSnipEditor bid={b.ID} />
    </aside>}
  </div>
}

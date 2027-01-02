/* 앱 뼈대: 화면 하나 + 아래 탭 5개 + ＋ 버튼 + 창 · 알림 · 녹음 창 · 잠금
 * PC 모드(화면 폭 1100px 이상): 위쪽 메뉴 + 서재(카드 · 표지 책장) · 책(필사 카드 + 오른쪽 쓰기 칸) */
import { useEffect, useState, useSyncExternalStore } from 'react'
import { S, LS, subscribe, getVersion, book, type View } from './lib/core'
import { togetherOn } from './lib/book'
import { isTree, placeName } from './lib/tree'
import { isPaper } from './lib/paper'
import { go, TAB_OF } from './lib/nav'
import { R, cancelRecording, finishRecording } from './lib/voice'
import { ModalHost, Toast, ToTop } from './components/common'
import { LibraryView } from './views/Library'
import { BookView, AllSnipsView } from './views/Book'
import { RecordsView, openNewRecord, openQuickMenu } from './views/Records'
import { NoteView } from './views/NoteEditor'
import { GraphView } from './views/Graph'
import { StatsView, BookListView } from './views/Stats'
import { AIView } from './views/AI'
import { LifeView } from './views/Life'
import { TogetherView, PartnerLibView, PartnerBookView, ShareListView } from './views/Together'
import { MoreView, SettingsView, LockScreen, openSettings } from './views/Settings'
import { openSnipForm, PC_ED } from './views/SnipForm'
import { openBookForm } from './views/BookForms'
import { SyncBadge } from './components/SyncBadge'
import { useWide } from './lib/wide'
import { PcHome, PcBook } from './views/PcViews'

const ICONS: Record<string, React.ReactNode> = {
  library: <svg viewBox="0 0 24 24"><path d="M4 19V5a1 1 0 0 1 1-1h3v16H5a1 1 0 0 1-1-1zM8 4h4v16H8M12 6.5l3.6-1 3.4 13.6-3.6 1z" /></svg>,
  notes: <svg viewBox="0 0 24 24"><path d="M5 20l1.2-4.2L16.5 5.5a2 2 0 0 1 2.8 0l.2.2a2 2 0 0 1 0 2.8L9.2 18.8z" /><path d="M14.5 7.5l2.8 2.8M5 20h14" /></svg>,
  together: <svg viewBox="0 0 24 24"><circle cx="8.5" cy="8" r="3" /><circle cx="16" cy="9" r="2.5" /><path d="M3 19c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5M14.2 14.3c.6-.2 1.2-.3 1.8-.3 2.3 0 4.2 1.5 4.8 4.5" /></svg>,
  graph: <svg viewBox="0 0 24 24"><path d="M11.2 4.6a8 8 0 1 0 8.9 10.9A7.2 7.2 0 0 1 11.2 4.6z" /><path d="M17.6 3.4l1.05 2.95 2.95 1.05-2.95 1.05-1.05 2.95-1.05-2.95-2.95-1.05 2.95-1.05z" /></svg>,
  more: <svg viewBox="0 0 24 24"><circle cx="6" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18" cy="12" r="1.6" /></svg>,
}
const NET_ICON = <svg viewBox="0 0 24 24"><circle cx="6" cy="6" r="2.4" /><circle cx="18" cy="8" r="2.4" /><circle cx="9" cy="18" r="2.4" /><circle cx="18" cy="18" r="1.8" /><path d="M8.2 7 15.8 7.6M7 8.3l1.4 7.4M16.4 9.8l-5.5 6.6M11.4 18h4.8" /></svg>
const TREE_ICON = <svg viewBox="0 0 24 24"><path d="M12 21v-9M12 16.5l-3.4-2.6M12 14.5l3-2.4" /><path d="M8.2 16.6a4.3 4.3 0 0 1-2.6-7.4 4.1 4.1 0 0 1 3.2-4.6 4.2 4.2 0 0 1 6.9.3 4.1 4.1 0 0 1 2.9 4.9 4.2 4.2 0 0 1-2.9 6.8" /></svg>
const icon = (v: View) => v === 'graph' && isTree() ? TREE_ICON : v === 'graph' && isPaper() ? NET_ICON : ICONS[v]
const name = (v: View, label: string) => v === 'graph' ? placeName().tab : label   // 숲 테마에서는 생각나무
const TABS: [View, string][] = [['library', '서재'], ['notes', '기록'], ['together', '함께'], ['graph', '밤하늘'], ['more', '더보기']]
const FAB_VIEWS = ['library', 'memo', 'notes', 'book']
const FAB_LABEL: Record<string, string> = { library: '책 추가', notes: '새 기록', book: '이 책에 문장 추가' }

function Nav() {
  const tab = TAB_OF[S.view as View] || S.view
  return <nav className={"nav" + (S.view === "note" && !S.noteRead ? " hidden" : "")} id="nav">{TABS.filter(([v]) => v !== 'together' || togetherOn()).map(([v, label]) =>
    <button key={v} data-v={v} className={tab === v ? 'on' : ''} onClick={() => go(v)}>{icon(v)}{name(v, label)}{v === 'together' && <i className={'tg-dot ' + ((S.tg.incoming || []).length ? '' : 'hidden')} />}</button>)}</nav>
}
// ＋ 버튼: 지금 보고 있는 탭에 맞는 것만 (서재 → 책 추가, 기록 → 새 기록, 책 → 문장)
const fabClick = () => {
  if (S.view === 'book' && book(S.bookId)) openSnipForm(null, S.bookTab === '생각' ? '생각' : '인용')
  else if (S.view === 'library') openBookForm(null)
  else if (S.view === 'notes') openNewRecord()
  else openQuickMenu()
}
function Fab() {
  const hide = !FAB_VIEWS.includes(S.view) || (S.view === 'book' && !!S.snipSel) || (S.view === 'notes' && !!S.recSel) || !S.loaded
  const click = fabClick
  return <button className={'fab ' + (hide ? 'hidden' : '')} id="fab" aria-label={FAB_LABEL[S.view] || '빠르게 남기기'} onClick={click}>＋</button>
}
function RecOverlay() {
  if (R.busy) return <div id="rec"><div className="rec-sheet busy"><span className="spin" /> {R.busy}</div></div>
  if (!R.on) return <div id="rec" />
  const label = ({ memo: '말한 내용을 메모로 정리해요. 할 일이 있으면 따로 뽑아요.', snip: '책 문장을 읽어 주세요. "48쪽"처럼 쪽수도 말하면 쪽수 칸에 넣어요.', note: '말한 그대로 글로 옮겨요.' } as Record<string, string>)[R.mode] || ''
  return <div id="rec"><div className="rec-sheet" role="dialog" aria-label="녹음 중">
    <div className="rec-top"><span className="rec-dot" /><b id="rec-t">{Math.floor(R.sec / 60)}:{String(R.sec % 60).padStart(2, '0')}</b><span className="small">최대 5분</span></div>
    <div className="rec-bar"><i id="rec-lv" style={{ width: Math.min(100, R.level * 260) + '%' }} /></div>
    <div className="small" style={{ margin: '8px 0 14px', lineHeight: 1.55 }}>{label}</div>
    <div className="actions" style={{ margin: 0 }}><button className="btn" onClick={cancelRecording}>취소</button>
      <button className="btn primary grow" onClick={finishRecording}>녹음 끝 · 정리하기</button></div></div></div>
}
// PC 모드 위쪽 메뉴: 아래 탭과 같은 5개 + 저장 상태 + 지금 화면에 맞는 추가 버튼
function TopNav() {
  const tab = TAB_OF[S.view as View] || S.view
  const add = FAB_VIEWS.includes(S.view) ? (FAB_LABEL[S.view] || '빠르게 남기기') : '빠르게 남기기'
  return <header className="pc-top"><div className="pc-top-in">
    <button type="button" className="pc-brand" onClick={() => go('library')}>나의 서재</button>
    <nav className="pc-nav" aria-label="메뉴">{TABS.filter(([v]) => v !== 'together' || togetherOn()).map(([v, label]) =>
      <button key={v} className={tab === v ? 'on' : ''} onClick={() => go(v)}>{icon(v)}<span>{name(v, label)}</span>{v === 'together' && <i className={'tg-dot ' + ((S.tg.incoming || []).length ? '' : 'hidden')} />}</button>)}</nav>
    <span className="grow" />
    <SyncBadge />
    <button type="button" className="iconbtn pc-set" onClick={openSettings}>⚙ 설정</button>
    {S.loaded && !(S.view === 'book' && PC_ED.open === S.bookId) && <button className="btn primary" onClick={fabClick}>＋ {add}</button>}
  </div></header>
}
function CurrentView() {
  switch (S.view as View) {
    case 'book': return <BookView />
    case 'snips': return <AllSnipsView />
    case 'notes': case 'memo': return <RecordsView />
    case 'note': return <NoteView />
    case 'graph': return <GraphView />
    case 'stats': return <StatsView />
    case 'blist': return <BookListView />
    case 'ai': return <AIView />
    case 'life': return <LifeView />
    case 'together': return <TogetherView />
    case 'plib': case 'shared': return <PartnerLibView />
    case 'pbook': return <PartnerBookView />
    case 'share': return <ShareListView />
    case 'more': return <MoreView />
    case 'settings': return <SettingsView />
    default: return <LibraryView />
  }
}
// 앱 잠금: 열 때 · 1분 넘게 다른 앱을 쓰다 돌아올 때
function useLock() {
  const [locked, setLocked] = useState(!!LS.get('pin_hash'))
  useEffect(() => {
    let hiddenAt = 0
    const f = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now()
      else if (hiddenAt && Date.now() - hiddenAt > 60000 && LS.get('pin_hash')) setLocked(true)
    }
    document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f)
  }, [])
  return [locked, () => setLocked(false)] as const
}

export default function App() {
  useSyncExternalStore(subscribe, getVersion)
  const [locked, unlock] = useLock()
  const wide = useWide()
  useEffect(() => { document.body.classList.toggle('ai-mode', S.view === 'ai'); document.body.classList.toggle('pc-mode', wide) })
  return <>
    {wide ? <div className="pc">
      <TopNav />
      <div className="pc-main">{S.view === 'library' ? <PcHome /> : S.view === 'book' ? <PcBook /> : <div className="wrap"><CurrentView /></div>}</div>
    </div> : <>
      <div className="wrap"><CurrentView /></div>
      <Fab />
      <Nav />
    </>}
    <ModalHost />
    <RecOverlay />
    {locked && <LockScreen onOpen={unlock} />}
    <ToTop />
    <Toast />
  </>
}

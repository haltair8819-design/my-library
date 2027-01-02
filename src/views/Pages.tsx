/* 필사할 쪽 화면 (v3.12): 책 화면의 칸 · 기록 탭 모아 보기 · 예전 쪽수 필사 옮기기 */
import { useState } from 'react'
import { S, book, type Rec } from '../lib/core'
import { addPage, editPage, removePage, allPages, pagesOf, parsePage, pageName, pageObj, oldPages, movePages, readSent, sortSent, takeSent, type OldPages, type PageItem, type SentPage } from '../lib/pages'
import { go } from '../lib/nav'
import { modal, closeModal, toast, toastAction } from '../lib/ui'
import { $ } from '../lib/voice'
import { openSnipForm } from './SnipForm'

const NEED = '쪽수를 먼저 적어 주세요 · 예: 11, 12 간단 메모'
const Note = ({ t }: { t: string }) => <span className={t ? '' : 'no'}>{t || '메모 없음'}</span>
function write(x: PageItem, inBook: boolean) { if (!inBook) go('book', x.bid); openSnipForm(null, '인용', { page: x.page, title: x.note, pageId: x.id }) }
function PageRow({ x, inBook }: { x: PageItem; inBook: boolean }) {
  return <div className="pg-row"><button type="button" className="pg-go" onClick={() => write(x, inBook)}><b>{pageName(x.page)}</b><Note t={x.note} /><i>필사하기 ›</i></button>
    <button type="button" className="pg-more" aria-label={pageName(x.page) + ' 고치기 · 지우기'} onClick={() => modal(<PageEdit x={x} />)}>⋯</button></div>
}
function PageEdit({ x }: { x: PageItem }) {
  const save = () => { if (editPage(x.id, $('pg-edit')?.value || '')) { closeModal(); toast('고쳤어요') } else toast(NEED) }
  return <><h3>필사할 쪽 고치기</h3><label>쪽수와 간단 메모</label>
    <input className="field" id="pg-edit" defaultValue={(pageName(x.page) + ' ' + x.note).trim()} maxLength={120} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); save() } }} />
    <div className="actions"><button className="btn danger" onClick={() => { removePage(x.id); closeModal(); toast('목록에서 지웠어요') }}>지우기</button><button className="btn primary grow" onClick={save}>저장</button></div></>
}
function Rows({ list, max, inBook }: { list: PageItem[]; max: number; inBook: boolean }) {
  const [all, setAll] = useState(false), more = list.length - max
  return <>{(all ? list : list.slice(0, max)).map(x => <PageRow key={x.id} x={x} inBook={inBook} />)}
    {more > 0 && <button type="button" className="pg-all" onClick={() => setAll(!all)}>{all ? '접기' : `${more}곳 더 보기`}</button>}</>
}
// 쪽수만 적어 둔 예전 필사가 있으면 옮길지 물어보는 줄
function OldNotice({ bid }: { bid?: string }) {
  const old = oldPages(bid); if (!old.length) return null
  return <>{old.map(x => <div className="draft-note" key={x.s.ID}><span>{bid ? '' : `『${(book(x.s['책ID']) || {})['제목'] || ''}』에 `}쪽수만 적어 둔 필사가 있어요 · {x.list.length}곳</span><button type="button" style={{ whiteSpace: 'nowrap' }} onClick={() => modal(<MoveSheet x={x} />)}>옮기기</button></div>)}</>
}
function MoveSheet({ x }: { x: OldPages }) {
  const n = x.list.length
  const move = () => { const r = movePages(x); closeModal(); toastAction(<>{r.n}곳을 필사할 쪽으로 옮겼어요 · <u>되돌리기</u></>, () => { r.undo(); toast('되돌렸어요') }, 10000) }
  return <><h3>쪽수만 적어 둔 필사예요</h3>
    <div className="small" style={{ lineHeight: 1.6 }}>{n}곳을 ‘필사할 쪽’으로 옮길까요?<br />붙여 적은 두 쪽은 한 항목으로 들어가고, 원래 필사는 목록에서 빠져요.</div>
    <div className="panel2 pg-box">{x.list.map((p, i) => <div className="pg-row" key={i}><div className="pg-go"><b>{pageName(p.page)}</b><Note t={p.note} /></div></div>)}</div>
    <div className="actions"><button className="btn" onClick={closeModal}>그대로 두기</button><button className="btn primary grow" onClick={move}>{n}곳 옮기기</button></div></>
}
// 책 화면: 필사 목록 위의 칸. 읽는 중이 아니고 적어 둔 쪽도 없으면 보이지 않아요
export function PagesPanel({ b }: { b: Rec }) {
  const list = pagesOf(b.ID), [open0, setOpen] = useState<boolean | null>(null), [v, setV] = useState('')
  const open = open0 ?? list.length > 0, p = v.trim() ? parsePage(v) : null
  const add = () => { const r = addPage(b.ID, v); if (!r) { toast(NEED); return } setV(''); setOpen(true); toast(`${pageObj(r.page)} 적어 뒀어요`) }
  return <><OldNotice bid={b.ID} />
    {(list.length > 0 || b['상태'] === '읽는중' || b['상태'] === '중단') && <div className="panel2 pg-box" id="pg-panel">
      <button type="button" className="pg-h" aria-expanded={open} onClick={() => setOpen(!open)}><b>필사할 쪽{list.length > 0 && <em>{list.length}</em>}</b><span>{open ? '접기 ▲' : list.length ? '펼치기 ▼' : '쪽수만 먼저 적어 두기 ▼'}</span></button>
      {open && <><div className="inline pg-in"><input className="field" id="pg-in" value={v} maxLength={120} placeholder="예: 11, 12 간단 메모" autoComplete="off" onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); add() } }} />
        <button type="button" className="btn primary" onClick={add}>추가</button></div>
        {p && <div className="pg-pv">이렇게 들어가요<div><b>{pageName(p.page)}</b><Note t={p.note} /></div></div>}
        <Rows list={list} max={8} inBook /></>}
    </div>}</>
}
// 기록 탭: 모든 책의 필사할 쪽
export function PagesAll({ q }: { q: string }) {
  const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const bids = [...new Set(allPages().map(x => x.bid))]
  const groups = bids.map(id => { const b = book(id)!; return { b, list: pagesOf(id).filter(x => { const hay = (b['제목'] + ' ' + pageName(x.page) + ' ' + x.note).toLowerCase(); return terms.every(t => hay.includes(t)) }) } })
    .filter(g => g.list.length).sort((a, c) => Number(c.b['상태'] === '읽는중') - Number(a.b['상태'] === '읽는중') || c.list.length - a.list.length)
  return <><OldNotice />
    {groups.map(({ b, list }) => <div className="panel2 pg-box" key={b.ID}><button type="button" className="pg-h" onClick={() => go('book', b.ID)}><b>{b['제목']}<em>{list.length}</em></b><span>책 보기 ›</span></button><Rows list={list} max={4} inBook={false} /></div>)}
    {!groups.length && <div className="empty">{terms.length ? '찾는 쪽이 없어요' : <>필사할 쪽이 없어요.<br />읽는 중인 책 화면에서 쪽수를 적어 두면 여기에 모여요.</>}</div>}</>
}
// 위젯에서 '앱으로 보내기'를 눌러 왔을 때: 무엇이 들어가는지 보여 주고 한 번에 넣기
function SentSheet({ list }: { list: SentPage[] }) {
  const { fresh, have, past } = sortSent(list), [again, setAgain] = useState(false), [where, setWhere] = useState<Record<string, string>>({})
  const go1 = again ? [...fresh, ...past] : fresh, names = [...new Set(go1.map(x => x.name))], ready = go1.filter(x => x.bid || where[x.name]).length
  const books = [...S.books].sort((a: Rec, b: Rec) => Number(b['상태'] === '읽는중') - Number(a['상태'] === '읽는중'))
  const take = () => { const n = takeSent(go1, where); closeModal(); S.recF = '필사할 쪽'; S.recQ = ''; go('notes'); toast(`${n}곳을 필사할 쪽에 넣었어요`) }
  return <><h3>위젯에서 온 필사할 쪽</h3>
    <div className="small" style={{ lineHeight: 1.6 }}>{go1.length ? `${go1.length}곳을 앱의 ‘필사할 쪽’에 넣을게요.` : '새로 넣을 쪽이 없어요. 모두 이미 앱에 있어요.'}{have.length > 0 && go1.length > 0 && <><br />이미 목록에 있는 {have.length}곳은 뺐어요.</>}</div>
    {names.map(n => { const rows = go1.filter(x => x.name === n), lost = !rows[0].bid
      return <div className="panel2 pg-box" key={n}><div className="pg-h"><b>{n}<em>{rows.length}</em></b></div>
        {lost && <select className="field" aria-label={n + ' 넣을 책'} value={where[n] || ''} onChange={e => setWhere({ ...where, [n]: e.target.value })}><option value="">어느 책인지 골라 주세요</option>{books.map((b: Rec) => <option key={b.ID} value={b.ID}>{b['제목']}</option>)}</select>}
        {rows.map(x => <div className="pg-row" key={x.key}><div className="pg-go"><b>{pageName(x.page)}</b><Note t={x.note} /></div></div>)}</div> })}
    {past.length > 0 && <div className="draft-note"><span>{again ? `예전에 보낸 ${past.length}곳도 넣어요` : `예전에 보냈거나 필사한 ${past.length}곳은 뺐어요`}</span><button type="button" style={{ whiteSpace: 'nowrap' }} onClick={() => setAgain(!again)}>{again ? '빼기' : '다시 넣기'}</button></div>}
    <div className="actions"><button className="btn" onClick={closeModal}>{go1.length ? '취소' : '닫기'}</button>{go1.length > 0 && <button className="btn primary grow" disabled={!ready} onClick={take}>{ready || go1.length}곳 넣기</button>}</div></>
}
export function openSent() { const list = readSent(); if (list.length) modal(<SentSheet list={list} />); else toast('위젯에서 온 쪽이 없어요') }

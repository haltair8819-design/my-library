/* PC 모드 책 화면: 필사 목록 위에 늘 열려 있는 입력 칸 (v3.2)
 * 키보드로 <제목> · 쪽수 · 문장을 적고 Ctrl+Enter → 저장하고 바로 다음 문장.
 * 저장 방식은 필사 창(SnipForm)과 같아요: 기기에 먼저 저장 → 뒤에서 서버로 */
import { useRef, useState } from 'react'
import { S, emit, uid, type Rec } from '../lib/core'
import { togetherOn, bookSnipShared } from '../lib/book'
import { tgShareNew } from '../lib/together'
import { queue, upsertLocal } from '../lib/store/local'
import { Store } from '../lib/store/server'
import { toast, errMsg } from '../lib/ui'
import { $ } from '../lib/voice'
import { openSnipForm, flashSnip, cleanShared } from './SnipForm'

const EMPTY = { ttl: '', page: '', txt: '' }

export function QuickSnip({ b }: { b: Rec }) {
  const [v, setV] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const txtRef = useRef<HTMLTextAreaElement>(null)
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV(x => ({ ...x, [k]: e.target.value }))

  const save = () => {
    const txt = v.txt.trim()
    if (!txt) { toast('문장을 먼저 적어 주세요'); txtRef.current?.focus(); return }
    const id = 'T' + uid()
    const data: Rec = { ID: id, '책ID': b.ID, '유형': '인용', '내용': txt, '쪽수': v.page.trim().replace(/\s*p$/i, ''), '제목': v.ttl.trim(), '키워드': '', '인생': '' }
    if (togetherOn()) data['공개'] = tgShareNew() || bookSnipShared(b)
    const local = Object.assign({ '출처': '직접입력', '작성일': S.today }, data, { '책제목': b['제목'] || '' })
    upsertLocal('snips', local)
    queue({ fn: 'saveSnippet', data, local })
    setV(EMPTY)
    emit()
    flashSnip(id)
    toast('필사를 저장했어요')
    setTimeout(() => $('q-ttl')?.focus(), 0)
  }
  // 복사한 글을 붙여넣으면 줄바꿈을 정리하고 끝의 "36p"는 쪽수 칸으로 (필사 창과 같은 규칙)
  const onPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (v.txt.trim()) return
    const raw = e.clipboardData.getData('text'); if (!raw) return
    const c = cleanShared({ text: raw }); if (!c.text) return
    e.preventDefault()
    setV(x => ({ ...x, txt: c.text, page: x.page || c.page }))
  }
  const aiTitle = async () => {
    const text = v.txt.trim()
    if (!text) { toast('문장을 먼저 적어 주세요'); return }
    setBusy(true)
    try {
      const r = await Store.run('suggestTitle', { '책ID': b.ID, '내용': text, raw: '' })
      if (r && r.title) setV(x => ({ ...x, ttl: r.title }))
    } catch (e) { toast('⚠ ' + errMsg(e)) } finally { setBusy(false) }
  }
  // 자세히 쓰기: 지금까지 적은 것을 들고 필사 창으로 (키워드 · 메모 · 인생 문장은 거기서)
  const more = () => {
    const keep = v
    S.bookId = b.ID
    openSnipForm(null, '인용', { text: keep.txt, page: keep.page })
    setTimeout(() => { const t = $('f-ttl'); if (t && keep.ttl) { t.value = keep.ttl; t.dispatchEvent(new Event('input', { bubbles: true })) } }, 30)
    setV(EMPTY)
  }
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); save() }
  }

  return <div className="panel2 quick-snip" onKeyDown={onKey}>
    <div className="row">
      <div><label htmlFor="q-ttl">제목</label><input id="q-ttl" className="field" placeholder="내가 붙이는 표제 (비워 둬도 돼요)" value={v.ttl} onChange={set('ttl')} autoComplete="off" /></div>
      <div className="qs-page"><label htmlFor="q-page">쪽수</label><input id="q-page" className="field" placeholder="36, 37" value={v.page} onChange={set('page')} autoComplete="off" /></div>
    </div>
    <label htmlFor="q-txt">문장</label>
    <textarea id="q-txt" ref={txtRef} className="field qs-txt" placeholder="책 문장을 그대로 옮겨 적어요" value={v.txt} onChange={set('txt')} onPaste={onPaste} />
    <div className="qs-foot">
      <span className="small"><kbd>Ctrl</kbd> + <kbd>Enter</kbd> 저장하고 다음 문장</span>
      <span className="grow" />
      <button type="button" className="btn" onClick={aiTitle} disabled={busy}>{busy ? '짓는 중…' : 'AI 제목'}</button>
      <button type="button" className="btn" onClick={more}>자세히 쓰기</button>
      <button type="button" className="btn primary" onClick={save}>필사 저장</button>
    </div>
  </div>
}

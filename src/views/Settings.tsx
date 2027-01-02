/* 더보기 · 설정 (목표 · 화면 · 알림 · 같이 쓰기 · 백업 · 내보내기 · 잠금 · 계정 · 업데이트) — 예전 more.js · extras.js */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { S, LS, emit, book, snipsOf, sText, sMemo, pgLabel, hasPage, splitKw, type Rec } from '../lib/core'
import { isDone } from '../lib/memo'
import { allPages } from '../lib/pages'
import { sb, sbUid, sbSession } from '../lib/supabase'
import { sbq, sbFn, Store } from '../lib/store/server'
import { saveCache, resetLocal, IDB, CACHE_KEY, OUTBOX_KEY } from '../lib/store/local'
import { togetherOn, extrasOn, call } from '../lib/book'
import { openOnboarding, openInstallGuide, openDeleteAccount, openDriveBox, Switch } from './Welcome'
import { driveSt, driveLoad, fmtWhen } from '../lib/member'
import { tgSaveOpt } from '../lib/together'
import { pushSupported, pushPrefs, setPushPrefs, pushSub, pushSave, pushOn, pushOff } from '../lib/push'
import { THEMES, ACCENTS, MODES, curTheme, curAccent, curMode, savedMode, modeFor, accentVars, saveDesign } from '../lib/theme'
import { LAYOUTS, curLayout, setLayout, useWide } from '../lib/wide'
import { APP_VERSION, PATCH_NOTES } from '../lib/patchNotes'
import { go, goBack } from '../lib/nav'
import { modal, closeModal, toast, errMsg } from '../lib/ui'
import { $ } from '../lib/voice'
import { makeZip } from '../lib/zip'
import { Sub, Spin } from '../components/common'
import { openMyProfile, openShareSettings } from './Together'
import { aiOn } from '../lib/ai'
import { pileOn, setPile } from '../components/Shelf'
import { realOn, setReal } from '../lib/spines'
import { ManualBody, PhoneNotify, isManual, manualTitle } from './Manual'
import appCss from '../styles/app.css?inline'

export function openSettings() { if (S.view !== 'settings') go('settings'); else emit() }

/* ===== 설정 한 줄 ===== */
const SET_ICONS: Record<string, ReactNode> = {
  reading: <path d="M4 19V5a1 1 0 0 1 1-1h3v16H5a1 1 0 0 1-1-1zM8 4h4v16H8M12 6.5l3.6-1 3.4 13.6-3.6 1z" />,
  display: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" /></>,
  notify: <path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4" />,
  together: <><circle cx="8.5" cy="8" r="3" /><circle cx="16" cy="9" r="2.5" /><path d="M3 19c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5M14.2 14.3c.6-.2 1.2-.3 1.8-.3 2.3 0 4.2 1.5 4.8 4.5" /></>,
  records: <path d="M7 18a4 4 0 0 1-.4-8 5.5 5.5 0 0 1 10.6 1 3.5 3.5 0 0 1-.2 7zM12 16v-5M10 13l2-2 2 2" />,
  account: <><rect x="5.5" y="11" width="13" height="9" rx="2" /><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3" /></>,
  help: <><circle cx="12" cy="12" r="8.5" /><path d="M9.8 9.7a2.3 2.3 0 1 1 3.3 2.1c-.8.4-1.1.9-1.1 1.7M12 16.3v.1" /></>,
  user: <><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.7-3.8 3.5-5.5 7-5.5s6.3 1.7 7 5.5" /></>,
}
const SetIcon = ({ k }: { k: string }) => <svg viewBox="0 0 24 24" aria-hidden="true">{SET_ICONS[k]}</svg>
/** 누르면 창이나 안쪽 화면이 열리는 줄 */
function SetRow({ icon, title, sub, val, danger, disabled, onClick }: { icon?: string; title: string; sub?: ReactNode; val?: string; danger?: boolean; disabled?: boolean; onClick: () => void }) {
  return <button type="button" className={'set-row' + (danger ? ' danger' : '')} disabled={disabled} onClick={onClick}>
    {icon && <span className="set-ic"><SetIcon k={icon} /></span>}
    <span className="set-tx"><b>{title}</b>{sub && <span>{sub}</span>}</span>
    {val && <span className="set-val">{val}</span>}
    {!danger && <svg className="set-ch" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>}</button>
}
/** 켜고 끄는 줄 */
function SetSwitch({ title, sub, on, disabled, onChange }: { title: string; sub?: ReactNode; on: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return <div className="set-row"><span className="set-tx"><b>{title}</b>{sub && <span>{sub}</span>}</span><Switch label={title} on={on} disabled={disabled} onChange={onChange} /></div>
}

/* ===== 더보기 ===== */
// 더보기 · 설정 · 도움말 맨 아래에 하나씩: 좋아하는 문장 · 만든 사람 · 저작권 (문장은 여기만 고치기)
const SIGN_QUOTES = {
  more: { q: '책은 우리 안의 얼어붙은 바다를\n깨는 도끼여야 한다.', by: '프란츠 카프카' },
  settings: { q: '만일 내가 참으로 한 사람을 사랑한다면\n나는 모든 사람을 사랑하고\n세계를 사랑하고 삶을 사랑하게 된다.', by: '에리히 프롬, 『사랑의 기술』' },
  help: { q: '가장 중요한 것은\n눈에 보이지 않는다.', by: '생텍쥐페리, 『어린 왕자』' },
}
function Sign({ at }: { at: keyof typeof SIGN_QUOTES }) {
  const x = SIGN_QUOTES[at]
  return <footer className="set-sign">
    <figure><blockquote>{x.q}</blockquote><figcaption>{x.by}</figcaption></figure>
    <div className="set-made"><b>나의 서재</b><br />Made by 허필<br />Copyright © 2026 허필. All rights reserved.</div>
  </footer>
}
// 독서모임 노션 페이지 (주소나 이름이 바뀌면 여기만 고치기)
const CLUB = { name: '2030 문정장지 독서모임', url: 'https://nrkive.notion.site/2030-92e112b8f3ad83b8a03f01a17a87ab23' }
export function MoreView() {
  return <section id="v-more">
    <div className="view-head"><h1>더보기</h1><p>나의 서재 v{APP_VERSION}</p></div>
    <div className="more-list">
      <button onClick={() => window.open(CLUB.url, '_blank', 'noopener')}><span className="mi">📖</span><b>{CLUB.name} ↗</b><span>우리 모임 노션 페이지 열기</span></button>
      <button onClick={() => go('stats')}><span className="mi">📊</span><b>독서 통계</b><span>완독 · 분류 · 달별 책 목록, 독서 리포트</span></button>
      {aiOn() && <button onClick={() => go('ai')}><span className="mi">✨</span><b>AI 비서</b><span>내 필사 · 글 · 메모를 근거로 답해요</span></button>}
      <button onClick={openSettings}><span className="mi">⚙️</span><b>설정</b><span>목표 · 화면 · 알림 · 같이 쓰기 · 백업 · 잠금 · 계정</span></button>
    </div>
    <Sign at="more" />
  </section>
}

/* ===== 디자인 고르기 (v2.13.1): 고르는 동안은 미리보기만 바뀌고, '저장'을 눌러야 적용돼요 ===== */
function previewDoc(th: string, accent: string, want: string) {
  const mode = modeFor(th, want)
  return `<!doctype html><html lang="ko" data-theme="${th}" data-mode="${mode}" style="${accentVars(accent, mode === 'dark')}"><head><meta charset="utf-8">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@400;600&family=Gowun+Batang:wght@400;700&display=swap">
    <style>${appCss}</style><style>html,body{overflow:hidden}body{pointer-events:none;padding-top:6px}</style></head>
    <body><div class="wrap"><section id="v-book" style="--bc:#5B7A6A">
      <div class="detail-head"><div class="spine" style="background:#5B7A6A">데미안</div><div><div class="dtitle">데미안</div><div class="dauthor">헤르만 헤세</div></div></div>
      <div class="seg book-tabs"><button class="on">필사<span>1</span></button><button>내 생각 · 메모<span>0</span></button></div>
      <div class="sec-head tight"><h2>필사</h2><div><button class="btn primary">+ 문장</button></div></div>
      <div class="snip quote"><div class="stitle">알을 깨는 새</div><div class="txt">새는 알에서 나오려고 투쟁한다. 알은 세계이다.</div><div class="smeta"><span class="pg">p.120</span><span class="kw">#성장</span></div></div>
    </section></div></body></html>`
}
function DesignPanel() {
  const [d, setD] = useState({ theme: curTheme(), accent: curAccent(), mode: savedMode() })
  const box = useRef<HTMLDivElement>(null)
  const cur = { theme: curTheme(), accent: curAccent(), mode: savedMode() }
  const ch = d.theme !== cur.theme || d.accent !== cur.accent || d.mode !== cur.mode
  const scale = () => box.current?.querySelectorAll<HTMLElement>('.tprev').forEach(p => { const f = p.querySelector('iframe'); if (f) f.style.transform = `scale(${p.clientWidth / 400})` })
  useLayoutEffect(scale)
  useEffect(() => { window.addEventListener('resize', scale); return () => window.removeEventListener('resize', scale) })
  const set = (k: 'theme' | 'accent' | 'mode', v: string) => setD({ ...d, [k]: v })
  return <div id="set-design" ref={box}>
    <div className="set-card set-pad"><h4>화면 밝기</h4><div className="seg mode-seg">{MODES.map(([k, t]) => <button key={k} className={modeFor(d.theme, d.mode) === k ? 'on' : ''} disabled={d.theme === 'galaxy'} onClick={() => set('mode', k)}>{t}</button>)}</div>
      {d.theme === 'galaxy' && <div className="small" style={{ marginTop: 8 }}>은하수는 밤하늘이라 늘 어둡게 보여요. 다른 디자인으로 바꾸면 고르던 밝기로 돌아가요.</div>}</div>
    <div className="set-card set-pad"><h4>디자인</h4><div className="themes">{THEMES.map(t =>
      <button key={t.id} className={'theme-opt ' + (d.theme === t.id ? 'on' : '')} onClick={() => set('theme', t.id)}>
        <span className="tprev"><iframe tabIndex={-1} aria-hidden="true" loading="lazy" srcDoc={previewDoc(t.id, d.accent, d.mode)} /></span>
        <b>{t.name}</b><span>{t.desc}</span></button>)}</div>
      <h4 style={{ marginTop: 18 }}>포인트 색 <span className="small">버튼 · 강조 색만 바꿔요</span></h4>
      <div className="acc-row">{ACCENTS.map(([c, n]) => <button key={n} className={'acc ' + (d.accent === c ? 'on' : '')} onClick={() => set('accent', c)} title={n} aria-label={n}>
        <i style={c ? { background: c } : { background: 'linear-gradient(135deg,#ddd 50%,#999 50%)' }} /><span>{n}</span></button>)}</div></div>
    <div className="set-card"><SetSwitch title="실제 책등 사진" sub="책장에 진짜 책등 사진을 꽂아요. 사진이 없는 책은 표지 색으로 만들어 꽂아요. (예스24 제공)" on={realOn()} onChange={v => { setReal(v); toast(v ? '실제 책등으로 꽂을게요' : '색 책등으로 꽂을게요') }} /></div>
    <div className="set-card"><SetSwitch title="다 읽은 책 달마다 쌓기" sub="책장에서 다 읽은 책을 눕혀 달마다 한 더미씩 쌓아요. 끄면 모두 세워서 꽂아요." on={pileOn()} onChange={v => { setPile(v); toast(v ? '다 읽은 책을 달마다 쌓을게요' : '모두 세워서 꽂을게요') }} /></div>
    <div className="set-card set-pad"><h4>화면 모양 <span className="small">이 기기에만 · 누르면 바로 바뀌어요</span></h4>
      <div className="seg mode-seg">{LAYOUTS.map(([k, t]) => <button key={k} className={curLayout() === k ? 'on' : ''} onClick={() => { setLayout(k); emit(); toast(k === 'auto' ? '화면 폭에 맞춰 PC · 모바일로 바뀌어요' : t + '로 볼게요') }}>{t}</button>)}</div>
      <div className="small" style={{ marginTop: 8 }}>자동이면 컴퓨터는 PC, 폰은 모바일로 보여요.</div></div>
    {ch && <div className="set-save"><button className="btn" onClick={() => setD(cur)}>되돌리기</button>
      <button className="btn primary grow" onClick={() => { saveDesign(d); emit(); toast('디자인을 바꿨어요') }}>저장해서 적용하기</button></div>}
  </div>
}

/* ===== 알림 ===== */
function NotifyPanel() {
  const [st, setSt] = useState<{ perm: string; sub: PushSubscription | null; saved: boolean | null } | null>(null)
  const [busy, setBusy] = useState(false), [testing, setTesting] = useState(false), [errT, setErr] = useState(''), [p, setP] = useState(pushPrefs())
  const load = async () => {
    const sup = pushSupported(), perm = sup ? Notification.permission : 'unsupported'
    const sub = sup ? await pushSub() : null
    let saved: boolean | null = null
    if (sub) { try { saved = !!(await sbq(sb.from('push_subs').select('endpoint').eq('endpoint', sub.endpoint).maybeSingle())) } catch { saved = null } }
    setSt({ perm, sub, saved })
  }
  useEffect(() => { load() }, [])
  if (!st) return <div className="set-card set-pad" id="set-notify"><div className="drill"><Spin /> 확인하는 중…</div></div>
  const sup = pushSupported(), on = !!st.sub && st.perm !== 'denied' && !!LS.get('push_on')
  const toggle = async (want: boolean) => {
    setErr(''); setBusy(true)
    try { if (want) { await pushOn(); toast('알림을 켰어요 · 테스트 알림을 보내 보세요') } else { await pushOff(); toast('이 기기 알림을 껐어요') } } catch (e) { if (!(e as Rec).denied) setErr(errMsg(e)) }
    setBusy(false); load()
  }
  const pref = async (k: string, v: boolean) => {
    const np = Object.assign(pushPrefs(), { [k]: v }); setPushPrefs(np); setP(np)
    const sub = await pushSub(); if (sub) { try { await pushSave(sub); toast('저장했어요') } catch (e) { toast('⚠ ' + errMsg(e)) } }
  }
  const test = async () => {
    setTesting(true); setErr('')
    try { const r = await sbFn('pushTest', []); toast(`보냈어요 (${r && r.sent != null ? r.sent : r}대). 몇 초 안에 알림이 와요`); if (r && r.errors && r.errors.length) setErr('보내기 실패: ' + r.errors.join(' / ')) }
    catch (e) { setErr(errMsg(e)); toast('⚠ ' + errMsg(e)) } finally { setTesting(false) }
  }
  const permT = ({ granted: '허용', denied: '차단', default: '아직', unsupported: '지원 안 함' } as Rec)[st.perm] || st.perm
  const state = `권한 ${permT} · 기기 등록 ${st.sub ? '있음' : '없음'} · 서버 ${st.saved === null ? '–' : st.saved ? '저장됨' : '없음'}${st.sub ? ' · ' + new URL(st.sub.endpoint).hostname : ''}`
  const warn = !sup ? '이 브라우저는 알림을 지원하지 않아요. 폰에 설치한 앱에서 켜 주세요.' : st.perm === 'denied' ? '폰에서 이 앱의 알림이 막혀 있어요. 아래 ‘알림이 안 올 때’를 보고 한 번만 허용해 주세요.' : errT
  return <div id="set-notify">
    <div className="set-card"><SetSwitch title="이 기기에서 알림 받기" sub={busy ? '바꾸는 중…' : on ? '켜짐 · 이 기기 한 곳에만 와요' : '꺼짐 · 마지막으로 켠 기기 한 곳에만 와요'} on={on} disabled={busy || !sup} onChange={toggle} /></div>
    {warn && <div className="small text-warn" style={{ margin: '8px 4px 0', lineHeight: 1.6 }}>⚠ {warn}</div>}
    <div className="set-sec">받을 알림</div>
    <div className={'set-card' + (on ? '' : ' dim')}>
      <SetSwitch title="반납일 알림" sub="전날 저녁 8시 · 당일 아침 8시" on={!!p.due} disabled={!on} onChange={v => pref('due', v)} />
      <SetSwitch title="짝꿍 소식" sub="내 문장에 ♡ · 한마디, 같이 읽을 책" on={!!p.together} disabled={!on} onChange={v => pref('together', v)} />
      <SetSwitch title="짝꿍이 쓴 기록" sub="읽은 쪽수 · 새 문장 · 고친 문장을 묶어서 한 번에" on={!!p.news} disabled={!on} onChange={v => pref('news', v)} />
    </div>
    <div className="set-sec">확인</div>
    <div className="set-card">
      {on && <SetRow title={testing ? '보내는 중…' : '테스트 알림 보내기'} disabled={testing} onClick={test} />}
      <SetRow title="알림이 안 올 때" sub="폰 설정에서 허용하는 방법" onClick={() => modal(<NotifyHelp state={state} />)} />
    </div>
  </div>
}
function NotifyHelp({ state }: { state: string }) {
  return <><h3>알림이 안 올 때</h3>
    <div className="small">앱 안에서는 폰 설정을 바꿀 수 없어서, 폰 설정에서 한 번만 허용해 주세요. 그다음 앱으로 돌아와서 ‘이 기기에서 알림 받기’를 다시 켜요.</div>
    <PhoneNotify />
    <div className="small" style={{ marginTop: 12, color: 'var(--faint)' }}>지금 상태: {state}</div>
    <div className="actions"><button className="btn primary grow" onClick={closeModal}>닫기</button></div></>
}

/* ===== 자동 백업: 매주 일요일 새벽 서버가 계정별로 전체 기록을 파일로 (최근 8개) ===== */
function Backups() {
  const [list, setList] = useState<Rec[] | null>(null), [errT, setErr] = useState(''), [busy, setBusy] = useState(false)
  const load = async () => {
    try { const files = await sbq(sb.storage.from('backups').list(sbUid(), { limit: 50, sortBy: { column: 'name', order: 'desc' } })); setList((files || []).filter((f: Rec) => /\.json\.gz$/.test(f.name)).sort((a: Rec, b: Rec) => b.name.localeCompare(a.name))) }
    catch (e) { setErr(errMsg(e)) }
  }
  useEffect(() => { load() }, [])
  const now = async () => {
    setBusy(true)
    try { const r = await sbFn('backupNow', []); toast(`백업했어요 · 책 ${r.counts.books}권 · 필사 ${r.counts.snippets}개`); load() } catch (e) { toast('⚠ ' + errMsg(e)) } finally { setBusy(false) }
  }
  const download = async (name0: string, btn: HTMLButtonElement) => {
    btn.disabled = true; let name = name0
    try {
      const r: Blob = await sbq(sb.storage.from('backups').download(`${sbUid()}/${name}`))
      let blob: Blob = r
      try { blob = await new Response(r.stream().pipeThrough(new DecompressionStream('gzip'))).blob(); name = name.replace(/\.gz$/, '') } catch { /* 압축 그대로 */ }
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([blob], { type: 'application/json' })); a.download = '나의서재-백업-' + name
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 2000)
    } catch (e) { toast('⚠ ' + errMsg(e)) } finally { btn.disabled = false }
  }
  return <>
    <h3>서버 자동 백업</h3><div className="small" style={{ lineHeight: 1.7 }}>매주 일요일 새벽 3시에 책 · 필사 · 노트 · 메모 · 독서 기록 전체를 서버의 내 백업 칸에 파일로 남겨요. 최근 8주치를 보관해요.</div>
    <div id="bk-list">{errT ? <div className="small" style={{ marginTop: 10 }}>⚠ {errT}</div> : !list ? <div className="drill"><Spin /> 불러오는 중…</div>
      : list.length ? <div className="panel2">{list.map(f => <div className="kw-row" key={f.name}><b style={{ fontWeight: 500 }}>{f.name.slice(0, 10).replace(/-/g, '.')}</b>
        <span className="small">{f.metadata && f.metadata.size ? Math.max(1, Math.round(f.metadata.size / 1024)) + 'KB' : ''}</span>
        <button className="btn" onClick={e => download(f.name, e.currentTarget)}>내려받기</button></div>)}</div>
        : <div className="small" style={{ marginTop: 10 }}>아직 백업이 없어요. 이번 주 일요일에 처음 만들어져요. 지금 바로 만들 수도 있어요.</div>}</div>
    <div className="actions"><button className="btn" onClick={closeModal}>닫기</button><button className="btn primary grow" id="bk-now" disabled={busy} onClick={now}>{busy ? '백업하는 중…' : '지금 백업하기'}</button></div>
  </>
}

/* ===== 전체 내보내기: 마크다운 파일 묶음(zip) — 옵시디언 등에서 그대로 열림 ===== */
const safeName = (t: unknown) => String(t || '제목 없음').replace(/[\\/:*?"<>|#[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || '제목 없음'
function exportMarkdown() {
  const files: { name: string; text: string }[] = [], used: Record<string, 1> = {}
  const uniqName = (p: string) => { let n = p, i = 2; while (used[n]) n = p.replace(/\.md$/, ` (${i++}).md`); used[n] = 1; return n }
  S.books.forEach((b: Rec) => {
    const sn = snipsOf(b.ID)
    const meta = [['저자', b['저자']], ['옮긴이', b['옮긴이']], ['출판사', b['출판사']], ['상태', b['상태']], ['시작일', b['시작일']], ['완독일', b['완독일']], ['분량', b['분량'] ? b['분량'] + '쪽' : ''], ['분류', [b['대분류'], b['중분류'], b['개인분류']].filter(Boolean).join(' > ')], ['별점', b['별점'] ? '★'.repeat(Number(b['별점'])) : ''], ['한줄평', b['한줄평']]].filter(x => x[1])
    const body = `# ${b['제목']}\n\n${meta.map(([k, v]) => `- ${k}: ${v}`).join('\n')}\n\n## 필사 (${sn.length})\n\n` +
      sn.map(s => `### ${s['제목'] || '(제목 없음)'}${hasPage(s) ? ` · ${pgLabel(s['쪽수'])}` : ''}\n\n${s['유형'] === '인용' ? sText(s).split('\n').map(l => '> ' + l).join('\n') + (sMemo(s) ? '\n\n메모: ' + sMemo(s) : '') : s['내용']}\n${s['키워드'] ? '\n' + splitKw(s['키워드']).map(k => '#' + k.replace(/\s/g, '_')).join(' ') + '\n' : ''}`).join('\n')
    files.push({ name: uniqName(`책/${safeName(b['제목'])}.md`), text: body })
  })
  S.notes.forEach((n: Rec) => files.push({ name: uniqName(`노트/${safeName(n['제목'])}.md`), text: `---\n상태: ${n['상태']}\n묶음: ${n['묶음'] || ''}\n키워드: ${n['키워드'] || ''}\n작성일: ${n['작성일'] || ''}\n수정일: ${n['수정일'] || ''}\n발행링크: ${n['발행링크'] || ''}\n---\n\n# ${n['제목'] || ''}\n\n${n['본문']}\n` }))
  const todos = S.memos.filter((m: Rec) => m['종류'] === '할일'), memos = S.memos.filter((m: Rec) => m['종류'] !== '할일'), pages = allPages()
  files.push({ name: '메모.md', text: `# 메모\n\n${memos.map((m: Rec) => `- (${m['작성일'] || ''}) ${String(m['내용']).replace(/\n/g, ' ')}`).join('\n')}\n\n# 할 일\n\n${todos.map((m: Rec) => `- [${isDone(m) ? 'x' : ' '}] ${m['내용']}${m['마감일'] ? ` (마감 ${String(m['마감일']).slice(0, 10)}${m['마감시간'] ? ' ' + m['마감시간'] : ''})` : ''}`).join('\n')}\n${pages.length ? `\n# 필사할 쪽\n\n${pages.map(x => `- 『${(book(x.bid) || {})['제목'] || ''}』 ${x.m['내용']}`).join('\n')}\n` : ''}` })
  const blob = makeZip(files)
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `나의서재_백업_${S.today}.zip`
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 2000)
  toast(`책 ${S.books.length} · 글 ${S.notes.length} · 메모 파일로 내보냈어요`)
}

/* ===== 앱 잠금 (이 기기에서만, 비밀번호 4~8자리 숫자) ===== */
export async function pinHash(p: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('my-library:' + p))
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('')
}
function PinSetup() {
  useEffect(() => { setTimeout(() => $('pin1')?.focus(), 50) }, [])
  const save = async () => {
    const a = $('pin1')!.value, b = $('pin2')!.value
    if (!/^\d{4,8}$/.test(a)) { toast('숫자 4~8자리로 정해 주세요'); return }
    if (a !== b) { toast('두 번 넣은 비밀번호가 달라요'); return }
    LS.set('pin_hash', await pinHash(a)); closeModal(); toast('잠금을 켰어요'); emit()
  }
  return <><h3>새 비밀번호</h3><div className="small">숫자 4~8자리</div>
    <input className="field pin-in" id="pin1" type="password" inputMode="numeric" pattern="[0-9]*" maxLength={8} autoComplete="off" placeholder="비밀번호" />
    <input className="field pin-in" id="pin2" type="password" inputMode="numeric" pattern="[0-9]*" maxLength={8} autoComplete="off" placeholder="한 번 더" style={{ marginTop: 8 }} />
    <div className="small" style={{ marginTop: 8, color: 'var(--faint)' }}>잊어버리면 이 기기의 저장 데이터를 지우고 다시 로그인해야 해요. 서버의 기록은 그대로예요.</div>
    <div className="actions"><button className="btn" onClick={closeModal}>취소</button><button className="btn primary grow" onClick={save}>저장</button></div></>
}
function openLockSettings() {
  const on = !!LS.get('pin_hash')
  modal(<><h3>앱 잠금</h3>
    <div className="small" style={{ lineHeight: 1.6, marginBottom: 8 }}>앱을 열 때와, 1분 넘게 다른 앱을 쓰다 돌아올 때 비밀번호를 물어요. 이 기기에만 적용돼요.</div>
    {on ? <div className="actions"><button className="btn danger" onClick={() => { LS.del('pin_hash'); closeModal(); toast('잠금을 껐어요'); emit() }}>잠금 끄기</button><button className="btn grow" onClick={() => modal(<PinSetup />)}>비밀번호 바꾸기</button></div>
      : <div className="actions"><button className="btn primary grow" onClick={() => modal(<PinSetup />)}>잠금 켜기</button></div>}
    <div className="actions"><button className="btn grow" onClick={closeModal}>닫기</button></div></>)
}
export function LockScreen({ onOpen }: { onOpen: () => void }) {
  const [msg, setMsg] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => { setTimeout(() => ref.current?.focus(), 50) }, [])
  const tryPin = async (quiet?: boolean) => {
    const v = ref.current!.value
    if (await pinHash(v) === LS.get('pin_hash')) { onOpen(); return }
    if (!quiet || v.length >= 8) { setMsg('비밀번호가 달라요'); ref.current!.value = '' }
  }
  const forgot = () => {
    if (!confirm('이 기기의 저장 데이터를 지우고 잠금을 풀까요?\n서버의 기록은 그대로이고, 다시 로그인하면 돼요.')) return
    LS.del('pin_hash'); LS.del(OUTBOX_KEY); IDB.del(CACHE_KEY).then(() => location.reload())
  }
  return <div id="lock"><div className="lock"><div className="lock-box"><div className="lock-ic">🔒</div><b>나의 서재</b>
    <input ref={ref} className="field pin-in" id="pin-try" type="password" inputMode="numeric" pattern="[0-9]*" maxLength={8} autoComplete="off" placeholder="비밀번호"
      onInput={e => { if ((e.target as HTMLInputElement).value.length >= 4) tryPin(true) }} onKeyDown={e => { if (e.key === 'Enter') tryPin() }} />
    <div className="small" id="pin-msg" style={{ minHeight: '1.4em', marginTop: 6 }}>{msg}</div>
    <button className="btn primary" style={{ width: '100%' }} onClick={() => tryPin()}>열기</button>
    <button className="iconbtn" style={{ marginTop: 14, fontSize: 12.5 }} onClick={forgot}>비밀번호를 잊었어요</button></div></div></div>
}

/* ===== 업데이트 내역 · 공유 받기 점검 ===== */
export function openPatchNotes() {
  modal(<><h3>업데이트 내역 <Sub>지금 v{APP_VERSION}</Sub></h3>
    <div className="notes">{PATCH_NOTES.map((n, i) => <div className={'note ' + (i ? '' : 'now')} key={n.v}>
      <div className="nh"><b>v{n.v}</b><span>{n.t}</span><em>{n.d}</em></div>
      <ul>{n.items.map((x, j) => <li key={j}>{x}</li>)}</ul></div>)}</div>
    <div className="actions"><button className="btn primary grow" onClick={closeModal}>닫기</button></div></>)
}
function ShareCheck() {
  const [rows, setRows] = useState<React.ReactNode>('확인하는 중…')
  useEffect(() => { (async () => {
    const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as Rec).standalone === true
    let mf = false
    try { const r = await fetch('/manifest.webmanifest', { cache: 'no-store' }); mf = !!(await r.json()).share_target } catch { /* 없음 */ }
    const ua = navigator.userAgent
    const browser = /SamsungBrowser/.test(ua) ? '삼성 인터넷' : /Chrome/.test(ua) ? '크롬' : '기타 브라우저'
    const row = (ok: boolean, t: string, fix: string) => <div className={'chk ' + (ok ? 'ok' : 'no')} key={t}><b>{ok ? '✓' : '✕'}</b><span>{t}{!ok && fix && <><br /><em>{fix}</em></>}</span></div>
    setRows(<>{row(mf, '앱 설정에 공유 받기가 들어 있어요', '앱을 새로 고친 뒤 다시 확인해 주세요')}
      {row(standalone, standalone ? '설치한 앱으로 열려 있어요' : '지금은 브라우저에서 열려 있어요', '홈 화면 아이콘으로 열어 주세요. 아이콘이 없으면 크롬 메뉴(⋮) → 앱 설치')}
      {row(browser === '크롬', '브라우저: ' + browser, '공유 받기는 크롬으로 설치한 앱에서 가장 잘 돼요. 크롬에서 주소를 열고 메뉴(⋮) → 앱 설치')}</>)
  })() }, [])
  return <><h3>공유 받기 점검</h3><div id="chk-box" className="small">{rows}</div>
    <div className="small" style={{ lineHeight: 1.7, marginTop: 12 }}>모두 ✓인데도 공유 목록에 없으면: 홈 화면 아이콘을 지우고 → 크롬에서 앱 주소를 열고 → 메뉴(⋮) → <b>앱 설치</b>로 다시 설치한 뒤, 휴대폰을 한 번 껐다 켜 주세요.<br />
      공유 목록 맨 끝 <b>더보기</b>에 숨어 있을 수도 있어요.<br /><br />
      공유 대신 쓰는 방법: 텍스트 추출에서 <b>복사</b> → 앱에서 책을 열고 <b>+ 문장 추가</b> → 내용 칸에 붙여넣기. 줄바꿈 정리와 AI 제목은 공유와 똑같이 돼요.</div>
    <div className="actions"><button className="btn primary grow" onClick={closeModal}>닫기</button></div></>
}

export async function sbLogout() {
  try { await pushOff() } catch { /* 무시 */ }
  try { await sb.auth.signOut() } catch { /* 무시 */ }
  await IDB.del(CACHE_KEY); LS.del(OUTBOX_KEY); location.replace('/')
}

/* ===== 설정 화면 ===== */
function driveSub() {
  const st = driveSt()
  if (!st || !st.connected) return '꺼짐 · 눌러서 연결하기'
  const on = st.auto ? (st.freq === 'day' ? '켜짐 · 매일' : '켜짐 · 매주') : '자동 꺼짐'
  return st.last_err ? `⚠ 마지막 백업 실패 · ${on}` : `${on} · 마지막 ${st.last_at ? fmtWhen(st.last_at) : '아직 없음'}`
}
function GoalBox() {
  const st = S.settings || {}, ref = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false)
  useEffect(() => { setTimeout(() => ref.current?.focus(), 50) }, [])
  const save = async () => {
    setBusy(true)
    try { const r = await call('saveSettings', { goal: (ref.current?.value || '').trim(), libraryName: st.libraryName || '', libraryUrl: st.libraryUrl || '' }); S.settings = r; saveCache(); closeModal(); toast('저장했어요'); emit() } catch { setBusy(false) /* call이 알려 줘요 */ }
  }
  return <><h3>{S.today.slice(0, 4)}년 독서 목표</h3>
    <input ref={ref} className="field" id="set-goal" inputMode="numeric" defaultValue={st.goal} placeholder="예: 60" aria-label="올해 읽을 책 수 (권)" onKeyDown={e => { if (e.key === 'Enter') save() }} />
    <div className="small" style={{ marginTop: 8 }}>올해 읽고 싶은 책 수를 숫자로 적어 주세요 (권).</div>
    <div className="actions"><button className="btn" onClick={closeModal}>취소</button><button className="btn primary grow" disabled={busy} onClick={save}>{busy ? '저장하는 중…' : '저장'}</button></div></>
}
const goalText = () => { const g = String((S.settings || {}).goal || '').trim(); return g ? g + '권' : '없음' }
const onOff = (v: boolean) => v ? '켜짐' : '꺼짐'
const pushIsOn = () => pushSupported() && Notification.permission === 'granted' && !!LS.get('push_on')
const reload = () => {
  if (!confirm(S.outbox.length ? `아직 서버에 안 올라간 기록 ${S.outbox.length}개가 있어요. 그래도 비울까요?` : '이 기기에 저장된 것을 비우고 서버에서 다시 받을까요?\n서버의 기록은 그대로예요.')) return
  resetLocal()
}

/* 묶음 7개: 폰은 첫 화면에서 누르면 안쪽 화면, PC는 왼쪽 묶음 · 오른쪽 내용 (v3.6) */
const SECTIONS: { k: string; t: string; sub: () => string; body: () => ReactNode }[] = [
  { k: 'reading', t: '독서', sub: () => `목표 ${goalText()} · 할 일 ${onOff(extrasOn())}`, body: () => <div className="set-card">
    <SetRow title="독서 목표" val={'올해 ' + goalText()} onClick={() => modal(<GoalBox />)} />
    <SetSwitch title="할 일 기능 쓰기" sub="기록 탭에 할 일 목록 · 마감일" on={extrasOn()} onChange={v => tgSaveOpt('extras', v)} /></div> },
  { k: 'display', t: '화면', sub: () => [(MODES.find(m => m[0] === curMode()) || MODES[0])[1], (THEMES.find(t => t.id === curTheme()) || THEMES[0]).name, (ACCENTS.find(a => a[0] === curAccent()) || ACCENTS[0])[1] + ' 색'].join(' · '), body: () => <DesignPanel /> },
  { k: 'notify', t: '알림', sub: () => onOff(pushIsOn()) + ' · 반납일, 짝꿍 소식', body: () => <NotifyPanel /> },
  { k: 'together', t: '같이 쓰기', sub: () => `함께 탭 ${onOff(togetherOn())} · 프로필, 보여줄 것`, body: () => <>
    <div className="set-card"><SetSwitch title="‘함께’ 탭 쓰기" sub="끄면 탭이 숨겨져요. 보여준 기록은 그대로예요" on={togetherOn()} onChange={v => tgSaveOpt('together', v)} /></div>
    <div className="set-sec">내 정보</div>
    <div className="set-card"><SetRow title="내 프로필" sub="이름 · 프로필 사진" onClick={openMyProfile} /><SetRow title="보여줄 것 설정" sub="짝꿍에게 보여줄 책과 문장" onClick={openShareSettings} /></div></> },
  { k: 'records', t: '기록 관리', sub: driveShort, body: () => <>
    <div className="set-sec">자동으로</div>
    <div className="set-card"><SetRow title="구글 드라이브 자동 백업" sub={driveSub()} onClick={openDriveBox} />
      <SetRow title="서버 자동 백업" sub="매주 일요일 · 최근 8주 보관 · 내려받기" onClick={() => modal(<Backups />)} /></div>
    <div className="set-sec">직접</div>
    <div className="set-card"><SetRow title="전체 내보내기" sub="책 · 필사 · 글 · 메모를 마크다운 파일로" onClick={exportMarkdown} />
      <SetRow title="새로 불러오기" sub="이 기기를 비우고 서버에서 다시 받아요" onClick={reload} /></div></> },
  { k: 'account', t: '계정 · 보안', sub: () => `앱 잠금 ${onOff(!!LS.get('pin_hash'))} · 로그아웃, 탈퇴`, body: () => <>
    <div className="set-card"><SetRow title="앱 잠금" sub="열 때 비밀번호를 물어요" val={onOff(!!LS.get('pin_hash'))} onClick={openLockSettings} />
      <SetRow title="로그아웃" onClick={() => { if (confirm('로그아웃할까요?')) sbLogout() }} /></div>
    <div className="set-card" style={{ marginTop: 24 }}><SetRow danger title="탈퇴" sub="모든 기록이 지워지고 되돌릴 수 없어요" onClick={openDeleteAccount} /></div></> },
  { k: 'help', t: '도움말 · 정보', sub: () => '사용법 · 업데이트 내역 v' + APP_VERSION, body: () => <><div className="set-card">
    <SetRow title="사용법" sub="책 담기부터 백업 · 알림까지 그림으로 13가지" onClick={() => go('settings', 'manual')} />
    <SetRow title="처음 쓰는 법" sub="책 담기 · 필사 · 독서 기록 안내 3장" onClick={openOnboarding} />
    <SetRow title="홈 화면에 추가하기" sub="아이폰 · 안드로이드 설치 안내" onClick={openInstallGuide} />
    <SetRow title="공유 받기 점검" sub="공유 목록에 안 보일 때" onClick={() => modal(<ShareCheck />)} />
    <SetRow title="업데이트 내역" val={'v' + APP_VERSION} onClick={openPatchNotes} /></div><Sign at="help" /></> },
]
function AccountCard() {
  return <div className="set-card set-me"><span className="set-av"><SetIcon k="user" /></span>
    <span className="set-tx"><b>{(sbSession() || { user: {} as Rec }).user.email || ''}</b><span>{S.outbox.length ? `올라가길 기다리는 기록 ${S.outbox.length}개` : '기록이 모두 저장됐어요'}</span></span></div>
}
// 첫 화면용 한 줄 (자세한 시각은 안쪽 화면에서)
function driveShort() {
  const st = driveSt()
  if (!st || !st.connected) return '드라이브 백업 꺼짐 · 내보내기'
  if (st.last_err) return '⚠ 드라이브 백업 실패 · 눌러서 확인'
  const d = st.last_at ? new Date(st.last_at) : null
  return `드라이브 백업 ${onOff(st.auto)}${d ? ` · 마지막 ${d.getMonth() + 1}월 ${d.getDate()}일` : ''}`
}
export function SettingsView() {
  const wide = useWide()
  useEffect(() => { driveLoad() }, [])
  const man = isManual(S.setSec), cur = SECTIONS.find(x => x.k === (man ? 'help' : S.setSec))
  if (wide) {
    const c = cur || SECTIONS[0]
    return <section id="v-settings" className="set-pc">
      <div className="set-side"><h1>설정</h1><nav aria-label="설정 묶음">{SECTIONS.map(x => <button type="button" key={x.k} className={x.k === c.k ? 'on' : ''} aria-current={x.k === c.k ? 'page' : undefined} onClick={() => go('settings', x.k)}><SetIcon k={x.k} />{x.t}</button>)}</nav></div>
      <div className="set-main" key={man ? S.setSec : c.k}>
        {man ? <><button className="iconbtn man-back" onClick={() => go('settings', S.setSec === 'manual' ? 'help' : 'manual')}>← {S.setSec === 'manual' ? c.t : '사용법'}</button><h2>{manualTitle(S.setSec)}</h2><ManualBody k={S.setSec} /></>
          : <><h2>{c.t}</h2>{c.k === 'account' && <AccountCard />}{c.body()}{c === SECTIONS[0] && <Sign at="settings" />}</>}</div>
    </section>
  }
  if (man) return <section id="v-settings" key={S.setSec}>
    <div className="topbar"><button className="iconbtn" onClick={goBack}>← {S.setSec === 'manual' ? '도움말 · 정보' : '사용법'}</button></div>
    <div className="view-head"><h1>{manualTitle(S.setSec)}</h1></div>
    <ManualBody k={S.setSec} />
    <div style={{ height: 30 }} />
  </section>
  return <section id="v-settings" key={cur ? cur.k : ''}>
    <div className="topbar"><button className="iconbtn" onClick={goBack}>← {cur ? '설정' : '뒤로'}</button></div>
    <div className="view-head"><h1>{cur ? cur.t : '설정'}</h1></div>
    {cur ? cur.body() : <><AccountCard />
      <div className="set-card">{SECTIONS.map(x => <SetRow key={x.k} icon={x.k} title={x.t} sub={x.sub()} onClick={() => go('settings', x.k)} />)}</div><Sign at="settings" /></>}
    <div style={{ height: 30 }} />
  </section>
}
export { Store }

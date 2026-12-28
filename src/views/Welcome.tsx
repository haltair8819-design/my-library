/* 모임원 맞이 (v3.5): 첫 화면 안내 3장 · 홈 화면에 추가 안내 · 드라이브 백업 카드 · 탈퇴 */
import { useEffect, useState } from 'react'

import { modal, closeModal, toast, errMsg } from '../lib/ui'
import { setOnboardSeen, isStandalone, isIOS, driveReady, driveSt, driveLoad, driveNext, fmtWhen, driveCardKind, driveSnooze, driveConnect, driveSetOpt, driveNow, driveDisconnect, deleteAccount } from '../lib/member'
import { Spin } from '../components/common'
import type { Rec } from '../lib/core'
import { sb } from '../lib/supabase'
import { IDB, CACHE_KEY, OUTBOX_KEY } from '../lib/store/local'
import { LS } from '../lib/core'

const STEPS = [
  { ic: '📚', t: '책 담기', d: '오른쪽 아래 ＋를 눌러 책을 추가해요. 제목으로 찾거나 바코드를 찍으면 표지 · 저자 · 쪽수가 들어가요. 읽는 중 · 완독 · 읽고 싶은 책으로 나눠 담아요.' },
  { ic: '❝', t: '필사 쓰기', d: '책을 열고 ＋ 문장을 누르면 마음에 든 문장을 옮겨 적어요. 쪽수 · 키워드 · 내 생각을 함께 남기면, 나중에 키워드로 다시 모아 볼 수 있어요.' },
  { ic: '📖', t: '독서 기록', d: '읽은 날 ‘여기까지 읽었어요’에 쪽수를 넣으면 오늘 읽은 양 · 연속 기록 · 통계가 쌓여요. 다 읽으면 별점과 한 줄 평으로 마무리해요.' },
]
function Onboarding() {
  const [i, setI] = useState(0)
  const st = STEPS[i], last = i === STEPS.length - 1
  const done = () => { setOnboardSeen(); closeModal(); if (!isStandalone()) setTimeout(openInstallGuide, 250) }
  return <>
    <div className="text-center" style={{ padding: '8px 4px 0' }}>
      <div style={{ fontSize: 44, lineHeight: 1.2 }}>{st.ic}</div>
      <div className="small" style={{ marginTop: 6 }}>{i + 1} / {STEPS.length}</div>
      <h3 style={{ marginTop: 4 }}>{st.t}</h3>
      <div className="text-sub" style={{ lineHeight: 1.75, fontSize: 14.5, minHeight: '7.2em' }}>{st.d}</div>
      <div className="flex justify-center gap-1.5" style={{ margin: '10px 0 2px' }}>{STEPS.map((_, k) => <span key={k} className={'inline-block rounded-full ' + (k === i ? 'bg-accent' : 'bg-accent-soft')} style={{ width: 8, height: 8 }} />)}</div>
    </div>
    <div className="actions">
      {i > 0 ? <button className="btn" onClick={() => setI(i - 1)}>이전</button> : <button className="btn" onClick={done}>건너뛰기</button>}
      <button className="btn primary grow" onClick={() => last ? done() : setI(i + 1)}>{last ? '시작하기' : '다음'}</button>
    </div></>
}
export function openOnboarding() { modal(<Onboarding />) }

function InstallGuide() {
  const ios = isIOS()
  return <><h3>홈 화면에 추가하기</h3>
    <div className="small" style={{ lineHeight: 1.7 }}>앱처럼 아이콘을 눌러 바로 열 수 있어요. 스토어 설치는 필요 없어요.</div>
    {isStandalone() && <div className="notice" style={{ marginTop: 10 }}>✓ 지금 홈 화면 앱으로 열려 있어요</div>}
    <div className="panel2" style={{ marginTop: 12 }}><h4>{ios ? '아이폰 (사파리)' : '안드로이드 (크롬)'}</h4>
      <ol className="set-guide">{ios ? <>
        <li><b>사파리</b>로 앱 주소를 열어요 (당근 · 카톡 같은 앱 안에서 열렸다면 주소를 복사해 사파리에 붙여넣기)</li>
        <li><b>⋯</b>를 누르고 <b>공유(□↑)</b>를 눌러요 (⋯가 없으면 바로 공유 버튼)</li>
        <li><b>홈 화면에 추가</b> → <b>‘웹 앱으로 열기’</b>를 켜고 <b>추가</b></li></> : <>
        <li><b>크롬</b>으로 앱 주소를 열어요 (당근 · 카톡 같은 앱 안에서 열렸다면 주소를 복사해 크롬에 붙여넣기)</li>
        <li>오른쪽 위 <b>⋮ 메뉴</b>를 눌러요</li>
        <li><b>홈 화면에 추가</b> 또는 <b>앱 설치</b> → <b>설치</b></li></>}</ol></div>
    <div className="panel2" style={{ marginTop: 10 }}><h4>{ios ? '안드로이드 (크롬)' : '아이폰 (사파리)'}</h4>
      <div className="small" style={{ lineHeight: 1.7 }}>{ios ? '크롬으로 열고 ⋮ 메뉴 → 홈 화면에 추가 (또는 앱 설치)' : '사파리로 열고 ⋯ → 공유(□↑) → 홈 화면에 추가 (⋯가 없으면 바로 공유 버튼)'}</div></div>
    <div className="small" style={{ marginTop: 10, color: 'var(--faint)' }}>설치한 뒤에는 홈 화면의 ‘나의 서재’ 아이콘으로 열어 주세요. 같은 구글 계정으로 로그인하면 폰 · 컴퓨터 어디서나 같은 기록이 보여요.</div>
    <div className="actions"><button className="btn primary grow" onClick={closeModal}>확인</button></div></>
}
export function openInstallGuide() { modal(<InstallGuide />) }

/* ----- 구글 드라이브 자동 백업 (v3.5.4) ----- */
const busyText = (b: string) => b === 'connect' ? '연결하는 중… (첫 백업까지)' : b === 'now' ? '백업하는 중…' : '저장하는 중…'
async function act(fn: () => Promise<unknown>, ok: string, setBusy?: (v: string) => void, tag = '') {
  setBusy?.(tag)
  try { await fn(); if (ok) toast(ok) } catch (e) { toast('⚠ ' + errMsg(e)) } finally { setBusy?.('') }
}
export function Switch({ on, disabled, label, onChange }: { on: boolean; label?: string; disabled?: boolean; onChange: (v: boolean) => void }) {
  return <button type="button" role="switch" aria-label={label} aria-checked={on} disabled={disabled} onClick={() => onChange(!on)}
    className={'relative inline-flex shrink-0 items-center rounded-full border-0 cursor-pointer transition-colors ' + (on ? 'bg-accent' : 'bg-faint') + (disabled ? ' opacity-50' : '')}
    style={{ width: 50, height: 28, padding: 0 }}>
    <span className="absolute rounded-full bg-card shadow transition-all" style={{ width: 22, height: 22, top: 3, left: on ? 25 : 3 }} /></button>
}
function DriveBox() {
  const [busy, setBusy] = useState('')
  useEffect(() => { driveLoad() }, [])
  const st = driveSt()
  const folderUrl = st && st.folder ? 'https://drive.google.com/drive/folders/' + st.folder : 'https://drive.google.com'
  const errT = st && st.last_err ? st.last_err : ''
  return <>
    <h3>구글 드라이브 자동 백업</h3>
    <div className="small" style={{ lineHeight: 1.7 }}>한 번 연결해 두면, 앱을 열지 않아도 서버가 <b>매일</b> 또는 <b>매주</b> 내 구글 드라이브의 ‘나의 서재 백업’ 폴더에 저장해요. 파일(.json)과 <b>구글 시트</b>(책 · 필사 · 독서 기록 · 노트 · 메모)를 함께 만들고, 최근 15개씩 보관해요.</div>
    {!driveReady() || (st && !st.ready) ? <div className="notice" style={{ marginTop: 12 }}>드라이브 백업을 준비하는 중이에요. 곧 쓸 수 있어요.</div>
      : !st ? <div className="drill" style={{ marginTop: 12 }}><Spin /> 확인하는 중…</div>
      : <>
        <div className="panel2" style={{ marginTop: 12 }}>
          <div className="kw-row"><span className="text-sub">연결</span><b style={{ fontWeight: 600 }} className={st.connected ? '' : 'text-warn'}>{st.connected ? '✓ 연결됨' : '연결 안 됨'}</b></div>
          <div className="kw-row"><span className="text-sub">자동 백업</span><b style={{ fontWeight: 600 }} className={st.connected && st.auto ? 'text-accent' : 'text-faint'}>{st.connected && st.auto ? (st.freq === 'day' ? '켜짐 · 매일' : '켜짐 · 매주') : '꺼짐'}</b></div>
          <div className="kw-row"><span className="text-sub">마지막 백업</span><b style={{ fontWeight: 600 }}>{st.last_at ? fmtWhen(st.last_at) : '아직 없어요'}</b></div>
          {st.connected && st.auto && <div className="kw-row"><span className="text-sub">다음 백업</span><b style={{ fontWeight: 600 }}>{driveNext(st)}</b></div>}
          {st.connected && <div className="kw-row"><span className="text-sub">저장 위치</span><a href={folderUrl} target="_blank" rel="noreferrer">내 드라이브 › 나의 서재 백업 ↗</a></div>}
          {errT && <div className="small" style={{ marginTop: 8, lineHeight: 1.6, color: 'var(--warn)' }}>⚠ {st.last_err_at ? fmtWhen(st.last_err_at) + ' ' : ''}백업 실패: {errT}</div>}
        </div>
        {st.connected && <div className="panel2" style={{ marginTop: 10 }}>
          <div className="flex items-center justify-between gap-3"><b>자동 백업</b><Switch label="자동 백업" on={st.auto} disabled={!!busy} onChange={v => act(() => driveSetOpt({ auto: v }), v ? '자동 백업을 켰어요' : '자동 백업을 껐어요')} /></div>
          <div className={'seg mode-seg ' + (st.auto ? '' : 'dim')} style={{ marginTop: 10 }}>{([['day', '매일'], ['week', '매주']] as const).map(([k, t]) =>
            <button key={k} className={st.freq === k ? 'on' : ''} disabled={!st.auto || !!busy} onClick={() => act(() => driveSetOpt({ freq: k }), t + ' 백업할게요')}>{t}</button>)}</div>
        </div>}
        <div className="actions">
          {st.connected ? <>
            <button className="btn" disabled={!!busy} onClick={() => { if (confirm('드라이브 연결을 끊을까요?\n이미 저장된 백업 파일은 드라이브에 그대로 남아요.')) act(driveDisconnect, '연결을 끊었어요', setBusy, 'off') }}>연결 끊기</button>
            <button className="btn primary grow" disabled={!!busy} onClick={() => act(driveNow, '내 구글 드라이브에 백업했어요', setBusy, 'now')}>{busy ? busyText(busy) : '지금 백업하기'}</button></>
            : <button className="btn primary grow" disabled={!!busy} onClick={() => act(driveConnect, '연결했어요. 첫 백업도 저장했어요', setBusy, 'connect')}>{busy ? busyText(busy) : '구글 드라이브 연결하기'}</button>}
        </div>
      </>}
    <div className="small" style={{ marginTop: 12, color: 'var(--faint)', lineHeight: 1.6 }}>이와 따로, 서버에도 매주 일요일 새벽에 기록 전체를 저장해요 (설정 → 기록 관리 → 서버 자동 백업에서 내려받기). 앱이 만든 파일만 다루는 권한이라 드라이브의 다른 파일은 보지 않아요.</div>
    <div className="actions"><button className="btn grow" onClick={closeModal}>닫기</button></div>
  </>
}
export function openDriveBox() { modal(<DriveBox />) }
export function DriveCard() {
  const k = driveCardKind(); if (!k) return null
  return k === 'error'
    ? <div className="panel2" style={{ marginTop: 10 }}><h4 style={{ color: 'var(--warn)' }}>⚠ 드라이브 자동 백업이 실패했어요</h4>
        <div className="small" style={{ lineHeight: 1.6 }}>{(driveSt() || {} as Rec).last_err}</div>
        <div className="actions" style={{ marginTop: 8 }}><button className="btn primary grow" onClick={openDriveBox}>확인하기</button></div></div>
    : <div className="panel2" style={{ marginTop: 10 }}><h4>☁️ 내 기록을 구글 드라이브에 자동으로 백업해 보세요</h4>
        <div className="small" style={{ lineHeight: 1.6 }}>한 번만 연결하면 매주 내 드라이브에 파일과 구글 시트로 저장돼요.</div>
        <div className="actions" style={{ marginTop: 8 }}><button className="btn" onClick={driveSnooze}>다음에</button><button className="btn primary grow" onClick={openDriveBox}>알아보기</button></div></div>
}

/* ----- 탈퇴 ----- */
function DeleteAccountBox() {
  const [w, setW] = useState(''), [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    try {
      await deleteAccount()
      try { await sb.auth.signOut() } catch { /* 이미 지워짐 */ }
      await IDB.del(CACHE_KEY); LS.del(OUTBOX_KEY)
      alert('탈퇴했어요. 그동안 써 주셔서 고마워요.'); location.replace('/')
    } catch (e) { toast('⚠ ' + errMsg(e)); setBusy(false) }
  }
  return <><h3>탈퇴</h3>
    <div className="small" style={{ lineHeight: 1.7 }}>내 책 · 필사 · 노트 · 메모 · 독서 기록 · 프로필 사진 · 서버 백업이 <b className="text-warn">모두 지워지고 되돌릴 수 없어요.</b> 내 구글 드라이브에 저장한 백업 파일은 그대로 남아요.<br />
      필요하면 먼저 설정 → 기록 관리에서 ‘전체 내보내기’나 ‘구글 드라이브 자동 백업’으로 기록을 받아 두세요.</div>
    <input className="field" style={{ marginTop: 12 }} placeholder="탈퇴하려면 ‘탈퇴’라고 적어 주세요" value={w} onChange={e => setW(e.target.value)} autoComplete="off" />
    <div className="actions"><button className="btn" onClick={closeModal}>취소</button>
      <button className="btn danger grow" disabled={w.trim() !== '탈퇴' || busy} onClick={go}>{busy ? '지우는 중…' : '모든 기록 지우고 탈퇴'}</button></div></>
}
export function openDeleteAccount() { modal(<DeleteAccountBox />) }

/* 모임원 맞이 (v3.5): 첫 화면 안내 3장 · 홈 화면에 추가 안내 · 드라이브 백업 카드 · 탈퇴 */
import { useState } from 'react'
import { emit } from '../lib/core'
import { modal, closeModal, toast, errMsg } from '../lib/ui'
import { setOnboardSeen, isStandalone, isIOS, driveReady, driveDue, driveBackup, driveSnooze, driveLast, deleteAccount } from '../lib/member'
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
        <li>아래쪽 <b>공유 버튼(□↑)</b>을 눌러요</li>
        <li><b>홈 화면에 추가</b> → 오른쪽 위 <b>추가</b></li></> : <>
        <li><b>크롬</b>으로 앱 주소를 열어요 (당근 · 카톡 같은 앱 안에서 열렸다면 주소를 복사해 크롬에 붙여넣기)</li>
        <li>오른쪽 위 <b>⋮ 메뉴</b>를 눌러요</li>
        <li><b>홈 화면에 추가</b> 또는 <b>앱 설치</b> → <b>설치</b></li></>}</ol></div>
    <div className="panel2" style={{ marginTop: 10 }}><h4>{ios ? '안드로이드 (크롬)' : '아이폰 (사파리)'}</h4>
      <div className="small" style={{ lineHeight: 1.7 }}>{ios ? '크롬으로 열고 ⋮ 메뉴 → 홈 화면에 추가 (또는 앱 설치)' : '사파리로 열고 공유 버튼(□↑) → 홈 화면에 추가'}</div></div>
    <div className="small" style={{ marginTop: 10, color: 'var(--faint)' }}>설치한 뒤에는 홈 화면의 ‘나의 서재’ 아이콘으로 열어 주세요. 같은 구글 계정으로 로그인하면 폰 · 컴퓨터 어디서나 같은 기록이 보여요.</div>
    <div className="actions"><button className="btn primary grow" onClick={closeModal}>확인</button></div></>
}
export function openInstallGuide() { modal(<InstallGuide />) }

/* ----- 드라이브 백업 ----- */
export async function runDriveBackup(btn?: HTMLButtonElement | null) {
  if (btn) { btn.disabled = true; btn.textContent = '저장하는 중…' }
  try { const name = await driveBackup(); toast('내 구글 드라이브에 저장했어요 · ' + name) }
  catch (e) { toast('⚠ ' + errMsg(e)) }
  finally { if (btn) { btn.disabled = false; btn.textContent = '드라이브에 저장' } }
}
export function DriveCard() {
  if (!driveDue()) return null
  const last = driveLast()
  return <div className="panel2" style={{ marginTop: 10 }}>
    <h4>☁️ 내 구글 드라이브에 백업할 때예요</h4>
    <div className="small" style={{ lineHeight: 1.6 }}>{last ? `마지막 백업 ${last.slice(0, 10).replace(/-/g, '.')} · ` : ''}책 · 필사 · 노트 · 메모를 파일과 구글 시트로 내 드라이브에 저장해요. 앱이 만든 파일만 다뤄요.</div>
    <div className="actions" style={{ marginTop: 8 }}><button className="btn" onClick={driveSnooze}>다음에</button>
      <button className="btn primary grow" onClick={e => runDriveBackup(e.currentTarget)}>드라이브에 저장</button></div></div>
}
export function DriveBackupBox() {
  const last = driveLast()
  return <><h3>구글 드라이브 백업</h3>
    <div className="small" style={{ lineHeight: 1.7 }}>책 · 필사 · 노트 · 메모 · 독서 기록 전체를 <b>내 구글 드라이브</b>에 저장해요. 다시 불러올 수 있는 파일(.json)과, 바로 열어 보는 <b>구글 시트</b>(책 · 필사 · 독서 기록 · 노트 · 메모 탭)를 같이 만들어요. 7일이 지나면 서재 위에 알려 드려요.<br />
      앱이 만든 파일만 볼 수 있는 권한이라, 드라이브의 다른 파일은 보지 않아요.</div>
    <div className="small" style={{ marginTop: 8 }}>{last ? '마지막 백업: ' + last.slice(0, 16).replace('T', ' ') : '아직 드라이브에 백업한 적이 없어요'}</div>
    {!driveReady() && <div className="notice" style={{ marginTop: 10 }}>드라이브 백업을 준비하는 중이에요. 곧 쓸 수 있어요.</div>}
    <div className="actions"><button className="btn" onClick={closeModal}>닫기</button>
      <button className="btn primary grow" disabled={!driveReady()} onClick={e => runDriveBackup(e.currentTarget).then(emit)}>드라이브에 저장</button></div></>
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
      필요하면 먼저 설정 → ‘전체 내보내기’나 ‘구글 드라이브 백업’으로 기록을 받아 두세요.</div>
    <input className="field" style={{ marginTop: 12 }} placeholder="탈퇴하려면 ‘탈퇴’라고 적어 주세요" value={w} onChange={e => setW(e.target.value)} autoComplete="off" />
    <div className="actions"><button className="btn" onClick={closeModal}>취소</button>
      <button className="btn danger grow" disabled={w.trim() !== '탈퇴' || busy} onClick={go}>{busy ? '지우는 중…' : '모든 기록 지우고 탈퇴'}</button></div></>
}
export function openDeleteAccount() { modal(<DeleteAccountBox />) }

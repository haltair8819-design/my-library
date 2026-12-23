/* 독서모임원 맞이 (v3.5): 새로 들어온 사람 기본 화면 · 첫 안내 · 구글 드라이브 백업 · 탈퇴 */
import { S, LS, emit, type Rec } from './core'
import { sbSession, sbUid } from './supabase'
import { Store, sbFn } from './store/server'
import { saveCache } from './store/local'
import { backupSheet } from './sheet'

// 이 날 이후에 가입한 사람은 '모임원 기본 화면'으로 시작해요 (그 전 사람 화면은 그대로)
const MEMBER_FROM = '2026-12-23T00:00:00Z'
export function isNewMember() {
  const u = (sbSession() || { user: {} as Rec }).user as Rec
  return !!u.created_at && String(u.created_at) >= MEMBER_FROM
}
/** 처음 한 번: '함께' 탭 · 할 일 기능을 꺼 둔 채로 시작 (설정에서 켤 수 있어요) */
export function memberInit() {
  if (!isNewMember() || (S.settings || {}).member_v) return false
  const opt = { together: false, extras: false, member_v: 1 }
  S.settings = Object.assign({}, S.settings, opt); emit()
  Store.run('saveSettings', opt).then((r: Rec) => { if (r) S.settings = r; saveCache(); emit() }).catch(() => { /* 다음에 다시 */ })
  return true
}
export const onboardSeen = () => !!LS.get('onboard_v1')
export const setOnboardSeen = () => LS.set('onboard_v1', '1')
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as Rec).standalone === true
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/* ----- 구글 드라이브 백업: 내 기록 전체를 파일 하나로 내 드라이브에 (앱이 만든 파일만 다루는 drive.file 권한) ----- */
const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string) || ''
const DRIVE_AT = 'drive_at_v1', DRIVE_SNOOZE = 'drive_snooze_v1'
export const driveReady = () => !!CLIENT_ID
export const driveLast = () => String((S.settings || {}).driveAt || LS.get(DRIVE_AT) || '')
const daysSince = (iso: string) => iso ? (Date.now() - new Date(iso).getTime()) / 864e5 : Infinity
/** 서재 위에 '드라이브에 백업할 때예요' 카드를 보여 줄지: 마지막 백업이 7일 넘었고, 기록이 있고, 미뤄 두지 않았을 때 */
export function driveDue() {
  if (!driveReady() || !S.loaded || !S.books.length) return false
  if (daysSince(String(LS.get(DRIVE_SNOOZE) || '')) < 7) return false
  return daysSince(driveLast()) >= 7
}
export function driveSnooze() { LS.set(DRIVE_SNOOZE, new Date().toISOString()); emit() }

declare global { interface Window { google?: Rec } }
let gisP: Promise<void> | null = null
function loadGis() {
  if (window.google && window.google.accounts) return Promise.resolve()
  if (!gisP) gisP = new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true
    s.onload = () => ok(); s.onerror = () => { gisP = null; no(new Error('구글 연결을 불러오지 못했어요')) }
    document.head.appendChild(s)
  })
  return gisP
}
function driveToken(): Promise<string> {
  return loadGis().then(() => new Promise<string>((ok, no) => {
    const email = ((sbSession() || { user: {} as Rec }).user as Rec).email || ''
    const tc = window.google!.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID, scope: 'https://www.googleapis.com/auth/drive.file', login_hint: email,
      callback: (r: Rec) => r && r.access_token ? ok(r.access_token) : no(new Error('드라이브 허용이 필요해요')),
      error_callback: (e: Rec) => no(new Error(e && e.type === 'popup_closed' ? '드라이브 허용 창을 닫았어요' : '드라이브에 연결하지 못했어요')),
    })
    tc.requestAccessToken({ prompt: '' })
  }))
}
function backupJson() {
  return JSON.stringify({ app: '나의 서재', made: new Date().toISOString(), user_id: sbUid(),
    books: S.books, snippets: S.snips, notes: S.notes, memos: S.memos, logs: S.logs, settings: S.settings })
}
/** 버튼을 눌렀을 때 불러요 (구글 허용 창이 뜰 수 있어서 꼭 누른 순간에) */
export async function driveBackup() {
  const token = await driveToken()
  const day = S.today || new Date().toISOString().slice(0, 10)
  const meta = { name: `나의서재-백업-${day}.json`, mimeType: 'application/json', description: '나의 서재 기록 전체 (책 · 필사 · 노트 · 메모 · 독서 기록)' }
  const fd = new FormData()
  fd.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }))
  fd.append('file', new Blob([backupJson()], { type: 'application/json' }))
  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd })
  if (!res.ok) throw new Error('드라이브에 저장하지 못했어요 (' + res.status + ')')
  // 같은 내용을 구글 시트로도 (책 · 필사 · 독서 기록 · 노트 · 메모 탭) — v3.5.3
  const sm = { name: `나의서재-백업-${day}`, mimeType: 'application/vnd.google-apps.spreadsheet', description: meta.description }
  const fd2 = new FormData()
  fd2.append('metadata', new Blob([JSON.stringify(sm)], { type: 'application/json' }))
  fd2.append('file', backupSheet())
  const res2 = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: fd2 })
  if (!res2.ok) throw new Error('파일은 저장했지만 스프레드시트를 만들지 못했어요 (' + res2.status + ')')
  const at = new Date().toISOString(); LS.set(DRIVE_AT, at); LS.del(DRIVE_SNOOZE)
  S.settings = Object.assign({}, S.settings, { driveAt: at }); emit()
  Store.run('saveSettings', { driveAt: at }).then((r: Rec) => { if (r) S.settings = r; saveCache(); emit() }).catch(() => { /* 이 기기엔 남아 있어요 */ })
  return meta.name + ' · 스프레드시트'
}

/* ----- 탈퇴 ----- */
export async function deleteAccount() { return sbFn('deleteAccount', ['탈퇴']) }

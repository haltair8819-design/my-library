/* 독서모임원 맞이 (v3.5): 새로 들어온 사람 기본 화면 · 첫 안내 · 구글 드라이브 백업 · 탈퇴 */
import { S, LS, emit, type Rec } from './core'
import { sbSession, sbUid } from './supabase'
import { Store, sbFn } from './store/server'
import { saveCache } from './store/local'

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

/* ----- 구글 드라이브 자동 백업 (v3.5.4): 한 번 '연결'하면 서버가 매일/매주 내 드라이브 '나의 서재 백업' 폴더에
 * 파일과 구글 시트를 저장해요 (최근 15개). 앱을 열지 않아도 돼요. 권한은 앱이 만든 파일만 다루는 drive.file ----- */
const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string) || ''
const DRIVE_ST = 'drive_st_v1', DRIVE_SNOOZE = 'drive_snooze_v1'
export type DriveSt = { ready: boolean; connected: boolean; auto: boolean; freq: 'day' | 'week'; folder: string | null; last_at: string | null; last_name: string | null; last_err: string | null; last_err_at: string | null }
export const driveReady = () => !!CLIENT_ID
export function driveSt(): DriveSt | null {
  if (S.driveSt !== undefined) return S.driveSt
  try { S.driveSt = JSON.parse(LS.get(DRIVE_ST) || 'null') } catch { S.driveSt = null }
  return S.driveSt
}
function setSt(st: DriveSt | null) { S.driveSt = st; LS.set(DRIVE_ST, JSON.stringify(st)); emit(); return st }
export async function driveLoad() {
  if (!driveReady() || !sbUid()) return null
  try { return setSt(await sbFn('driveStatus', [])) } catch { return driveSt() }
}
export const driveLast = () => String((driveSt() || {} as Rec).last_at || '')
const daysSince = (iso: string) => iso ? (Date.now() - new Date(iso).getTime()) / 864e5 : Infinity
export const fmtWhen = (iso: string | null) => { if (!iso) return ''; const d = new Date(iso); return `${String(d.getFullYear()).slice(2)}. ${d.getMonth() + 1}. ${d.getDate()}. ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
export function driveNext(st: DriveSt) {
  if (!st.connected || !st.auto) return ''
  if (!st.last_at) return '곧 (1시간 안)'
  const t = new Date(st.last_at).getTime() + (st.freq === 'day' ? 20 * 3600e3 : 6.5 * 864e5)
  if (t <= Date.now()) return '곧 (1시간 안)'
  const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일쯤`
}
/** 서재 위 카드: 아직 연결 안 했으면 권하기 (30일에 한 번), 연결했는데 실패했으면 알리기 */
export function driveCardKind(): '' | 'invite' | 'error' {
  const st = driveSt()
  if (!driveReady() || !S.loaded || !st || !st.ready) return ''
  if (st.connected && st.last_err) return 'error'
  if (!st.connected && S.books.length >= 3 && daysSince(String(LS.get(DRIVE_SNOOZE) || '')) >= 30) return 'invite'
  return ''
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
/** '드라이브 연결' 버튼을 누른 순간 불러요 (구글 허용 창) → 서버가 열쇠를 보관하고 바로 첫 백업 */
export function driveConnect(): Promise<DriveSt | null> {
  return loadGis().then(() => new Promise<string>((ok, no) => {
    const email = ((sbSession() || { user: {} as Rec }).user as Rec).email || ''
    const cc = window.google!.accounts.oauth2.initCodeClient({
      client_id: CLIENT_ID, scope: 'https://www.googleapis.com/auth/drive.file', ux_mode: 'popup', login_hint: email,
      callback: (r: Rec) => r && r.code ? ok(r.code) : no(new Error(r && r.error === 'access_denied' ? '드라이브 허용을 하지 않았어요' : '드라이브에 연결하지 못했어요')),
      error_callback: (e: Rec) => no(new Error(e && e.type === 'popup_closed' ? '허용 창을 닫았어요' : e && e.type === 'popup_failed_to_open' ? '허용 창이 열리지 않았어요. 팝업 차단을 풀어 주세요' : '드라이브에 연결하지 못했어요')),
    })
    cc.requestCode()
  })).then(async code => setSt(await sbFn('driveConnect', [code])))
}
export async function driveSetOpt(opt: { auto?: boolean; freq?: 'day' | 'week' }) {
  const cur = driveSt(); if (cur) setSt(Object.assign({}, cur, opt))
  return setSt(await sbFn('driveSet', [opt]))
}
export async function driveNow() { await sbFn('driveBackupNow', []).catch(e => { driveLoad(); throw e }); return driveLoad() }
export async function driveDisconnect() { return setSt(await sbFn('driveDisconnect', [])) }

/* ----- 탈퇴 ----- */
export async function deleteAccount() { return sbFn('deleteAccount', ['탈퇴']) }

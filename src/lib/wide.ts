/* PC 모드 — 화면 폭이 1100px 이상이면 왼쪽 메뉴 · 책 목록 · 책 화면을 나란히 (v3.2)
 * 폰(좁은 화면)은 예전 모양 그대로예요. */
import { useSyncExternalStore } from 'react'

const MQ = '(min-width: 1100px)'
const mql = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(MQ) : null
export const isWide = () => !!(mql && mql.matches)
const sub = (f: () => void) => { if (!mql) return () => {}; mql.addEventListener('change', f); return () => mql.removeEventListener('change', f) }
export const useWide = () => useSyncExternalStore(sub, isWide, () => false)

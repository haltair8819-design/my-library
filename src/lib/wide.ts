/* PC 모드 — 화면 폭이 1100px 이상이면 위쪽 메뉴 · 표지 책장 · 필사 카드 + 오른쪽 쓰기 칸 (v3.2~)
 * 설정 → 디자인 → 화면 모양에서 자동 · PC · 모바일을 고를 수 있어요 (이 기기에만 저장, v3.3.1)
 * 폰(좁은 화면)은 예전 모양 그대로예요. */
import { useSyncExternalStore } from 'react'
import { LS } from './core'

const MQ = '(min-width: 1100px)'
const mql = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(MQ) : null
export const LAYOUTS: [string, string][] = [['auto', '자동'], ['pc', 'PC 모드'], ['mobile', '모바일 모드']]
export const curLayout = () => { const v = LS.get('layout'); return v === 'pc' || v === 'mobile' ? v : 'auto' }
export const isWide = () => { const l = curLayout(); return l === 'pc' ? true : l === 'mobile' ? false : !!(mql && mql.matches) }
const subs = new Set<() => void>()
export function setLayout(v: string) { if (v === 'auto') LS.del('layout'); else LS.set('layout', v); subs.forEach(f => f()) }
const sub = (f: () => void) => { subs.add(f); mql?.addEventListener('change', f); return () => { subs.delete(f); mql?.removeEventListener('change', f) } }
export const useWide = () => useSyncExternalStore(sub, isWide, () => false)

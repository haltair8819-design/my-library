/* AI 기능을 쓸 수 있는 사람인지 (v3.4) — 서버 표 ai_allow에 내 줄이 있으면 켜져요.
 * 화면에서는 AI 버튼만 숨기고, 실제로 막는 건 서버(supabase/functions/api)가 해요. */
import { S, LS, emit } from './core'
import { sb, sbUid } from './supabase'

const AI_KEY = 'ai_on_v1'
S.aiOn = LS.get(AI_KEY) === '1'
export const aiOn = () => !!S.aiOn
export async function aiLoad() {
  const uid = sbUid(); if (!uid) return
  try {
    const { data, error } = await sb.from('ai_allow').select('user_id').eq('user_id', uid).maybeSingle()
    if (error) return
    const on = !!data
    if (on !== !!S.aiOn) { S.aiOn = on; LS.set(AI_KEY, on ? '1' : '0'); emit() }
  } catch { /* 저장본으로 */ }
}

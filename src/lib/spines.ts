/* 실제 책등 사진 (예스24 제공): 설정에서 켠 기기에서만. 주소는 하루만 이 기기에 두고, 사진은 저장하지 않아요 */
import { useEffect, useState } from 'react'
import { LS, emit, type Rec } from './core'
import { call } from './book'

export type Real = { src: string; link: string; r: number }   // r = 너비 ÷ 높이
export const realOn = () => LS.get('lib_real') === '1'
export const setReal = (v: boolean) => { LS.set('lib_real', v ? '1' : ''); emit() }
const isbnOf = (b: Rec) => String(b['ISBN'] ?? '').replace(/\D/g, '')
type Known = Record<string, [string, string] | null>
const KEY = 'spine_urls', DAY = 864e5
const shapes = new Map<string, { src: string; r: number }>()   // 받은 주소 → 쓸 사진과 너비 ÷ 높이 (0 = 책등이 아님)

function saved(): Known {
  try { const o = JSON.parse(LS.get(KEY) || '{}'); return Date.now() - o.at < DAY ? o.m : {} } catch { return {} }
}
async function ask(list: string[]): Promise<Known> {
  const m = saved(), need = list.filter(x => !(x in m))
  for (let i = 0; i < need.length; i += 100) Object.assign(m, (await call('spines', need.slice(i, i + 100))).out)
  if (need.length) LS.set(KEY, JSON.stringify({ at: Date.now(), m }))
  return m
}
// 책등 사진이 없는 책은 넓은 대체 그림이 와요. 세로로 길쭉한 것만 책등으로 봐요
const load = (src: string) => new Promise<number>(ok => {
  const im = new Image()
  im.onload = () => ok(im.naturalWidth / im.naturalHeight); im.onerror = () => ok(-1); im.src = src
})
async function shape(src: string) {
  if (shapes.has(src)) return
  for (const u of [src.replace(/\/L$/, '/XL'), src]) {   // 큰 사진이 글자가 또렷해요. 없으면 받은 주소 그대로
    const r = await load(u)
    if (r > 0) { shapes.set(src, { src: u, r: r < .35 ? r : 0 }); return }
  }
}
/** 책 ID → 실제 책등. 꺼져 있거나 아직 못 받았으면 빈 목록 (그동안은 색 책등) */
export function useReal(rows: Rec[]): Map<string, Real> {
  const on = realOn(), key = on ? [...new Set(rows.map(isbnOf).filter(x => /^97[89]\d{10}$/.test(x)))].sort().join() : ''
  const [m, setM] = useState<Known>({})
  useEffect(() => {
    if (!key) return
    let live = true
    ask(key.split(',')).then(async k => { await Promise.all(Object.values(k).map(v => v && shape(v[0]))); if (live) setM({ ...k }) }).catch(() => { /* 인터넷이 없으면 색 책등 */ })
    return () => { live = false }
  }, [key])
  const out = new Map<string, Real>()
  if (on) rows.forEach(b => { const v = m[isbnOf(b)], x = v && shapes.get(v[0]); if (v && x && x.r) out.set(b.ID, { src: x.src, link: v[1], r: x.r }) })
  return out
}

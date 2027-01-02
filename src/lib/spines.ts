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

type Box<T> = { at: number; m: Record<string, T> }
function box<T>(key: string, life = Infinity): Box<T> {
  try { const o = JSON.parse(LS.get(key) || '{}'); if (o.m && Date.now() - o.at < life) return o } catch { /* 새로 시작 */ }
  return { at: Date.now(), m: {} }
}
async function ask(list: string[]): Promise<Known> {
  const o = box<[string, string] | null>(KEY, DAY), need = list.filter(x => !(x in o.m))
  for (let i = 0; i < need.length; i += 100) Object.assign(o.m, (await call('spines', need.slice(i, i + 100))).out)
  if (need.length) LS.set(KEY, JSON.stringify(o))
  return o.m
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

/* ===== 사진이 없는 책: 표지에서 뽑은 색 ===== */
export type Hue = { b: string; l: string; t: string; s: string; c: string }   // 바탕 · 포인트 · 제목 · 글쓴이 · 포인트 위 글자
type RGB = [number, number, number]
const hex = (c: RGB) => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
const lum = (c: RGB) => { const [r, g, b] = c.map(v => { v /= 255; return v <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b }
const ratio = (a: RGB, b: RGB) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) }
const sat = (c: RGB) => Math.max(...c) - Math.min(...c)
const far = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const mix = (a: RGB, b: RGB, k: number): RGB => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * k) as RGB
/** 표지 점들을 비슷한 색끼리 묶어 바탕색과 포인트색을 골라요 */
export function pickHue(px: Uint8ClampedArray): Hue | null {
  const bins = new Map<number, { n: number; c: RGB }>(); let all = 0
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 200) continue
    const k = (px[i] >> 5) << 6 | (px[i + 1] >> 5) << 3 | px[i + 2] >> 5, o = bins.get(k) || { n: 0, c: [0, 0, 0] as RGB }
    o.n++; o.c[0] += px[i]; o.c[1] += px[i + 1]; o.c[2] += px[i + 2]; bins.set(k, o); all++
  }
  const groups: { n: number; c: RGB }[] = []
  ;[...bins.values()].map(o => ({ n: o.n, c: o.c.map(v => v / o.n) as RGB })).sort((a, b) => b.n - a.n).forEach(o => {
    const g = groups.find(x => far(x.c, o.c) < 52); if (!g) groups.push(o); else { g.c = mix(g.c, o.c, o.n / (g.n + o.n)); g.n += o.n }
  })
  if (!groups.length) return null
  const best = (f: (g: { n: number; c: RGB }) => number) => groups.reduce((m, g) => f(g) > f(m) ? g : m)
  const base = best(g => g.n / all * (.55 + sat(g.c) / 170)).c   // 넓은 색, 그중에서도 빛깔이 있는 쪽
  const acc = best(g => far(g.c, base) < 90 ? -1 : Math.min(.12, g.n / all) * (.25 + sat(g.c) / 130)).c, W: RGB = [255, 255, 255], K: RGB = [28, 27, 32]
  const on = (bg: RGB) => ratio(W, bg) >= 3.4 ? W : K, ink = on(base), two = far(acc, base) >= 90 ? acc : mix(base, ink, .3)
  const title = ratio(two, base) >= 4.5 && sat(two) > 60 ? two : ink
  return { b: hex(base), l: hex(two), t: hex(title), s: hex(mix(ink, base, .18)), c: hex(on(two)) }
}
const HUES = 'cover_hues'
async function findHues(urls: string[]) {
  const o = box<Hue | null>(HUES), need = urls.filter(u => !(u in o.m))
  const read = async (key: string, src: string) => {
    const im = new Image(); im.crossOrigin = 'anonymous'; im.src = src; await im.decode()
    const c = document.createElement('canvas'); c.width = 60; c.height = 88
    const x = c.getContext('2d', { willReadFrequently: true }); if (!x) return
    x.drawImage(im, 0, 0, 60, 88); o.m[key] = pickHue(x.getImageData(0, 0, 60, 88).data)
  }
  for (let i = 0; i < need.length; i += 12) {   // 다른 곳의 표지는 화면에서 색을 읽을 수 없어서 서버가 그림을 전해 줘요
    const part = need.slice(i, i + 12), web = part.filter(u => /^https?:/.test(u))
    const got: Record<string, string> = web.length ? await call('covers', web) : {}
    await Promise.all(part.map(u => { const src = /^https?:/.test(u) ? got[u.replace(/^http:/, 'https:')] : u; return src ? read(u, src).catch(() => {}) : null }))
    LS.set(HUES, JSON.stringify(o))
  }
  return o.m
}

/** 책 ID → 실제 책등과 표지 색. 꺼져 있거나 아직 못 받았으면 빈 목록 (그동안은 분야 색 책등) */
export function useReal(rows: Rec[]) {
  const on = realOn(), key = on ? JSON.stringify(rows.map(b => [isbnOf(b), String(b['표지URL'] || '')])) : ''
  const [m, setM] = useState<Known>({}), [h, setH] = useState<Record<string, Hue | null>>({})
  useEffect(() => {
    if (!key) return
    let live = true
    const list: [string, string][] = JSON.parse(key), ids = [...new Set(list.map(x => x[0]).filter(x => /^97[89]\d{10}$/.test(x)))]
    ;(async () => {
      const k = await ask(ids).catch(() => box<[string, string] | null>(KEY, DAY).m)   // 인터넷이 없으면 아는 것까지만
      await Promise.all(Object.values(k).map(v => v && shape(v[0]))); if (!live) return
      setM({ ...k })
      const hues = await findHues([...new Set(list.filter(([i, u]) => u && !(k[i] && shapes.get(k[i][0])?.r)).map(x => x[1]))])
      if (live) setH({ ...hues })
    })().catch(() => { /* 못 받으면 분야 색 책등 */ })
    return () => { live = false }
  }, [key])
  const real = new Map<string, Real>(), hue = new Map<string, Hue>()
  if (on) rows.forEach(b => {
    const v = m[isbnOf(b)], x = v && shapes.get(v[0]), c = h[String(b['표지URL'] || '')]
    if (v && x && x.r) real.set(b.ID, { src: x.src, link: v[1], r: x.r }); else if (c) hue.set(b.ID, c)
  })
  return { real, hue }
}

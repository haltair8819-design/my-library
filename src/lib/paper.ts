/* 원고지 연결망 (v3.9): 원고지 테마에서는 예전 '독서 연결망'처럼 점과 선으로 —
 * 원고지 칸에 키워드를 한 자씩 적고, 그 위에 잉크 방울을 떨어뜨려요. 움직임 · 손가락은 sky.ts와 함께 써요 */
import { soft } from './draw'

export const isPaper = () => !['galaxy', 'classic'].includes(document.documentElement.dataset.theme || '')
const dark = () => document.documentElement.dataset.mode === 'dark'
// 예전 연결망의 주제 색 8가지를 잉크처럼 한 톤 가라앉힌 색
const INK = ['#2f6fc4', '#dc6434', '#23976c', '#d99a1c', '#c65b86', '#6a9440', '#6c5fb8', '#bd4a3e']
export const inkColor = (i: number | undefined) => (i != null && INK[i]) || '#98a0aa'
export const look = () => dark()
  ? { paper: '#1c2028', grid: '#38302f', cell: '#232832', edge: '#7d5148', ink: '#e7e9ed', sub: '#a3aab6', line: '#59637a', on: '#93b2e8', red: '#e58473', chip: '#2a3040', book: '#2b3650', bookT: '#dfe6f4' }
  : { paper: '#fffefb', grid: '#f0d9d3', cell: '#fffefb', edge: '#d79b8e', ink: '#1d2330', sub: '#5a6270', line: '#b3bccb', on: '#2d4f86', red: '#c8452f', chip: '#ffffff', book: '#e4eaf4', bookT: '#1d2b45' }
export type Look = ReturnType<typeof look>

/* ----- 원고지 칸에 맞춰 앉히기 ----- */
export type Cell = { s: number; h: number }   // 칸 너비, 줄 높이(칸 + 줄 사이)
type Spot = { kind: string; label: string; r: number; tx: number; ty: number }
export const cell = (small: boolean, many: boolean): Cell => { const s = small ? many ? 17 : 20 : many ? 20 : 24; return { s, h: s * 1.45 } }
export const letters = (t: string) => { const a = [...t]; return a.length > 7 ? [...a.slice(0, 6), '…'] : a }
/** 점 + 아래 칸까지 차지하는 자리 */
export function area(n: Spot, c: Cell) { return n.kind === 'k' ? { w: Math.max(2 * n.r, letters(n.label).length * c.s) / 2, up: n.r, down: n.r + 5 + c.s } : n.kind === 'b' ? { w: n.r * .75, up: n.r, down: n.r } : { w: Math.max(n.r, 26), up: n.r, down: n.r + 20 } }
export function sit(L: Spot[], c: Cell, x0: number, x1: number, y0: number, y1: number) {
  const done: number[][] = [], gap = 6
  L.forEach(n => {
    const q = area(n, c), len = letters(n.label).length * c.s, on = n.kind === 'k'
    let best: [number, number, number] | null = null
    for (let pass = 0; pass < 2 && !best; pass++) {   // 자리가 없으면 조금 넓게
      const m = pass * c.h * 3
      for (let i = Math.floor((y0 - m) / c.h); i <= (y1 + m) / c.h; i++) for (let j = Math.floor((x0 - m) / c.s); j <= (x1 + m) / c.s; j++) {
        const x = on ? j * c.s + len / 2 : j * c.s, y = on ? i * c.h - 5 - n.r : i * c.h, b = [x - q.w, y - q.up, x + q.w, y + q.down]
        if (b[0] < x0 - m || b[2] > x1 + m || b[1] < y0 - m || b[3] > y1 + m) continue
        const d = (x - n.tx) ** 2 + (y - n.ty) ** 2; if (best && d >= best[0]) continue
        if (!done.some(o => b[0] < o[2] + gap && b[2] > o[0] - gap && b[1] < o[3] + gap && b[3] > o[1] - gap)) best = [d, x, y]
      }
    }
    if (best) { n.tx = best[1]; n.ty = best[2] }
    done.push([n.tx - q.w, n.ty - q.up, n.tx + q.w, n.ty + q.down])
  })
}

/* ----- 그리기 ----- */
type X2 = CanvasRenderingContext2D
/** 배경: 줄마다 네모 칸. X · Y는 그림 좌표 → 화면 좌표 */
export function grid(g: X2, P: Look, c: Cell, W: number, H: number, X: (x: number) => number, Y: (y: number) => number, z: number) {
  const s = c.s * z, h = c.h * z, ox = ((X(0) % s) + s) % s - s, oy = ((Y(0) % h) + h) % h - h
  g.globalAlpha = 1; g.fillStyle = P.paper; g.fillRect(0, 0, W, H); g.strokeStyle = P.grid; g.lineWidth = 1; g.beginPath()
  for (let y = oy; y < H; y += h) { g.moveTo(0, Math.round(y) + .5); g.lineTo(W, Math.round(y) + .5); g.moveTo(0, Math.round(y + s) + .5); g.lineTo(W, Math.round(y + s) + .5); for (let x = ox; x < W; x += s) { g.moveTo(Math.round(x) + .5, y); g.lineTo(Math.round(x) + .5, y + s) } }
  g.stroke()
}
const wob = (t: string) => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h }
/** 펜으로 그은 듯 살짝 휜 선 */
export function pen(g: X2, a: [number, number], b: [number, number], key: string) {
  const k = ((wob(key) % 100) / 100 - .5) * .09, dx = b[0] - a[0], dy = b[1] - a[1]
  g.beginPath(); g.moveTo(...a); g.quadraticCurveTo((a[0] + b[0]) / 2 - dy * k, (a[1] + b[1]) / 2 + dx * k, ...b); g.stroke()
}
const SPREAD = new Map<string, HTMLCanvasElement>()
/** 잉크 방울: 종이에 살짝 번진 둘레 + 가장자리가 짙은 점 */
export function drop(g: X2, col: string, x: number, y: number, r: number) {
  let m = SPREAD.get(col); if (!m) SPREAD.set(col, m = soft(col))
  const a = g.globalAlpha; g.globalAlpha = a * .3; g.drawImage(m, x - r * 2, y - r * 2, r * 4, r * 4); g.globalAlpha = a
  g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill()
  if (r > 4) { const q = g.createRadialGradient(x - r * .3, y - r * .35, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.3)'); q.addColorStop(.62, 'rgba(255,255,255,.08)'); q.addColorStop(.85, 'rgba(10,15,30,0)'); q.addColorStop(1, 'rgba(10,15,30,.2)'); g.fillStyle = q; g.fill() }
}
/** 칸마다 한 자씩 */
export function written(g: X2, P: Look, label: string, x: number, top: number, s: number, bold: boolean, serif: string) {
  const L = letters(label), w = L.length * s, x0 = x - w / 2
  g.fillStyle = P.cell; g.fillRect(x0, top, w, s); g.strokeStyle = P.edge; g.lineWidth = 1; g.strokeRect(x0, top, w, s)
  g.beginPath(); for (let i = 1; i < L.length; i++) { g.moveTo(x0 + i * s, top); g.lineTo(x0 + i * s, top + s) } g.stroke()
  g.font = `${bold ? 700 : 400} ${s * .74}px ${serif}`; g.fillStyle = P.ink; L.forEach((c, i) => g.fillText(c, x0 + (i + .5) * s, top + s * .54))
}
/** 빨간 색연필로 두른 동그라미 */
export function circled(g: X2, P: Look, x: number, y: number, rx: number, ry: number) {
  g.strokeStyle = P.red; g.lineWidth = 1.9; g.beginPath()
  for (let i = 0; i <= 60; i++) { const t = -2.2 + i / 60 * 6.9, k = 1 + .035 * Math.sin(t * 1.7) + i / 60 * .05; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(t) * rx * k, y + Math.sin(t) * ry * k) }
  g.stroke()
}

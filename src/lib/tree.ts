/* 생각나무 (v3.8): 숲 테마에서는 밤하늘 대신 나무 한 그루 — 주제 = 가지, 키워드 = 잎
 * 자리 잡기 · 가지 뻗기 · 잎 그리기만 여기에. 움직임 · 손가락은 sky.ts와 함께 써요 */
import { seeded, soft } from './draw'
import { isPaper } from './paper'

export const isTree = () => document.documentElement.dataset.theme === 'classic'
const dark = () => document.documentElement.dataset.mode === 'dark'
/** 메뉴 · 화면 제목 · 그림 속 문구 (테마에 따라 연결망 / 생각나무 / 밤하늘) */
export const placeName = () => isTree() ? { tab: '생각나무', title: '나의 생각나무', cap: '읽을수록 자라는 나무', fill: '나무가 자라요' } : isPaper() ? { tab: '연결망', title: '독서 연결망', cap: '읽을수록 이어지는 생각', fill: '원고지가 채워져요' } : { tab: '밤하늘', title: '나의 밤하늘', cap: '읽을수록 밝아지는 밤', fill: '밤하늘이 채워져요' }
// 잎 색 8가지 (주제 크기 순서대로), 그 밖은 회녹색
const LEAF = ['#5c8c4a', '#c8793c', '#3c8577', '#b8922c', '#b8607a', '#7c923c', '#7b6ca3', '#b25142']
export const leafColor = (i: number | undefined) => (i != null && LEAF[i]) || '#87907a'
export const look = () => dark()
  ? { wood: '#7a604c', twig: '#8d7757', lit: '#9a7e66', label: '#eaf0e4', halo: '#14221b', grass: ['#223b2b', '#16271d'], chip: '#1d3226', chipT: '#f0e2b6', line: '#9db58f' }
  : { wood: '#7a5b42', twig: '#8d7450', lit: '#a5836150', label: '#23352a', halo: '#f6f7ea', grass: ['#a8c598', '#8bad80'], chip: '#fbfbf1', chipT: '#4a5d2f', line: '#7d8f63' }

type P2 = [number, number]
export type Spot = { ref: string; r: number; tx: number; ty: number; x: number; y: number; a: number; col: string }
export type Limb<N> = { p: P2; c: P2; q: P2; w0: number; w1: number; n?: N; k?: N[] }   // p→q 굽은 가지 (n이 있으면 끝은 그 잎을 따라가요)
export type Puff = { x: number; y: number; r: number; col: string; s: number; k: number }
const mid = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const unit = (a: P2, b: P2): P2 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }
const turn = (p: P2, n: Spot) => Math.atan2(n.tx - p[0], p[1] - n.ty)   // 위쪽이 0, 오른쪽이 +

/** 둥근 나무갓 안에 잎 놓기: 주제마다 이웃한 자리를 한 덩어리로, 많이 나온 키워드는 덩어리 가운데로 */
export function crown<N extends Spot>(L: N[], groupOf: (n: N) => number, w: number, h: number) {
  const r = seeded(41), rx = w / 2, ry = h * .405, cy = -h * .095, M = L.length, m = new Map<number, N[]>()
  L.forEach(n => { const k = groupOf(n); m.set(k, [...(m.get(k) || []), n]) })
  const P = L.map((_, i) => { const d = Math.sqrt((i + .55) / M) * .94, a = i * 2.39996 + (r() - .5) * .35; return [Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry] as P2 })
  const T: P2 = [0, h * .36], ang = (p: P2) => Math.atan2(p[0], T[1] - p[1]); P.sort((a, b) => ang(a) - ang(b))
  // 큰 주제를 가운데(위쪽)에, 작은 주제를 양옆에
  const gs = [...m.values()].sort((a, b) => b.length - a.length), ord: N[][] = []; gs.forEach((q, i) => i % 2 ? ord.push(q) : ord.unshift(q))
  let at = 0
  ord.forEach(q => {
    const S = P.slice(at, at += q.length), c: P2 = [S.reduce((n, p) => n + p[0], 0) / S.length, S.reduce((n, p) => n + p[1], 0) / S.length]
    S.sort((a, b) => Math.hypot(a[0] - c[0], a[1] - c[1]) - Math.hypot(b[0] - c[0], b[1] - c[1])); q.forEach((n, i) => { [n.tx, n.ty] = S[i] })
  })
  const un = Math.sqrt(Math.PI * rx * ry / Math.max(1, M))
  for (let t = 0; t < (M > 120 ? 70 : 220); t++) {
    for (let i = 0; i < M; i++) for (let j = i + 1; j < M; j++) {
      const a = L[i], b = L[j], dx = b.tx - a.tx || .1, dy = b.ty - a.ty || .1, gap = M > 60 ? Math.min(un * .86, 8 + (a.r + b.r) * 2.2) : a.r + b.r + 13; if (Math.abs(dx) > gap || Math.abs(dy) > gap) continue
      const d = Math.hypot(dx, dy); if (d < gap) { const f = (gap - d) * .45 / d; a.tx -= dx * f; a.ty -= dy * f; b.tx += dx * f; b.ty += dy * f }
    }
    for (const n of L) { const X = rx - n.r, Y = ry - n.r, u = n.tx / X, v = (n.ty - cy) / Y, d = Math.hypot(u, v); if (d > 1) { n.tx = u / d * X; n.ty = cy + v / d * Y } }
  }
}

/** 줄기에서 갈라져 나가는 가지: 잎이 많이 달린 쪽이 굵어요 */
export function grow<N extends Spot>(sets: N[][], w: number, h: number): { limbs: Limb<N>[]; joints: [P2, N[]][] } {
  const limbs: Limb<N>[] = [], joints: [P2, N[]][] = [], total = Math.max(1, sets.reduce((n, s) => n + s.length, 0)), W0 = Math.max(13, Math.min(w, h) * .062)
  const wide = (n: number) => Math.max(1.5, W0 * Math.pow(n / total, .56)), cen = (S: N[]): P2 => [S.reduce((n, v) => n + v.tx, 0) / S.length, S.reduce((n, v) => n + v.ty, 0) / S.length]
  const arm = (p: P2, d: P2, q: P2, w0: number, w1: number, x: Partial<Limb<N>>) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) * .5, c: P2 = [p[0] + d[0] * l, p[1] + d[1] * l]; limbs.push({ p, c, q, w0, w1, ...x }); return unit(c, q) }
  const tip = (p: P2, d: P2, n: N, w0: number) => arm(p, d, [n.tx, n.ty], Math.min(w0, wide(1) * 1.5), Math.max(1.1, wide(1) * .5), { n })
  const fork = (p: P2, d: P2, G: N[][], w0: number, deep: number) => {   // G: 주제들, 하나만 남으면 그 안의 잎들로
    if (G.length === 1) {
      const S = G[0]; if (S.length <= 2 || deep > 9) { S.forEach(n => tip(p, d, n, w0)); return }
      const O = S.slice().sort((a, b) => turn(p, a) - turn(p, b)), c = O.length > 8 ? 3 : 2, z = Math.ceil(O.length / c)
      for (let i = 0; i < O.length; i += z) step(p, d, [O.slice(i, i + z)], w0, deep)
    } else { const z = Math.ceil(G.length / 2); step(p, d, G.slice(0, z), w0, deep); step(p, d, G.slice(z), w0, deep) }
  }
  const step = (p: P2, d: P2, G: N[][], w0: number, deep: number) => {
    const S = G.flat(); if (S.length === 1) { tip(p, d, S[0], w0); return }
    const q = mid(p, cen(S), G.length > 1 ? .36 : .52), w1 = wide(S.length) * .8, e = arm(p, d, q, deep ? Math.min(w0, wide(S.length) * 1.12) : w0 * .88, w1, { k: S }); joints.push([q, S]); fork(q, e, G, w1, deep + 1)
  }
  const base: P2 = [0, h / 2 + 4], top: P2 = [0, h * .31], O = sets.filter(s => s.length).sort((a, b) => turn(top, { ...a[0], tx: cen(a)[0], ty: cen(a)[1] }) - turn(top, { ...b[0], tx: cen(b)[0], ty: cen(b)[1] }))
  limbs.push({ p: base, c: [0, h * .42], q: [0, top[1] - 2], w0: W0 * 1.35, w1: W0 * .96 }); if (O.length) fork([0, top[1] + W0 * .8], [0, -1], O, W0, 0)
  return { limbs, joints }
}

/* ----- 그리기 ----- */
/** 끝으로 갈수록 가늘어지는 굽은 가지 */
export function limb(g: CanvasRenderingContext2D, p: P2, c: P2, q: P2, w0: number, w1: number, foot = false) {
  const n = w0 > 5 ? 14 : 8, A: P2[] = [], B: P2[] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t, x = u * u * p[0] + 2 * u * t * c[0] + t * t * q[0], y = u * u * p[1] + 2 * u * t * c[1] + t * t * q[1], dx = u * (c[0] - p[0]) + t * (q[0] - c[0]), dy = u * (c[1] - p[1]) + t * (q[1] - c[1]), l = Math.hypot(dx, dy) || 1
    const w = (w0 + (w1 - w0) * t) / 2 * (foot ? 1 + Math.pow(1 - t, 5) * 1.25 : 1); A.push([x - dy / l * w, y + dx / l * w]); B.unshift([x + dy / l * w, y - dx / l * w])
  }
  g.beginPath(); [...A, ...B].forEach((s, i) => i ? g.lineTo(...s) : g.moveTo(...s)); g.closePath(); g.fill()
}
const rgb = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))
const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})` }
function leafPath(g: CanvasRenderingContext2D, r: number) { g.beginPath(); g.moveTo(0, -r * 1.34); g.bezierCurveTo(r * .55, -r * 1.02, r * 1.06, -r * .62, r * 1.04, r * .06); g.bezierCurveTo(r * 1.02, r * .7, r * .5, r * 1.06, 0, r * 1.06); g.bezierCurveTo(-r * .5, r * 1.06, -r * 1.02, r * .7, -r * 1.04, r * .06); g.bezierCurveTo(-r * 1.06, -r * .62, -r * .55, -r * 1.02, 0, -r * 1.34); g.closePath() }
export const tilt = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return ((h % 100) / 100 - .5) * 1.1 }
/** 글자가 들어가는 큰 잎. 가장 많은 키워드는 잘 익은 금빛 열매 */
export function bigLeaf(g: CanvasRenderingContext2D, ref: string, col: string, main: boolean, x: number, y: number, r: number) {
  g.save(); g.translate(x, y); g.rotate(main ? 0 : tilt(ref))
  if (main) {
    const q = g.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r * 1.05); q.addColorStop(0, '#fff3cf'); q.addColorStop(1, '#eebf62')
    g.fillStyle = '#5c8c4a'; g.beginPath(); g.moveTo(0, -r * .9); g.quadraticCurveTo(r * .1, -r * 1.5, r * .72, -r * 1.42); g.quadraticCurveTo(r * .62, -r * .95, 0, -r * .9); g.fill()
    g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill()
  } else {
    const q = g.createLinearGradient(-r, -r, r * .8, r); q.addColorStop(0, mix(col, '#ffffff', .14)); q.addColorStop(1, mix(col, '#10251a', .16))
    g.fillStyle = q; leafPath(g, r); g.fill()
    g.strokeStyle = 'rgba(255,255,255,.17)'; g.lineWidth = Math.max(.8, r * .035); g.beginPath(); g.moveTo(0, r * 1.02); g.lineTo(0, -r * 1.2)
    for (const k of [.55, .05, -.45]) for (const s of [-1, 1]) { g.moveTo(0, r * k); g.quadraticCurveTo(s * r * .4, r * (k - .12), s * r * .72, r * (k - .42)) }
    g.stroke()
  }
  g.restore()
}
const PICS = new Map<string, HTMLCanvasElement>()
const pic = (key: string, size: number, draw: (x: CanvasRenderingContext2D) => void) => { let q = PICS.get(key); if (!q) { q = document.createElement('canvas'); q.width = q.height = size; draw(q.getContext('2d')!); PICS.set(key, q) } return q }
/** '전체'에서 키워드 하나 = 작은 잎 하나 */
export function smallLeaf(g: CanvasRenderingContext2D, ref: string, col: string, main: boolean, x: number, y: number, r: number) {
  if (main) { bigLeaf(g, ref, col, true, x, y, r * 1.25); return }
  const t = tilt(ref), v = Math.abs(Math.round(t * 50)) % 3, R = r * 1.5 + 3
  g.save(); g.translate(x, y); g.rotate(t * 2.6); g.drawImage(pic('s' + col + v, 72, q => { q.translate(36, 38); const c = q.createLinearGradient(-20, -24, 20, 24), b = [.22, .04, -.14][v]; c.addColorStop(0, mix(col, '#ffffff', Math.max(0, b + .16))); c.addColorStop(1, b < 0 ? mix(col, '#10251a', .2) : mix(col, '#ffffff', b * .5)); q.fillStyle = c; q.scale(.74, 1); leafPath(q, 25); q.fill(); q.strokeStyle = 'rgba(255,255,255,.35)'; q.lineWidth = 2; q.beginPath(); q.moveTo(0, 26); q.lineTo(0, -28); q.stroke() }), -R, -R, R * 2, R * 2); g.restore()
}
/** 가지 둘레의 무성한 잔잎 (배경) */
export function puff(g: CanvasRenderingContext2D, p: Puff, x: number, y: number, r: number) {
  const night = dark()
  g.drawImage(pic('p' + p.col + p.s + night, 220, q => {
    const rnd = seeded(77 + p.s * 13), base = mix(p.col, night ? '#1d3a2a' : '#a9c98f', night ? .55 : .5)
    const m = base.match(/\d+/g)!.map(Number), hex = '#' + m.map(v => v.toString(16).padStart(2, '0')).join('')
    for (let i = 0; i < 92; i++) {
      const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 88, s = 8 + rnd() * 7, k = rnd()
      q.save(); q.translate(110 + Math.cos(a) * d, 110 + Math.sin(a) * d); q.rotate(rnd() * 6.283); q.scale(.6, 1); q.globalAlpha = .5 + rnd() * .4; q.fillStyle = k < .5 ? mix(hex, '#ffffff', night ? k * .16 : k * .5) : mix(hex, night ? '#0c1a13' : '#4f7a48', (k - .5) * (night ? .7 : .5)); leafPath(q, s); q.fill(); q.restore()
    }
  }), x - r, y - r, r * 2, r * 2)
}
/** 뒤 배경: 안개 낀 숲. 그림이 늦게 오면 그때 다시 그려요 */
const IMG: Record<string, HTMLImageElement> = {}
export function forest(x: CanvasRenderingContext2D, W: number, H: number, again: () => void) {
  const n = dark(), src = n ? '/forest-night.webp' : '/forest-day.webp', im = IMG[src] || (IMG[src] = Object.assign(new Image(), { src }))
  x.fillStyle = n ? '#13211a' : '#eef1e2'; x.fillRect(0, 0, W, H)
  if (im.complete && im.naturalWidth) { const s = Math.max(W, H) / im.naturalWidth; x.drawImage(im, (W - im.naturalWidth * s) / 2, H - im.naturalHeight * s, im.naturalWidth * s, im.naturalHeight * s) } else im.addEventListener('load', again, { once: true })
  const q = x.createLinearGradient(0, 0, 0, H); q.addColorStop(0, n ? 'rgba(19,33,26,.2)' : 'rgba(246,247,234,.25)'); q.addColorStop(1, n ? 'rgba(19,33,26,.55)' : 'rgba(240,244,228,.66)'); x.fillStyle = q; x.fillRect(0, 0, W, H)
  x.globalAlpha = n ? .16 : .8; const R = Math.max(W, H) * .5; x.drawImage(soft(n ? '#b9d8b0' : '#fffbe2'), W * .5 - R, H * .36 - R, R * 2, R * 2); x.globalAlpha = 1
}

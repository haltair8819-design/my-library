/* 독서 연결망 그림 (v3.8): 밤하늘 위 키워드 원과 책 — 자리 잡기 · 그리기 · 끌기/확대
 * 무엇을 보여줄지는 graph.ts의 G, 글과 단추는 views/Graph.tsx */
import { book } from './core'
import { G, topicData, gSnips, around, pairCount, groups, clusterColor, type Topic } from './graph'

import { seeded, soft } from './draw'
import * as tree from './tree'
import * as paper from './paper'

// k 키워드 · b 책 · a 저자 · c 개인분류
export type Kind = 'k' | 'b' | 'a' | 'c'
type Node = { id: string; kind: Kind; ref: string; label: string; col: string; n: number; r: number; x: number; y: number; tx: number; ty: number; a: number; main: boolean; live: boolean; star: boolean }
type Spot = { r: number; tx: number; ty: number }
type Edge = { a: Node; b: Node; c: number }
type P2 = [number, number]
const still = matchMedia('(prefers-reduced-motion:reduce)').matches
const SERIF = "'Gowun Batang','Noto Serif KR',serif", SANS = 'Pretendard,sans-serif'
let cv: HTMLCanvasElement | null = null, g: CanvasRenderingContext2D, glass: () => HTMLElement | null = () => null
let W = 0, H = 0, raf = 0, drag = false, bg: HTMLCanvasElement | null = null, halo: HTMLCanvasElement | null = null
let N = new Map<string, Node>(), E: Edge[] = []
let wood = false, limbs: tree.Limb<Node>[] = [], puffs: tree.Puff[] = [], grown = 0, soil = { x: 0, y: 0 }   // 숲 테마: 나무 한 그루
let sheet = false, boxed = false, C: paper.Cell = { s: 20, h: 29 }   // 원고지 테마: 칸에 적기 (boxed = 이름이 칸 안에)
let home = 1   // 전체가 다 들어오는 배율 (키워드가 많으면 넓게 펼치고 멀리서 봐요)
let cam = { x: 0, y: 0, z: 1 }, to = { ...cam }
const focused = () => !!(G.cur || G.book)
const small = () => W < 560
const dpr = () => Math.min(2, devicePixelRatio || 1)

/* ----- 자리 잡기: 이어진 것끼리 당기고, 닿으면 밀어내서 겹치지 않게 ----- */
function settle<T extends Spot>(L: T[], ed: { a: T; b: T; c: number }[], w: number, h: number, pin?: T) {
  const r = seeded(11), mx = Math.max(1, ...ed.map(e => e.c)), times = L.length > 120 ? 180 : 420
  L.forEach((n, i) => { const a = i * 2.4, d = i ? Math.sqrt(i / L.length) * .5 : 0; n.tx = Math.cos(a) * d * w * .85 + r() * 4; n.ty = Math.sin(a) * d * h * .85 + r() * 4 })
  for (let t = 0; t < times; t++) {
    const k = 1 - t / times
    for (const { a, b, c } of ed) { const dx = b.tx - a.tx, dy = b.ty - a.ty, d = Math.hypot(dx, dy) || 1, f = (d - (a.r + b.r + 34)) * .018 * k * (.35 + c / mx); a.tx += dx / d * f; a.ty += dy / d * f; b.tx -= dx / d * f; b.ty -= dy / d * f }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], dx = b.tx - a.tx || .1, dy = b.ty - a.ty || .1, d = Math.hypot(dx, dy), gap = a.r + b.r + (L.length > 24 ? 9 : 17)
      let f = Math.min(3, 1500 / (d * d)) * k; if (d < gap) f += (gap - d) * .5
      a.tx -= dx / d * f; a.ty -= dy / d * f; b.tx += dx / d * f; b.ty += dy / d * f
    }
    for (const n of L) { n.tx = Math.max(-w / 2 + n.r, Math.min(w / 2 - n.r, n.tx * .998)); n.ty = Math.max(-h / 2 + n.r, Math.min(h / 2 - n.r, n.ty * .998)) }
    if (pin) { pin.tx *= .9; pin.ty *= .9 }
  }
  if (!L.length) return
  for (const [k, s] of [['tx', w], ['ty', h]] as const) {   // 남는 자리가 있으면 넓게 펼쳐요
    const a = Math.min(...L.map(n => n[k] - n.r)), b = Math.max(...L.map(n => n[k] + n.r)), q = Math.max(1, Math.min(1.9, s * .94 / (b - a)))
    L.forEach(n => { n[k] = (n[k] - (a + b) / 2) * q })
  }
}
/* 전체 키워드 = 별: 주제마다 한 무리로 모으고, 무리 안에서는 불규칙하게 흩어요. 많이 나온 키워드가 무리 가운데 */
function scatter(L: Node[], groupOf: (n: Node) => number, w: number, h: number) {
  const r = seeded(97), gs = () => Math.sqrt(-2 * Math.log(r() || .5)) * Math.cos(6.283 * r()), m = new Map<number, Node[]>()
  L.forEach(n => { const k = groupOf(n); m.set(k, [...(m.get(k) || []), n]) })
  const un = Math.sqrt(w * h / Math.max(1, L.length)), hubs = [...m].filter(([k]) => k !== 99).map(([, ns]) => ({ r: un * Math.sqrt(ns.length) * .42, tx: 0, ty: 0, ns }))
  settle(hubs, [], w, h)
  hubs.forEach(c => { const q = Math.min(1.5, w / h), sx = Math.sqrt(q), turn = r() * 6.28
    c.ns.forEach((n, i) => { const a = turn + i * 2.4 + gs() * .5, d = c.r * 1.25 * Math.pow((i + .6) / c.ns.length, .52) + Math.abs(gs()) * un * .35; n.tx = c.tx + Math.cos(a) * d * sx; n.ty = c.ty + Math.sin(a) * d / sx }) })
  m.get(99)?.forEach(n => { n.tx = (r() - .5) * w; n.ty = (r() - .5) * h })
  for (let t = 0; t < 60; t++) {   // 너무 붙은 별만 떼어 놓기
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j], dx = b.tx - a.tx || .1, dy = b.ty - a.ty || .1, gap = Math.min(un * (a.r + b.r > 7 ? 1.05 : .74), 9 + (a.r + b.r) * 2.4); if (Math.abs(dx) > gap || Math.abs(dy) > gap) continue
      const d = Math.hypot(dx, dy); if (d < gap) { const f = (gap - d) * .45 / d; a.tx -= dx * f; a.ty -= dy * f; b.tx += dx * f; b.ty += dy * f }
    }
    for (const n of L) { n.tx = Math.max(-w / 2 + n.r, Math.min(w / 2 - n.r, n.tx)); n.ty = Math.max(-h / 2 + n.r, Math.min(h / 2 - n.r, n.ty)) }
  }
}
const bookLabel = (id: string) => String((book(id) || {})['제목'] || '')
export function build() {
  if (!W) return
  const T: Topic = topicData(), old = N, ids = new Map<string, Node>(), L: Node[] = [], top = G.top as number, foc = focused()
  const gh = glass()?.offsetHeight || 70, head = 62, foot = gh + 22
  wood = tree.isTree(); limbs = []; puffs = []; grown = still ? 1 : 0
  sheet = paper.isPaper(); boxed = sheet && (foc || top !== 0); C = paper.cell(small(), !foc && top > 10)
  const A = { w: W - (small() ? 76 : 150), h: Math.max(160, H - head - foot), cx: small() ? -20 : -10, cy: (head - foot) / 2 }
  if (wood) { const side = small() && !foc ? G.mode === 'book' ? 84 : 54 : small() ? 26 : 120; A.w = Math.min(W - side, 940); A.cx = small() && !foc ? 13 - side / 2 : 0; A.h += small() ? 6 : 18 }
  // 가지 뻗기 + 둘레 잔잎
  const branch = (sets: Node[][], w: number, h: number, pr: number) => {
    const t = tree.grow(sets, w, h); limbs = t.limbs
    const put = (x: number, y: number, r: number, col: string, k: number) => puffs.push({ x, y, r, col, s: puffs.length % 3, k })
    t.joints.forEach(([[x, y], S], i) => { if (y < h * .2 && (S.length < 9 || i % 2)) put(x, y, pr * .95, S[0].col, T.clusterOf[S[0].ref] ?? 99) })
    const V = sets.flat(), e = Math.ceil(V.length / 90); V.forEach((v, i) => { if (i % e === 0) put(v.tx, v.ty, Math.max(pr, v.r * 1.75), v.col, T.clusterOf[v.ref] ?? 99) })
  }
  const byTopic = (R: Node[]) => { const m = new Map<number, Node[]>(); R.forEach(n => { const k = T.clusterOf[n.ref]; m.set(k, [...(m.get(k) || []), n]) }); return [...m.values()] }
  const mxc = Math.max(1, T.cnt[T.ranked[0]] || 0), sc = (small() ? .86 : 1) * (!foc && top !== 10 ? (top === 20 ? .84 : .68) : 1)
  const big = !foc && (top === 0 || (G.mode === 'book' && (G.opt.au || G.opt.cat))); home = 1
  const stars = !foc && top === 0 && G.mode === 'topic'
  const add = (kind: Kind, ref: string, n: number, main = false) => {
    const id = kind + ':' + ref, o = old.get(id)
    if (ids.has(id) && ids.get(id)!.live) return ids.get(id)!
    const r = sheet && !stars && kind === 'k' ? (boxed ? 5 + Math.sqrt(n / mxc) * (small() ? 9 : 12) : 4 + Math.sqrt(n / mxc) * 14) * (foc ? 1.25 : 1) : sheet && stars ? 1.8 + Math.sqrt(n / mxc) * (small() ? 7 : 10) : kind === 'a' || kind === 'c' ? 13 + Math.min(9, n * 1.5) : kind === 'b' ? (big ? 21 : small() ? 33 : 40) : stars ? (1.9 + Math.sqrt(n / mxc) * 7.5) * (small() ? .8 : 1) : !foc && top === 0 ? 6 + Math.sqrt(n / mxc) * 34 : Math.max(small() ? 17 : 18, (17 + Math.sqrt(n / mxc) * 23) * sc)
    const v: Node = { id, kind, ref, label: kind === 'b' ? bookLabel(ref) : ref, col: kind === 'k' ? clusterColor(T.clusterOf[ref]) : kind === 'a' ? '#f0a38c' : kind === 'c' ? '#8fd6c6' : '#e9e3d6', n, r, x: o ? o.x : NaN, y: o ? o.y : NaN, a: o ? o.a : 0, tx: 0, ty: 0, main, live: true, star: stars }
    ids.set(id, v); L.push(v); return v
  }
  E = []
  // 넓게 펼칠 때: 원들이 다 들어갈 만큼 자리를 늘리고 그만큼 멀리서 보기
  const spread = (pin?: Node) => {
    if (boxed) {   // 칸에 적은 이름까지 들어갈 만큼 벌려요
      const R = L.map(v => v.r), Q = L.map(v => paper.area(v, C)), f = Math.max(1, Math.sqrt(Q.reduce((n, q) => n + (2 * q.w + 14) * (q.up + q.down + 14), 0) * 2 / (A.w * A.h)))
      L.forEach((v, i) => { v.r = Math.max(Q[i].w, (Q[i].up + Q[i].down) / 2) * .85 }); settle(L, E, A.w * f, A.h * f, pin); L.forEach((v, i) => { v.r = R[i] }); home = 1 / f; A.w *= f; A.h *= f; A.cx *= f; A.cy *= f; return
    }
    const f = big ? Math.max(1, Math.sqrt(L.reduce((n, v) => n + (2 * v.r + 18) ** 2, 0) * 1.5 / (A.w * A.h))) : 1
    settle(L, E, A.w * f, A.h * f, pin); home = 1 / f; A.cx *= f; A.cy *= f
  }
  if (foc && wood) {
    const c = G.book ? add('b', G.book, 0, true) : add('k', G.cur, T.cnt[G.cur] || 0, true); c.r = Math.max(c.r, small() ? 36 : 46); c.tx = 0; c.ty = A.h * .27
    const R = around(), rx = Math.min(A.w / 2, 330), mxr = Math.max(1, ...R.map(x => x.c))
    R.map((x, j) => ({ ...x, a: [.28, -.28, .86, -.86, 1.4, -1.4][j] })).forEach(({ k, c: n, a }) => {
      const v = add('k', k, T.cnt[k] || 0); v.tx = Math.sin(a) * (rx - v.r - 4); v.ty = c.ty - Math.cos(a) * (A.h * .77 - v.r * 1.4) - (Math.abs(a) > 1 ? A.h * .1 : 0)
      const w = 3 + n / mxr * (small() ? 7 : 10), q: P2 = [v.tx, v.ty]; limbs.push({ p: [0, c.ty - c.r * .5], c: [v.tx * .22, c.ty + (v.ty - c.ty) * .52], q, w0: w * 1.5, w1: w * .55, n: v }); E.push({ a: c, b: v, c: n })
      for (let i = 0; i < 3; i++) puffs.push({ x: v.tx + [0, .9, -.9][i] * v.r, y: v.ty + [-.5, .5, .4][i] * v.r, r: v.r * 1.55, col: v.col, s: i, k: 99 })
    })
    limbs.push({ p: [0, A.h / 2 + 4], c: [3, A.h * .4], q: [0, c.ty], w0: small() ? 26 : 36, w1: small() ? 18 : 24 })
  } else if (foc) {
    const c = G.book ? add('b', G.book, 0, true) : add('k', G.cur, T.cnt[G.cur] || 0, true); if (!sheet || c.kind === 'b') c.r = Math.max(c.r, small() ? 36 : 46)
    around().forEach(({ k, c: n }, j) => {
      const v = add('k', k, T.cnt[k] || 0), a = [-.85, 2.3, -2.3, .85, 3.1416, 0][j], rx = Math.min(A.w / 2 - v.r, 270), ry = Math.min(A.h / 2 - v.r, 190)
      v.tx = Math.cos(a) * rx * (Math.abs(Math.sin(a)) > .1 ? .92 : 1); v.ty = Math.max(-ry, Math.min(ry, Math.sin(a) * ry * 1.25)); E.push({ a: c, b: v, c: n })
    })
  } else if (G.mode === 'topic') {
    const R = (top ? T.ranked.slice(0, top) : T.ranked).map((k, i) => add('k', k, T.cnt[k], i === 0))
    if (top) {
      const all: Edge[] = []; for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const c = pairCount(T, R[i].ref, R[j].ref); if (c) all.push({ a: R[i], b: R[j], c }) }
      E = all.filter(e => e.c >= (top > 10 ? 3 : 2)); if (E.length < R.length) E = all
      if (sheet) { const k = new Map<Node, number>(); E = E.sort((a, b) => b.c - a.c).filter(e => { const x = k.get(e.a) || 0, y = k.get(e.b) || 0; if (x >= 4 && y >= 4 || x >= 7 || y >= 7) return false; k.set(e.a, x + 1); k.set(e.b, y + 1); return true }) }   // 기록이 적을 때는 한 번 이어진 것도
      if (wood) {
        const f = Math.max(1, Math.sqrt(R.reduce((n, v) => n + (2 * v.r + 15) ** 2, 0) * 1.5 / (A.w * A.h * .64))), w = A.w * f, h = A.h * f
        tree.crown(R, n => T.clusterOf[n.ref], w, h); branch(byTopic(R), w, h, Math.sqrt(w * h / R.length) * .44); home = 1 / f; A.cx *= f; A.cy *= f; A.h = h
      } else spread(R[0])
    } else if (wood) {
      tree.crown(R, n => T.clusterOf[n.ref], A.w, A.h); branch(byTopic(R), A.w, A.h, Math.min(A.w, A.h) * .085)
    } else {   // 전체: 별마다 가장 가까운 키워드 하나하고만 이어서 별자리 선처럼
      const rank = new Map(R.map((n, i) => [n.ref, i])), seen = new Set<string>()
      R.forEach(a => {
        const o = Object.entries(T.nb[a.ref] || {}).filter(([o]) => T.clusterOf[o] === T.clusterOf[a.ref] && (rank.get(o) ?? 1e9) < rank.get(a.ref)! && pairCount(T, a.ref, o) > 0).sort((x, y) => y[1] - x[1])[0]
        if (o && !seen.has(a.ref + o[0])) { seen.add(a.ref + o[0]); E.push({ a, b: ids.get('k:' + o[0])!, c: pairCount(T, a.ref, o[0]) }) }
      })
      A.w = W - (small() ? 34 : 110); A.cx = small() ? 0 : -14; A.h -= 14
      scatter(R, n => T.clusterOf[n.ref], A.w, A.h)
    }
  } else {
    const per: Record<string, number> = {}; gSnips().forEach(s => { per[s['책ID']] = (per[s['책ID']] || 0) + 1 })
    const bs = Object.keys(per).filter(id => T.bookKw[id] && bookLabel(id)).sort((a, b) => per[b] - per[a]).slice(0, top === 0 ? 999 : top > 10 ? 8 : 5), ks = new Set<string>()
    bs.forEach(b => Object.entries(T.bookKw[b]).sort((x, y) => y[1] - x[1]).slice(0, top === 0 ? 999 : top > 20 ? 5 : 3).forEach(([k]) => ks.add(k)))
    const B = bs.map(b => add('b', b, per[b])), K = [...ks].map(k => { const v = add('k', k, T.cnt[k]); v.r = Math.min(v.r, small() ? 22 : 28); return v })
    B.forEach(b => K.forEach(k => { const c = T.bookKw[b.ref][k.ref] || 0; if (c > 1 || (c && (top === 0 || K.length < 8))) E.push({ a: b, b: k, c }) }))
    for (const kind of ['a', 'c'] as const) if (kind === 'a' ? G.opt.au : G.opt.cat) groups(kind).forEach(([id, bks]) => {
      const v = add(kind, id.slice(2), bks.length); bks.forEach(b => E.push({ a: v, b: add('b', b.ID, per[b.ID] || 0), c: 1 }))
    })
    if (wood) { const h = A.h, cy = A.cy; A.h = h * .76; spread(); const f = 1 / home, up = -h * f * .12; L.forEach(v => { v.ty += up }); A.h = h * f; A.cy = cy * f; branch(B.map(b => [b]), A.w * f, A.h, 46) } else spread()
  }
  if (wood) {
    soil = { x: A.cx, y: A.cy + A.h / 2 }
    const mv = (p: P2): P2 => [p[0] + A.cx, p[1] + A.cy]; limbs.forEach(b => { b.p = mv(b.p); b.c = mv(b.c); b.q = mv(b.q) }); puffs.forEach(p => { p.x += A.cx; p.y += A.cy })
  }
  for (const v of L) { v.tx += A.cx; v.ty += A.cy; if (isNaN(v.x)) { v.x = v.tx * .8; v.y = v.ty * .8 } }
  if (boxed) { paper.sit(L, C, A.cx - A.w / 2, A.cx + A.w / 2, A.cy - A.h / 2, A.cy + A.h / 2); for (const v of L) if (!old.has(v.kind + ':' + v.ref)) { v.x = A.cx + (v.tx - A.cx) * .85; v.y = A.cy + (v.ty - A.cy) * .85 } }
  for (const [id, o] of old) if (!ids.has(id) && o.a > .02) { o.live = false; ids.set(id, o) }
  N = ids; to = { x: 0, y: 0, z: home }; kick()
}

/* ----- 뒤에 깔리는 밤하늘은 크기가 바뀔 때만 그려요: 은하수 띠, 잔별, 능선 ----- */
function sky() {
  const r = seeded(53), gs = () => Math.sqrt(-2 * Math.log(r())) * Math.cos(6.283 * r()), d = dpr()
  bg = document.createElement('canvas'); bg.width = W * d; bg.height = H * d
  const x = bg.getContext('2d')!; x.scale(d, d)
  if (paper.isPaper()) return   // 원고지는 그릴 때마다 칸을 그려요
  if (tree.isTree()) { tree.forest(x, W, H, () => { if (cv && tree.isTree()) { sky(); kick() } }); return }
  const q = x.createLinearGradient(0, 0, W * .35, H); q.addColorStop(0, '#0a1629'); q.addColorStop(.55, '#122848'); q.addColorStop(1, '#0c1c33'); x.fillStyle = q; x.fillRect(0, 0, W, H)
  const A = [W * 1.05, -H * .04], Z = [-W * .05, H * .86], l = Math.hypot(Z[0] - A[0], Z[1] - A[1]), nx = -(Z[1] - A[1]) / l, ny = (Z[0] - A[0]) / l, T = Math.min(W, H) * .2
  const at = (t: number, o: number): P2 => { const k = o + Math.sin(t * 4.4 + .5) * T * .3; return [A[0] + (Z[0] - A[0]) * t + nx * k, A[1] + (Z[1] - A[1]) * t + ny * k] }
  const blue = soft('#9db4d4'), warm = soft('#ecd9b6'), ink = soft('#0d1d36'), puff = (m: HTMLCanvasElement, [X, Y]: P2, R: number, a: number) => { x.globalAlpha = a; x.drawImage(m, X - R, Y - R, R * 2, R * 2) }
  for (let i = 0; i < 170; i++) { const t = r() * 1.1 - .05, o = gs() * T * .55, R = T * (.5 + r()), p = at(t, o); puff(r() < .72 ? blue : warm, p, R, .035) }
  for (let i = 0; i < 60; i++) { const t = .5 + gs() * .2; puff(warm, at(t, gs() * T * .22), T * (.3 + r() * .5), .05) }
  for (let i = 0; i < 70; i++) { const t = .1 + r() * .8; puff(ink, at(t, Math.sin(t * 15) * T * .15 + gs() * T * .07), T * (.1 + r() * .16), .16) }
  for (let i = 0; i < W * H / 190; i++) { const b = r() < .7, [X, Y] = b ? at(r(), gs() * T * .7) : [r() * W, r() * H], s = .5 + r() * .7; x.globalAlpha = (.12 + Math.pow(r(), 3) * .7) * (b ? .9 : .8); x.fillStyle = r() < .25 ? '#ffe9c8' : '#dfe8f4'; x.fillRect(X, Y, s, s) }
  for (let i = 0; i < W * H / 9000; i++) { x.globalAlpha = .35 + r() * .5; x.fillStyle = '#f3f1ea'; x.beginPath(); x.arc(r() * W, r() * H * .86, .6 + r() * .8, 0, 7); x.fill() }
  x.globalAlpha = 1
  ;([[.845, .05, '#10233c', 2.1], [.9, .045, '#0a1729', 4.6]] as [number, number, string, number][]).forEach(([b, a, c, p]) => {
    x.fillStyle = c; x.beginPath(); x.moveTo(0, H)
    for (let X = 0; X <= W + 4; X += 4) { const u = X / Math.max(W, 520); x.lineTo(X, H * (b - a * (.5 * Math.sin(u * 7 + p) + .32 * Math.sin(u * 15 + p * 2) + .13 * Math.sin(u * 34 + p) + .05 * Math.sin(u * 80)))) }
    x.lineTo(W, H); x.fill()
  })
}

/* ----- 그리기: 움직일 때만 이어서 그리고, 멈추면 쉬어요 ----- */
const at = (n: Node): P2 => [W / 2 + (n.x - cam.x) * cam.z, H / 2 + (n.y - cam.y) * cam.z]
// 색 묶음이나 저자를 골랐을 때 밝게 둘 것
function lit(n: Node, near: Set<Node> | null) { return G.hl != null ? n.kind === 'k' && topicData().clusterOf[n.ref] === G.hl : !near || near.has(n) }
function drawMark(n: Node, x: number, y: number, r: number) {   // 저자 = 마름모, 개인분류 = 세모
  g.fillStyle = n.col; g.beginPath(); g.moveTo(x, y - r)
  if (n.kind === 'a') { g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y) } else { g.lineTo(x + r * .95, y + r * .75); g.lineTo(x - r * .95, y + r * .75) }
  g.closePath(); g.fill(); g.lineWidth = 1.2; g.strokeStyle = '#ffffffa0'; g.stroke()
}
function drawBook(n: Node, x: number, y: number, r: number) {
  const w = r * 1.5, h = r * 2, B = sheet ? paper.look() : null; g.fillStyle = B ? B.book : n.main ? '#f7e8c9' : '#e9e3d6'; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, [2, 5, 5, 2]); g.fill(); if (B) { g.strokeStyle = B.on; g.lineWidth = n.main ? 1.8 : .9; g.stroke() } g.fillStyle = B ? B.on : '#0000001f'; g.fillRect(x - w / 2, y - h / 2, Math.min(4, w * .12), h); if (r < 26) return
  const f = Math.max(10.5, Math.min(13, r * .29)), ln = ['']; g.font = `700 ${f}px ${SERIF}`
  const fit = (q: string) => g.measureText(q).width <= w - 12
  for (const wd of (n.label.replace(/\s*[(:].*/, '') || n.label).split(' ')) {
    const l = ln.length - 1, j = (ln[l] + ' ' + wd).trim(); if (fit(j)) { ln[l] = j; continue }
    if (ln[l]) ln.push(''); for (const c of wd) { if (!fit(ln[ln.length - 1] + c)) ln.push(''); ln[ln.length - 1] += c }
  }
  const m = ln.slice(0, 4); if (ln.length > 4) m[3] = m[3].slice(0, -1) + '…'
  g.fillStyle = B ? B.bookT : '#26334a'; m.forEach((q, i) => g.fillText(q.trim(), x + 2, y + (i - (m.length - 1) / 2) * f * 1.3))
}
// 별 하나: 주제 색 빛무리 + 하얀 심지 + (큰 별은) 네 갈래 빛살. 같은 주제라도 별마다 색이 조금씩 달라요
const STARS = new Map<string, HTMLCanvasElement>()
function starPic(col: string, tint: number, spike: boolean) {
  const key = col + tint + spike, had = STARS.get(key); if (had) return had
  const q = document.createElement('canvas'), S2 = 96; q.width = q.height = S2 * 2
  const x = q.getContext('2d')!, raw = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16)), avg = (raw[0] + raw[1] + raw[2]) / 3
  const c = raw.map(v0 => { const v = Math.max(0, Math.min(255, avg + (v0 - avg) * 1.55)); return Math.round(tint < 0 ? v * (1 + tint) : v + (255 - v) * tint) }), rgba = (a: number) => `rgba(${c.join()},${a})`
  const glow = (r: number, st: [number, string][]) => { const g2 = x.createRadialGradient(S2, S2, 0, S2, S2, r); st.forEach(([p, v]) => g2.addColorStop(p, v)); x.fillStyle = g2; x.fillRect(0, 0, S2 * 2, S2 * 2) }
  x.globalCompositeOperation = 'lighter'
  glow(S2, [[0, rgba(.7)], [.16, rgba(.34)], [.4, rgba(.09)], [1, rgba(0)]])
  if (spike) for (const [w, h] of [[S2 * .96, 2.6], [2.6, S2 * .96]]) { x.save(); x.translate(S2, S2); x.scale(w, h); const g3 = x.createRadialGradient(0, 0, 0, 0, 0, 1); g3.addColorStop(0, 'rgba(255,255,255,.95)'); g3.addColorStop(.35, rgba(.55)); g3.addColorStop(1, rgba(0)); x.fillStyle = g3; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore() }
  glow(S2 * .22, [[0, '#ffffff'], [.3, 'rgba(255,255,255,.9)'], [.6, rgba(.95)], [1, rgba(0)]])
  STARS.set(key, q); return q
}
function drawStar(n: Node, x: number, y: number) {
  let h = 7; for (const c of n.ref) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const r = n.r * Math.sqrt(cam.z), R = r * 5.4; if (wood) { tree.smallLeaf(g, n.ref, n.col, n.main, x, y, r); return }
  if (sheet) { paper.drop(g, n.col, x, y, r); return }
  g.globalCompositeOperation = 'screen'
  g.drawImage(starPic(n.main ? '#ffe3a6' : n.col, [-.1, 0, .2][h % 3], n.r > 3.6), x - R, y - R, R * 2, R * 2); g.globalCompositeOperation = 'source-over'
}
function drawKw(n: Node, x: number, y: number, r: number) {
  if (sheet) {
    const P = paper.look(), s = C.s * cam.z; paper.drop(g, n.col, x, y, r); if (!boxed) return
    const top = y + r + 5 * cam.z, w = paper.letters(n.label).length * s; paper.written(g, P, n.label, x, top, s, n.main || n.n > 60, SERIF)
    if (n.main || (focused() && n.ref === G.other)) paper.circled(g, P, x, top + s / 2, w / 2 + s * .42, s * .82)
    return
  }
  if (r < 8 && !n.main && wood) { tree.smallLeaf(g, n.ref, n.col, false, x, y, r); return }
  if (r < 11 && !n.main && !wood) { g.fillStyle = n.col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); return }
  if (wood) tree.bigLeaf(g, n.ref, n.col, n.main, x, y, r)
  const q = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r * 1.05); q.addColorStop(0, n.main ? '#fff6e0' : '#3f5b80'); q.addColorStop(1, n.main ? '#f0dbb0' : '#263f61')
  if (!wood) { g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.lineWidth = n.main ? 1.1 : 1.8; g.strokeStyle = n.main ? '#fffaf0' : n.col; g.stroke() }
  if (r < 11) return
  let f = Math.min(20, Math.max(11.5, r * .5)), t = n.label; g.font = `700 ${f}px ${SERIF}`
  const w = g.measureText(t).width; if (w > r * 1.75) { f = Math.max(9.5, f * r * 1.75 / w); g.font = `700 ${f}px ${SERIF}`; while (t.length > 2 && g.measureText(t + '…').width > r * 1.95 && g.measureText(t).width > r * 1.95) t = t.slice(0, -1); if (t !== n.label) t += '…' }
  const sub = r > 20; g.fillStyle = n.main ? wood ? '#3d2f14' : '#22304a' : wood ? '#ffffff' : '#f6f2e9'; g.fillText(t, x, y - (sub ? f * .36 : 0))
  if (sub) { g.font = `500 ${Math.max(10.5, Math.min(13, r * .3))}px ${SANS}`; g.fillStyle = n.main ? wood ? '#6d5524' : '#4b5670' : wood ? '#ffffffdd' : '#c9d5e4'; g.fillText(String(n.n), x, y + f * .72) }
}
// 땅 → 잔잎 → 줄기와 가지 (잎과 글자는 이 위에)
function drawTree(P: ReturnType<typeof tree.look>, foc: boolean, near: Set<Node> | null) {
  const z = cam.z, X = (x: number) => W / 2 + (x - cam.x) * z, Y = (y: number) => H / 2 + (y - cam.y) * z, R = Math.max(W, 700) * 1.5, gy = Y(soil.y), q = g.createLinearGradient(0, gy, 0, gy + 130)
  q.addColorStop(0, P.grass[0]); q.addColorStop(1, P.grass[1]); g.fillStyle = q; g.beginPath(); g.arc(X(soil.x), gy + R - 4, R, 0, 7); g.fill()
  const pick = G.hl != null
  for (const p of puffs) { g.globalAlpha = grown * (pick ? p.k === G.hl ? .85 : .12 : near ? .2 : foc ? .8 : .72); tree.puff(g, p, X(p.x), Y(p.y), p.r * z * (.6 + .4 * grown)) }
  g.save(); g.translate(W / 2 - cam.x * z, H / 2 - cam.y * z); g.scale(z, z)
  limbs.forEach((b, i) => {
    const e: P2 = b.n ? [b.n.x, b.n.y] : b.q, dim = pick && (b.n ? T0(b.n) : !!b.k && b.k.every(T0)) || (foc && !!G.other && !!b.n && b.n.ref !== G.other)
    g.globalAlpha = grown * (dim ? .28 : 1) * (b.n ? b.n.a : 1); g.fillStyle = b.w0 < 3.5 ? P.twig : P.wood; tree.limb(g, b.p, b.c, e, b.w0, b.w1, foc ? i === limbs.length - 1 : i === 0)
    if (b.w0 > 9) { g.globalAlpha *= .5; g.fillStyle = P.lit; const o = b.w0 * .2; tree.limb(g, [b.p[0] - o, b.p[1]], [b.c[0] - o, b.c[1]], [e[0] - o * .6, e[1]], b.w0 * .22, b.w1 * .2) }
  })
  g.restore(); g.globalAlpha = 1
}
const T0 = (n: Node) => topicData().clusterOf[n.ref] !== G.hl
function frame() {
  raf = 0; if (!cv || !W || !bg) return
  const e = still ? 1 : .13; let mv = 0
  if (!drag) for (const k of ['x', 'y', 'z'] as const) { const v = (to[k] - cam[k]) * e; cam[k] += v; mv += Math.abs(v) * (k === 'z' ? 50 : 1) }
  for (const [id, n] of N) {
    if (n.live) { const dx = (n.tx - n.x) * e, dy = (n.ty - n.y) * e; n.x += dx; n.y += dy; mv += Math.abs(dx) + Math.abs(dy) }
    const da = ((n.live ? 1 : 0) - n.a) * (still ? 1 : .16); n.a += da; mv += Math.abs(da) * 9; if (!n.live && n.a < .02) N.delete(id)
  }
  const d = dpr(), z = cam.z, foc = focused(), mx = Math.max(1, ...E.map(x => x.c)), lab: [number, number, number, number][] = []
  const grp = G.grp && N.get(G.grp), near = grp ? new Set<Node>([grp, ...E.flatMap(x => x.a === grp ? [x.b] : x.b === grp ? [x.a] : [])]) : null, pickd = G.hl != null || !!near
  g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = 1; const Q = paper.look(); if (sheet) paper.grid(g, Q, C, W, H, x => W / 2 + (x - cam.x) * z, y => H / 2 + (y - cam.y) * z, z); else g.drawImage(bg, 0, 0, W, H); g.lineCap = 'round'
  const P = tree.look(); if (wood) { if (grown < 1) { grown = Math.min(1, grown + .05); mv += 1 } drawTree(P, foc, near) }
  for (const x of E) {
    if (wood) {   // 나무: 이어진 것은 가지로 이미 보여서, 가운데 하나를 볼 때는 숫자만 · 책과 주제에서는 가는 덩굴로
      const a = at(x.a), b = at(x.b)
      if (foc) { const t = .56, c = [a[0] + (b[0] - a[0]) * .22, a[1] + (b[1] - a[1]) * .52], u = 1 - t; lab.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1], x.c, (!G.other || x.b.ref === G.other ? 1 : .3) * x.b.a]); continue }
      if (G.mode === 'topic') continue
      const on = pickd && (near ? x.a === grp || x.b === grp : lit(x.a, near) || lit(x.b, near)); g.globalAlpha = Math.min(x.a.a, x.b.a) * (pickd ? on ? .9 : .08 : .55); g.strokeStyle = P.line; g.lineWidth = .9 + x.c / mx * 2.2
      g.beginPath(); g.moveTo(...a); g.quadraticCurveTo((a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 12 * z, ...b); g.stroke(); continue
    }
    const a = at(x.a), b = at(x.b), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ra = x.a.r * z / l, rb = x.b.r * z / l; if (ra + rb >= 1) continue
    const on = foc && (!G.other || x.b.ref === G.other), h = x.c / mx; g.globalAlpha = Math.min(x.a.a, x.b.a) * (foc ? on ? .75 : .18 : pickd ? (near ? x.a === grp || x.b === grp : lit(x.a, near) && lit(x.b, near)) ? .7 : .05 : x.a.star ? .2 + h * .25 : .13 + h * .5)
    if (sheet) g.globalAlpha = Math.min(x.a.a, x.b.a) * (foc ? on ? .8 : .22 : pickd ? g.globalAlpha > .5 ? .85 : .1 : x.a.star ? .45 : .75)
    g.strokeStyle = sheet ? foc || (pickd && g.globalAlpha > .5) ? Q.on : Q.line : foc || h > .5 ? '#efdcb4' : '#cfdcec'; g.lineWidth = x.a.star ? .8 : foc ? 1 + h * 2.6 : .8 + h * 1.8
    const A: P2 = [a[0] + (b[0] - a[0]) * ra, a[1] + (b[1] - a[1]) * ra], Z: P2 = [b[0] - (b[0] - a[0]) * rb, b[1] - (b[1] - a[1]) * rb]
    if (sheet) paper.pen(g, A, Z, x.a.ref + x.b.ref); else { g.beginPath(); g.moveTo(...A); g.lineTo(...Z); g.stroke() }
    if (foc) lab.push([(A[0] + Z[0]) / 2, (A[1] + Z[1]) / 2, x.c, on ? x.b.a : .3 * x.b.a])
  }
  g.textAlign = 'center'; g.textBaseline = 'middle'
  for (const [x, y, c, a] of lab) { g.globalAlpha = a; g.font = `600 12px ${SANS}`; const w = g.measureText(String(c)).width + 12; g.fillStyle = wood ? P.chip : sheet ? Q.chip : '#132845'; g.beginPath(); g.roundRect(x - w / 2, y - 9.5, w, 19, 9.5); g.fill(); if (sheet) { g.strokeStyle = Q.line; g.lineWidth = 1; g.stroke() } g.fillStyle = wood ? P.chipT : sheet ? Q.on : '#f7e4bd'; g.fillText(String(c), x, y + .5) }
  const names: [Node, number, number, number][] = []
  for (const n of [...N.values()].reverse()) {
    const [x, y] = at(n), r = n.r * z; if (x < -80 || y < -80 || x > W + 80 || y > H + 80) continue
    if (n.main && halo && !n.star && !wood && !sheet) { g.globalAlpha = .42 * n.a; const q = r * 2.5; g.drawImage(halo, x - q, y - q, q * 2, q * 2) }
    g.globalAlpha = n.a * (foc && G.other && !n.main && n.ref !== G.other ? .45 : pickd && !lit(n, near) ? .16 : 1)
    if (n.star) drawStar(n, x, y); else if (n.kind === 'b') drawBook(n, x, y, r); else if (n.kind === 'k') drawKw(n, x, y, r); else drawMark(n, x, y, r)
    if (n.star) { if (!pickd || lit(n, near)) names.push([n, x, y, n.r * Math.sqrt(z) * 1.3 + 1]) }
    else if (boxed && n.kind === 'k') continue
    else if (r < (n.kind === 'b' ? 26 : n.kind === 'k' ? sheet ? 999 : 11 : 999) && (!pickd || lit(n, near))) names.push([n, x, y, r])
  }
  // 작은 점의 이름은 아래에: 저자 · 개인분류, 문장이 많은 키워드 순으로, 겹치면 건너뛰기 (확대하면 더 보여요)
  const boxes: number[][] = [], pri = (n: Node) => (n.kind === 'a' || n.kind === 'c' ? 1e5 : n.kind === 'b' ? (near ? 1e4 : 0) : 1e3) + n.n
  let room = pickd ? 40 : W * H / 9500 * (cam.z / home) ** 2
  names.sort((a, b) => pri(b[0]) - pri(a[0])).forEach(([n, x, y, r]) => {
    if (room < 1) return
    const star = n.star, t = n.label.length > 13 ? n.label.slice(0, 12) + '…' : n.label, f = n.kind === 'b' ? 10.5 : star ? Math.min(15, 10.5 + n.r * .45) : 12; g.font = star ? `${n.r > 3.6 || wood ? 700 : 400} ${f}px ${SERIF}` : `600 ${f}px ${SANS}`
    const w = g.measureText(t).width, Y = y + r + f * .5 + 4, box = [x - w / 2 - 3, Y - f * .6 - 1, x + w / 2 + 3, Y + f * .6 + 1]
    if (boxes.some(b => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return
    boxes.push(box); room--; g.globalAlpha = n.a; g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = wood ? P.halo : sheet ? Q.paper : '#0e1e38'; g.strokeText(t, x, Y); g.fillStyle = wood ? P.label : sheet ? n.kind === 'b' ? Q.sub : Q.ink : n.kind === 'b' ? '#d9d3c5' : n.kind === 'k' ? '#eef1f6' : n.col; g.fillText(t, x, Y)
  })
  g.globalAlpha = 1; if (mv > .05 || drag) raf = requestAnimationFrame(frame)
}
export function kick() { if (!raf && cv) raf = requestAnimationFrame(frame) }

/* ----- 손가락 · 마우스 ----- */
function zoomAt(f: number, X: number, Y: number) {
  const z = Math.max(.7 * home, Math.min(3.5, cam.z * f)), k = 1 / cam.z - 1 / z
  cam.x += (X - W / 2) * k; cam.y += (Y - H / 2) * k; cam.z = z; to = { ...cam }; kick()
}
export const zoomBy = (f: number) => zoomAt(f, W / 2, H / 2)
export function fit() { to = { x: 0, y: 0, z: home }; kick() }
function hit([X, Y]: P2) {
  let m: Node | null = null, b = 1e9
  for (const n of N.values()) if (n.live) { const [x, y] = at(n), in2 = boxed && n.kind === 'k' && Math.abs(x - X) < paper.letters(n.label).length * C.s * cam.z / 2 + 4 && Y > y && Y < y + (n.r + 5 + C.s) * cam.z + 5, d = in2 ? 0 : Math.hypot(x - X, y - Y); if ((in2 || d < (n.star ? n.r * 1.6 : n.r * cam.z) + (n.star ? 9 : 7)) && d < b) { b = d; m = n } }
  return m
}
/** 화면에 붙이기. onTap: 누른 것, 빈 곳이면 null. 원을 끌면 그 원만, 빈 곳을 끌면 전체가 움직여요 */
export function mount(c: HTMLCanvasElement, getGlass: () => HTMLElement | null, onTap: (t: { kind: Kind; ref: string; main: boolean } | null) => void) {
  cv = c; g = c.getContext('2d')!; glass = getGlass; W = H = 0; cam = { x: 0, y: 0, z: 1 }; to = { ...cam }; N = new Map(); E = []; halo = halo || soft('#f5deae')
  const box = c.parentElement!
  const size = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || (w === W && h === H)) return; W = w; H = h; c.width = W * dpr(); c.height = H * dpr(); sky(); build() }
  const ro = new ResizeObserver(size); ro.observe(box); size()
  document.fonts?.load(`700 16px 'Gowun Batang'`, '가').then(kick, () => {})
  const pts = new Map<number, P2>(); let moved = 0, pd = 0, held: Node | null = null
  const loc = (e: MouseEvent): P2 => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, loc(e)); held = pts.size === 1 ? hit(loc(e)) : null; moved = pts.size === 1 ? 0 : 99; pd = 0; drag = true }
  c.onpointermove = e => {
    const p = pts.get(e.pointerId), q = loc(e); if (!p) { c.style.cursor = hit(q) ? 'pointer' : ''; return }
    pts.set(e.pointerId, q)
    if (pts.size === 1) { moved += Math.hypot(q[0] - p[0], q[1] - p[1]); if (moved > 7 && held) { held.x = held.tx += (q[0] - p[0]) / cam.z; held.y = held.ty += (q[1] - p[1]) / cam.z; kick() } else if (moved > 7) { cam.x -= (q[0] - p[0]) / cam.z; cam.y -= (q[1] - p[1]) / cam.z; to = { ...cam }; kick() } }
    else { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) zoomAt(d / pd, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pd = d }
  }
  c.onpointerup = e => { const tap = pts.size === 1 && moved <= 7; pts.delete(e.pointerId); pd = 0; drag = pts.size > 0; if (tap) onTap(hit(loc(e))) }
  c.onpointercancel = e => { pts.delete(e.pointerId); pd = 0; drag = pts.size > 0 }
  const wheel = (e: WheelEvent) => { if (!e.ctrlKey && cam.z <= home * 1.001 && e.deltaY > 0) return; e.preventDefault(); zoomAt(Math.exp(-e.deltaY * .0014), ...loc(e)) }
  c.addEventListener('wheel', wheel, { passive: false })
  return () => { ro.disconnect(); c.removeEventListener('wheel', wheel); cancelAnimationFrame(raf); raf = 0; drag = false; if (cv === c) cv = null }
}
// 화면 확인용: 지금 원들의 자리
export const skyNodes = () => [...N.values()].filter(n => n.live).map(n => { const [x, y] = at(n); return { kind: n.kind, ref: n.ref, x, y, r: n.r * cam.z, tx: n.tx, ty: n.ty } })

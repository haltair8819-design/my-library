/* 밤하늘(sky.ts) · 생각나무(tree.ts)가 함께 쓰는 그리기 도우미 */
export const seeded = (sd: number) => () => (sd = sd * 16807 % 2147483647) / 2147483647
/** 가운데가 밝고 둘레로 사라지는 동그란 빛 */
export function soft(c: string) {
  const q = document.createElement('canvas'); q.width = q.height = 128
  const x = q.getContext('2d')!, r = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  ;([[0, 'ff'], [.25, 'b0'], [.55, '40'], [1, '00']] as [number, string][]).forEach(([p, a]) => r.addColorStop(p, c + a)); x.fillStyle = r; x.fillRect(0, 0, 128, 128); return q
}

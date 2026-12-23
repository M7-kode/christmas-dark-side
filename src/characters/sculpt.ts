import * as THREE from 'three'

/** Tiny signed-distance toolkit. Negative inside, positive outside; blends are what make it look like clay. */
export type Sdf = (x: number, y: number, z: number) => number
export const ball = (cx: number, cy: number, cz: number, r: number): Sdf => (x, y, z) => Math.hypot(x - cx, y - cy, z - cz) - r
export const egg = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): Sdf => (x, y, z) => {
  const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = Math.hypot(a, b, c)
  return k < 1e-4 ? -Math.min(rx, ry, rz) : k * (k - 1) / Math.hypot(a / rx, b / ry, c / rz)
}
export const bone = (a: number[], b: number[], ra: number, rb = ra): Sdf => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], L = bx * bx + by * by + bz * bz
  return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / L)); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h) }
}
export const blend = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25 }
export const carve = (a: number, b: number, k: number) => -blend(-a, b, k)
export const mirror = (f: Sdf): Sdf => (x, y, z) => f(Math.abs(x), y, z)

/** Naive surface nets: turns a distance field into a smooth, evenly spaced mesh. */
export function sculpt(f: Sdf, min: number[], max: number[], res: number, color?: (x: number, y: number, z: number, c: THREE.Color) => void) {
  const size = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]), h = size / res
  const nx = Math.ceil((max[0] - min[0]) / h) + 1, ny = Math.ceil((max[1] - min[1]) / h) + 1, nz = Math.ceil((max[2] - min[2]) / h) + 1
  const V = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number) => i + nx * (j + ny * k)
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[id(i, j, k)] = f(min[0] + i * h, min[1] + j * h, min[2] + k * h)
  const cell = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = [], idx: number[] = []
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, sx = 0, sy = 0, sz = 0
    const edge = (a: number, b: number, c: number, axis: number) => {
      const p = V[id(i + a, j + b, k + c)], q = V[id(i + a + +(axis === 0), j + b + +(axis === 1), k + c + +(axis === 2))]
      if (p < 0 === q < 0) return
      const t = p / (p - q); n++; sx += a + (axis === 0 ? t : 0); sy += b + (axis === 1 ? t : 0); sz += c + (axis === 2 ? t : 0)
    }
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { edge(0, a, b, 0); edge(a, 0, b, 1); edge(a, b, 0, 2) }
    if (n) { cell[id(i, j, k)] = pos.length / 3; pos.push(min[0] + (i + sx / n) * h, min[1] + (j + sy / n) * h, min[2] + (k + sz / n) * h) }
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d) }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = V[id(i, j, k)] < 0
    if (v !== V[id(i + 1, j, k)] < 0) quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)], !v)
    if (v !== V[id(i, j + 1, k)] < 0) quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)], !v)
    if (v !== V[id(i, j, k + 1)] < 0) quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)], !v)
  }
  const nor: number[] = [], col: number[] = [], uv: number[] = [], e = h * 0.7, c = new THREE.Color()
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2]
    const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1
    nor.push(gx / l, gy / l, gz / l); uv.push(Math.atan2(x, z), y)
    if (color) { c.set('#ffffff'); color(x, y, z, c); col.push(c.r, c.g, c.b) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx); return g
}

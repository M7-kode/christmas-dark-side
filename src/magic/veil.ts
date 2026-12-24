import * as THREE from 'three'
import { clamp } from '../core/shared'
import { MAW, radius, spine, tAtY } from '../tree/shape'

export const COLS = 64, ROWS = 72, WIDE = 26, HIGH = 30
const at = (i: number, j: number) => [((i + 0.5) / COLS - 0.5) * WIDE, (j + 0.5) / ROWS * HIGH] as const

/** The tree seen from the front, cell by cell: dark until a hand has passed over it. */
export class Veil {
  data = new Uint8Array(COLS * ROWS); texture = new THREE.DataTexture(this.data, COLS, ROWS, THREE.RedFormat)
  /** Cells that belong to the tree: only these count. */
  readonly inside: number[] = []
  constructor() {
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter; this.texture.unpackAlignment = 1; this.texture.needsUpdate = true
    for (let j = 0; j < ROWS; j++) { const [, y] = at(0, j); if (y < 1.6 || y > 24.5) continue; const t = tAtY(y), cx = spine.getPoint(t).x, r = radius(t) * 0.92; for (let i = 0; i < COLS; i++) { const [x] = at(i, j); if (Math.abs(x - cx) < r && !(Math.abs(x) < MAW.half && y < MAW.top)) this.inside.push(j * COLS + i) } }
  }
  /** Lights a soft disc. Returns how many cells of the tree woke up. */
  brush(x: number, y: number, r: number, power = 1) {
    let n = 0; const i0 = Math.floor((x - r) / WIDE * COLS + COLS / 2), i1 = Math.ceil((x + r) / WIDE * COLS + COLS / 2), j0 = Math.floor((y - r) / HIGH * ROWS), j1 = Math.ceil((y + r) / HIGH * ROWS)
    for (let j = Math.max(0, j0); j <= Math.min(ROWS - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(COLS - 1, i1); i++) {
      const [a, b] = at(i, j), d = Math.hypot(a - x, b - y) / r; if (d >= 1) continue; const v = Math.round(255 * clamp((1 - d) * 2.2) * power), k = j * COLS + i; if (v > this.data[k]) { if (this.data[k] < 128 && v >= 128) n++; this.data[k] = v } }
    this.texture.needsUpdate = true; return n
  }
  /** 0..1, share of the tree that is awake. */
  get progress() { let s = 0; for (const k of this.inside) if (this.data[k] >= 128) s++; return s / this.inside.length }
  fill(v: number) { this.data.fill(Math.round(255 * clamp(v))); this.texture.needsUpdate = true }
  /** The rest follows by itself, once enough of it is convinced. */
  spread(dt: number) { const s = Math.ceil(dt * 200); let left = 0; for (let k = 0; k < this.data.length; k++) if (this.data[k] < 255) { this.data[k] = Math.min(255, this.data[k] + s); left++ } this.texture.needsUpdate = true; return left === 0 }
}

/** Where a glance or a fingertip meets the tree, in the plane the veil is drawn on. */
export function touchTree(ray: THREE.Ray): { x: number; y: number } | null {
  const o = ray.origin, d = ray.direction; let best = Infinity, hit: { x: number; y: number } | null = null
  for (let s = 6; s < 60; s += 0.4) { const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s; if (y < 0 || y > 27.5) continue; const t = tAtY(Math.min(y, 26)), c = spine.getPoint(t), gap = Math.hypot(x - c.x, z - c.z) - radius(t); if (gap <= 0) return { x, y }; if (gap < best) { best = gap; hit = { x, y } } }
  return best < 1.6 ? hit : null
}

/** "Vive le vent", first eleven notes, in semitones from the first one. The next bauble always plays the next note. */
export const TUNE = [0, 0, 0, 0, 0, 0, 0, 3, -4, -2, 0]
/** Height of each storey the keyboard can light. */
export const STOREYS = [3.5, 9.5, 15.5, 22]

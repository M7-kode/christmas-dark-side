import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { damp, lerp, rng } from '../core/shared'
import { std } from '../world/materials'

export const mat = {
  fur: std({ side: THREE.DoubleSide, color: '#dfe5ef', roughness: 0.95 }, { rim: 0.8 }),
  eye: new THREE.MeshStandardMaterial({ color: '#f4f0e6', roughness: 0.12, envMapIntensity: 0.9 }),
  pupil: new THREE.MeshStandardMaterial({ color: '#07070a', roughness: 0.05, envMapIntensity: 1.6 }),
  glint: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.6, 1.6) }),
  mouth: new THREE.MeshStandardMaterial({ color: '#2a0a10', roughness: 0.6 }),
  tooth: new THREE.MeshStandardMaterial({ color: '#f1e8cf', roughness: 0.35 }),
  gold: std({ color: '#d9a441', metalness: 0.95, roughness: 0.28, envMapIntensity: 2 }, { rim: 0.4 }),
  leather: std({ color: '#241a18', roughness: 0.5, envMapIntensity: 1.2 }, { rim: 0.5 }),
}

const tuftGeo = (() => { const g = new THREE.ConeGeometry(0.46, 0.8, 4, 2, true); g.translate(0, 0.27, 0); const p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute
  // Normals follow the strand, not the cone's sides: light then rolls over the fur as one soft volume.
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + y * y * 0.45); n.setXYZ(i, n.getX(i) * 0.25, 1, n.getZ(i) * 0.25) } return g })()

/** Real tufts of fur scattered on a parametric patch. `at` returns a point and its outward normal. */
export function fur(baseCount: number, baseSize: number, at: (r1: number, r2: number, p: THREE.Vector3, n: THREE.Vector3) => void, material: THREE.Material = mat.fur, seed = 3) {
  const count = Math.round(baseCount * 2.5), size = baseSize * 0.74, R = rng(seed), m = new THREE.InstancedMesh(tuftGeo, material, count), M = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), n = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), tw = new THREE.Quaternion()
  for (let i = 0; i < count; i++) {
    at((i + R()) / count, R(), p, n); n.x += (R() - 0.5) * 1.3; n.y += (R() - 0.5) * 1.3 - 0.45; n.z += (R() - 0.5) * 1.3
    q.setFromUnitVectors(Y, n.normalize()).multiply(tw.setFromAxisAngle(Y, R() * 6.28)); const s = size * (0.7 + R() * 0.7)
    m.setMatrixAt(i, M.compose(p, q, new THREE.Vector3(s * 0.85, s, s * 0.85)))
  }
  m.frustumCulled = false; m.castShadow = false; return m
}
/** Fur-covered ring: hems, cuffs, hat brims. */
export function furRing(R: number, r: number, count: number, size: number, wobble = 0) {
  const g = new THREE.Group(), t = new THREE.TorusGeometry(R, r * 0.82, 8, 40); t.rotateX(Math.PI / 2)
  g.add(new THREE.Mesh(t, mat.fur), fur(count, size, (a, b, p, n) => { const u = a * 6.283 * 7, v = b * 6.283; n.set(Math.cos(v) * Math.cos(u), Math.sin(v), Math.cos(v) * Math.sin(u)); const w = R + Math.sin(u * 5) * wobble; p.set(Math.cos(u) * (w + Math.cos(v) * r), Math.sin(v) * r, Math.sin(u) * (w + Math.cos(v) * r)) }))
  return g
}

/** Grooved, tapered strand: hair clumps rather than spaghetti. */
export function lock(points: number[][], rad: (t: number) => number, seg = 12, sides = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2]))), g = new THREE.TubeGeometry(curve, seg, 1, sides, false), p = g.attributes.position as THREE.BufferAttribute, c = new THREE.Vector3(), v = new THREE.Vector3()
  const col = new Float32Array(p.count * 3)
  for (let i = 0; i <= seg; i++) { curve.getPointAt(i / seg, c); const r = rad(i / seg)
    for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j, groove = j % 2 ? 0.86 : 1; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r * groove).add(c); p.setXYZ(k, v.x, v.y, v.z); const s = (j % 2 ? 0.74 : 1) * lerp(0.72, 1, i / seg); col.set([s * 0.97, s * 0.98, s], k * 3) } }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g
}
export const merge = (l: THREE.BufferGeometry[]) => mergeGeometries(l.map(g => g.index ? g.toNonIndexed() : g))!

/** Cloth: a lathe whose radius is modulated by folds. */
export function cloth(profile: [number, number][], folds: number, depth: number, opts: { squashZ?: number; seg?: number; phase?: number } = {}) {
  const seg = opts.seg ?? 96, rows = profile.length * 5, curve = new THREE.CatmullRomCurve3(profile.map(([r, y]) => new THREE.Vector3(r, y, 0))), pos: number[] = [], uv: number[] = [], ix: number[] = []
  for (let i = 0; i <= rows; i++) { const t = i / rows, c = curve.getPoint(t); for (let j = 0; j <= seg; j++) { const a = j / seg * 6.2832, hem = Math.pow(1 - t, 1.6), f = 1 + depth * hem * (Math.sin(a * folds + (opts.phase ?? 0) + Math.sin(a * 2) * 0.8) * 0.7 + Math.sin(a * folds * 0.5 + 2) * 0.4)
    pos.push(Math.sin(a) * c.x * f, c.y, Math.cos(a) * c.x * f * (opts.squashZ ?? 1)); uv.push(a * 1.2, c.y * 1.2) } }
  for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; ix.push(a, a + 1, b, b, a + 1, b + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g
}

export class Eye {
  group = new THREE.Group(); private ball = new THREE.Group(); private up: THREE.Mesh; private low: THREE.Mesh
  constructor(public r: number, iris: string, lid: THREE.Material, pupil = 0.24) {
    const cap = (k: number, th: number, m: THREE.Material) => { const g = new THREE.SphereGeometry(r * k, 28, 8, 0, 6.2832, 0, th); g.rotateX(Math.PI / 2); return new THREE.Mesh(g, m) }
    const im = new THREE.MeshStandardMaterial({ color: iris, roughness: 0.1, emissive: iris, emissiveIntensity: 0.18 })
    this.ball.add(new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), mat.eye), cap(1.012, 0.56, mat.pupil), cap(1.02, 0.50, im), cap(1.03, pupil, mat.pupil))
    const g1 = new THREE.Mesh(new THREE.SphereGeometry(r * 0.13, 8, 6), mat.glint); g1.position.set(-r * 0.3, r * 0.36, r * 0.93); g1.scale.z = 0.3
    this.group.add(this.ball, g1)
    const half = new THREE.SphereGeometry(r * 1.1, 28, 12, 0, 6.2832, 0, Math.PI / 2)
    this.up = new THREE.Mesh(half, lid); this.low = new THREE.Mesh(half, lid); this.low.rotation.x = Math.PI; this.group.add(this.up, this.low)
  }
  /** 0 = wide open, 1 = shut. */
  lids(u: number, l: number, slant = 0) { this.up.rotation.set(lerp(-0.95, 0.32, u), 0, slant); this.low.rotation.set(Math.PI + lerp(0.95, -0.2, l), 0, 0) }
  gaze(x: number, y: number) { this.ball.rotation.set(-y, x, 0) }
}

export type Mood = 'tired' | 'warm' | 'flat' | 'shifty' | 'dark' | 'panic' | 'sleep' | 'fury' | 'wired'
interface Face { lid: number; low: number; brow: number; tilt: number; smile: number; jitter: number }
const MOODS: Record<Mood, Face> = {
  tired:  { lid: 0.62, low: 0.22, brow: -0.1, tilt: 0.28, smile: -0.3, jitter: 0 },
  warm:   { lid: 0.34, low: 0.40, brow: 0.35, tilt: 0.12, smile: 0.7, jitter: 0 },
  flat:   { lid: 0.52, low: 0.15, brow: 0.0, tilt: 0.0, smile: 0, jitter: 0 },
  shifty: { lid: 0.40, low: 0.35, brow: 0.55, tilt: 0.25, smile: 0.25, jitter: 0.1 },
  dark:   { lid: 0.44, low: 0.30, brow: -0.55, tilt: -0.42, smile: 0.1, jitter: 0 },
  panic:  { lid: 0.0, low: 0.0, brow: 1.0, tilt: 0.5, smile: -0.6, jitter: 1 },
  fury:   { lid: 0.12, low: 0.28, brow: -1.0, tilt: -0.62, smile: -0.9, jitter: 0.5 },
  wired:  { lid: 0.0, low: 0.0, brow: 0.9, tilt: 0.0, smile: 1.0, jitter: 0.8 },
  sleep:  { lid: 1, low: 0.6, brow: 0, tilt: 0.1, smile: 0.3, jitter: 0 },
}

/** Shared facial performance: moods are blended, blinks and saccades are automatic, the mouth follows the voice. */
export class Performer {
  group = new THREE.Group(); head = new THREE.Group(); eyes: Eye[] = []
  mood: Mood = 'flat'; mouth = 0; /** Where the gaze starts, when the head hangs from a neck instead of the group. */ protected origin: THREE.Vector3 | null = null; target: THREE.Vector3 | null = null; headFollow = 0.55
  protected f: Face = { ...MOODS.flat }; protected t = Math.random() * 10
  private blink = 0; private next = 2; private look = new THREE.Vector2(); private sac = new THREE.Vector2(); private sacT = 0; private open = 0
  private v = new THREE.Vector3()
  /** Subclasses move brows, jaw, moustache from here. */
  protected pose(_f: Face, _open: number, _dt: number) {}
  update(dt: number) {
    this.t += dt
    const m = MOODS[this.mood]; for (const k of Object.keys(m) as (keyof Face)[]) this.f[k] = damp(this.f[k], m[k], 7, dt)
    this.next -= dt; if (this.next < 0) { this.blink = 1; this.next = 1.6 + Math.random() * 3.6 * (this.mood === 'panic' ? 0.4 : 1) }
    this.blink = Math.max(0, this.blink - dt * 6.5); const b = Math.sin(Math.min(1, this.blink) * Math.PI)
    this.sacT -= dt; if (this.sacT < 0) { this.sacT = 0.5 + Math.random() * 1.6; const s = 0.07 + this.f.jitter * 0.25; this.sac.set((Math.random() - 0.5) * s, (Math.random() - 0.5) * s * 0.6); if (this.mood === 'shifty') this.sac.x += Math.random() < 0.6 ? 0.5 : 0 }
    let yaw = 0, pitch = 0
    if (this.target && this.mood !== 'sleep') {
      this.group.updateWorldMatrix(true, false); this.v.copy(this.target); this.group.worldToLocal(this.v).sub(this.origin ?? this.head.position)
      yaw = THREE.MathUtils.clamp(Math.atan2(this.v.x, this.v.z), -1.1, 1.1); pitch = THREE.MathUtils.clamp(Math.atan2(this.v.y, Math.hypot(this.v.x, this.v.z)), -0.6, 0.7)
    }
    const hf = this.headFollow, k = 3.2
    this.head.rotation.y = damp(this.head.rotation.y, yaw * hf + Math.sin(this.t * 0.7) * 0.03, k, dt)
    this.head.rotation.x = damp(this.head.rotation.x, -pitch * hf + Math.sin(this.t * 1.1) * 0.02 - this.open * 0.05, k, dt)
    this.head.rotation.z = damp(this.head.rotation.z, Math.sin(this.t * 0.43) * 0.05 + (this.mood === 'warm' ? 0.06 : 0) + Math.sin(this.t * 31) * 0.03 * this.f.jitter, 5, dt)
    this.look.set(damp(this.look.x, THREE.MathUtils.clamp(yaw - this.head.rotation.y, -0.55, 0.55) + this.sac.x, 22, dt), damp(this.look.y, THREE.MathUtils.clamp(pitch + this.head.rotation.x, -0.4, 0.4) + this.sac.y, 22, dt))
    this.eyes.forEach((e, i) => { e.gaze(this.look.x, this.look.y); e.lids(Math.max(b, this.f.lid - this.look.y * 0.25), Math.max(b * 0.6, this.f.low), (i ? -1 : 1) * this.f.tilt * 0.35) })
    this.open = damp(this.open, this.mouth, 26, dt)
    this.pose(this.f, this.open, dt)
  }
}

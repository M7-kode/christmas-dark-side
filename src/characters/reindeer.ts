import * as THREE from 'three'
import { damp } from '../core/shared'
import { std } from '../world/materials'
import { taperTube } from '../world/forest'
import { ball, blend, bone, carve, egg, mirror, sculpt } from './sculpt'
import { Eye, fur, mat, merge, Performer } from './kit'

export interface DeerLook { hide: string; pale: string; iris: string; antler: number; /** Eyelid slant, muzzle length. */ muzzle: number; size: number }
export const DEER: Record<'burnout' | 'syndic' | 'vertigo', DeerLook> = {
  burnout: { hide: '#7a6152', pale: '#cdbba6', iris: '#8a6a3c', antler: 0.95, muzzle: 1.12, size: 1.02 },
  syndic:  { hide: '#5b3825', pale: '#d9b88c', iris: '#c9862f', antler: 1.25, muzzle: 1.0, size: 1.1 },
  vertigo: { hide: '#a9774a', pale: '#f0dcb8', iris: '#5f9aa8', antler: 0.72, muzzle: 0.88, size: 0.92 },
}
export type Stance = 'stand' | 'lie' | 'sit' | 'bury'
/** Joint angles of each stance: body drop, body pitch, neck, how much the head stays level, front hip and knee, hind hip and knee. */
interface Joints { y: number; pitch: number; neck: number; level: number; fh: number; fk: number; hh: number; hk: number }
const STANCES: Record<Stance, Joints> = {
  stand: { y: 0,     pitch: 0,     neck: 0,    level: 1,    fh: 0,     fk: 0,    hh: 0,     hk: 0 },
  lie:   { y: -0.70, pitch: 0.02,  neck: 0.75, level: 0.75, fh: -1.45, fk: 2.75, hh: -1.25, hk: 2.55 },
  sit:   { y: -0.56, pitch: -0.86, neck: 0.25, level: 1,    fh: 0.45,  fk: -1.5, hh: -0.72, hk: 0.12 },
  bury:  { y: -0.10, pitch: 0.42,  neck: 1.95, level: 0,    fh: -1.15, fk: 1.55, hh: -0.42, hk: 0 },
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), RUMP = V(0, 1.06, -0.5), COLLAR = V(0, 1.42, 0.5)

/** Three hundred kilos of resentment on four thin legs. Faces +z. */
export class Reindeer extends Performer {
  stance: Stance = 'stand'; /** 0..1, legs in the air included. */ gallop = 0; readonly horns = new THREE.Group(); readonly skull = new THREE.Group()
  private j: Joints = { ...STANCES.stand }; private body = new THREE.Group(); private neck = new THREE.Group(); private ears: THREE.Group[] = []; private legs: { hip: THREE.Group; knee: THREE.Group; front: boolean; side: number }[] = []; private jaw = new THREE.Group(); private cavity: THREE.Mesh; private brows: THREE.Mesh[] = []; private tail: THREE.Mesh; private phase = Math.random() * 6
  constructor(k: DeerLook, res = 1, furK = 1) {
    super(); this.headFollow = 0.6; this.origin = V(0, 2.1 * k.size, 0.9 * k.size); const n = (v: number) => Math.max(14, Math.round(v * res))
    const base = new THREE.Color(k.hide), pale = new THREE.Color(k.pale), dark = base.clone().multiplyScalar(0.55), hide = std({ vertexColors: true, roughness: 0.88 }, { rim: 0.65, sss: 0.04 }), lid = std({ color: base.clone().lerp(dark, 0.35), roughness: 0.7 }, { rim: 0.2 }), mane = std({ color: pale, roughness: 0.95, side: THREE.DoubleSide }, { rim: 0.8 }), hoof = std({ color: '#1d1512', roughness: 0.45 }, { rim: 0.5 }), horn = std({ color: '#c8a77a', roughness: 0.65 }, { rim: 0.6, snow: 0.35 })
    const part = (g: THREE.BufferGeometry, m: THREE.Material = hide) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o }

    // Body: barrel, chest and rump melted together. Everything hangs from the rump, so that it can sit down.
    const torso = part(sculpt(mirror((x, y, z) => { let d = egg(0, 1.22, -0.08, 0.40, 0.40, 0.66)(x, y, z); d = blend(d, egg(0, 1.27, 0.38, 0.35, 0.41, 0.34)(x, y, z), 0.16); d = blend(d, ball(0.17, 1.17, -0.52, 0.28)(x, y, z), 0.14); return blend(d, ball(0.2, 1.1, 0.40, 0.2)(x, y, z), 0.12) }), [-0.56, 0.7, -0.95], [0.56, 1.78, 0.85], n(40), (x, y, z, c) => { c.copy(base); if (y < 1.0) c.lerp(pale, Math.min(1, (1.0 - y) * 4)); if (z < -0.66 && y > 1) c.lerp(pale, 0.75); c.multiplyScalar(0.92 + 0.12 * Math.sin(x * 21) * Math.sin(z * 17)) })); torso.position.copy(RUMP).negate(); this.body.position.copy(RUMP); this.body.add(torso)
    this.tail = part(sculpt((x, y, z) => egg(0, 0.05, -0.08, 0.07, 0.14, 0.08)(x, y, z), [-0.12, -0.12, -0.2], [0.12, 0.22, 0.05], 14, (_x, _y, z, c) => { c.copy(z < -0.08 ? pale : base) })); this.tail.position.set(0, 0.28, -0.32); this.body.add(this.tail)
    for (const front of [true, false]) for (const side of [-1, 1]) {
      const hip = new THREE.Group(), knee = new THREE.Group(), thick = front ? 0.12 : 0.155, col = (_x: number, y: number, _z: number, c: THREE.Color) => { c.copy(base).lerp(dark, Math.min(1, Math.max(0, -y * 1.3))) }
      const up = part(sculpt((x, y, z) => bone([0, 0, 0], [0, -0.5, 0], thick, 0.068)(x, y, z), [-0.2, -0.6, -0.2], [0.2, 0.2, 0.2], n(17), col)), lo = part(sculpt((x, y, z) => blend(bone([0, 0, 0], [0, -0.44, 0], 0.064, 0.05)(x, y, z), ball(0, -0.42, 0.01, 0.075)(x, y, z), 0.05), [-0.13, -0.56, -0.13], [0.13, 0.1, 0.13], n(16), (_x, y, _z, c) => { c.copy(dark); if (y < -0.34) c.lerp(pale, 0.55) }))
      const foot = part(merge([-1, 1].map(s => new THREE.CylinderGeometry(0.036, 0.062, 0.12, 9).scale(1, 1, 1.45).translate(s * 0.036, -0.50, 0.03))), hoof); knee.position.y = -0.5; knee.add(lo, foot); hip.add(up, knee); hip.position.set(side * 0.21, 1.06, front ? 0.42 : -0.52).sub(RUMP); this.body.add(hip); this.legs.push({ hip, knee, front, side }) }

    // Neck with its white ruff.
    this.neck.position.copy(COLLAR).sub(RUMP); this.body.add(this.neck)
    this.neck.add(part(sculpt((x, y, z) => blend(bone([0, -0.12, -0.05], [0, 0.62, 0.38], 0.27, 0.165)(x, y, z), ball(0, 0.0, 0.02, 0.27)(x, y, z), 0.1), [-0.36, -0.42, -0.36], [0.36, 0.86, 0.62], n(28), (_x, _y, z, c) => { c.copy(base); if (z > 0.12) c.lerp(pale, 0.7) })))
    this.neck.add(fur(Math.round(105 * furK), 0.19, (a, b, p, nn) => { const y = a * 0.62 - 0.12, w = (b - 0.5) * 3.4, r = 0.27 - y * 0.15; nn.set(Math.sin(w), -0.35, Math.cos(w)); p.set(Math.sin(w) * r, y - 0.04, y * 0.58 + Math.cos(w) * r) }, mane))

    // Head
    const m = k.muzzle, tip = 0.20 + 0.27 * m, f = mirror((x, y, z) => { let d = egg(0, 0, 0, 0.235, 0.25, 0.25)(x, y, z); d = blend(d, bone([0, -0.05, 0.12], [0, -0.13, tip], 0.165, 0.135)(x, y, z), 0.12); d = blend(d, ball(0.12, -0.10, 0.12, 0.12)(x, y, z), 0.08); d = blend(d, egg(0.07, -0.115, tip + 0.04, 0.085, 0.08, 0.09)(x, y, z), 0.05); return carve(d, ball(0.125, 0.075, 0.245, 0.098)(x, y, z), 0.04) })
    this.skull.add(part(sculpt(f, [-0.32, -0.34, -0.32], [0.32, 0.32, 0.72], n(44), (x, y, z, c) => { c.copy(base); if (z > tip - 0.13) c.lerp(pale, Math.min(1, (z - tip + 0.13) * 7)); const e = Math.hypot(Math.abs(x) - 0.125, y - 0.075, z - 0.23); if (e < 0.155) c.lerp(pale, 0.5) })))
    const nose = part(new THREE.SphereGeometry(0.085, 18, 14), std({ color: '#2a1a17', roughness: 0.22, envMapIntensity: 1.5 }, { rim: 0.5 })); nose.scale.set(1.25, 0.8, 0.8); nose.position.set(0, -0.075, tip + 0.125); this.skull.add(nose)
    this.cavity = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 10), mat.mouth); this.cavity.position.set(0, -0.215, tip); this.jaw.position.set(0, -0.2, 0.12); const chin = part(sculpt((x, y, z) => bone([0, 0, 0], [0, -0.03, tip - 0.10], 0.07, 0.078)(x, y, z), [-0.12, -0.14, -0.1], [0.12, 0.1, tip + 0.02], n(18), (_x, _y, _z, c) => { c.copy(pale) })); const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.045, 0.02), mat.tooth); teeth.position.set(0, 0.055, tip - 0.055); this.jaw.add(chin, teeth); this.skull.add(this.cavity, this.jaw)
    for (const s of [-1, 1]) {
      const eye = new Eye(0.105, k.iris, lid, 0.27); eye.group.position.set(s * 0.128, 0.075, 0.185); eye.group.rotation.y = s * 0.2; this.eyes.push(eye); this.skull.add(eye.group)
      const b = part(taperTube([V(-0.075, 0, 0), V(0, 0.02, 0.012), V(0.075, 0, 0)], t => 0.022 * Math.sin(Math.PI * (0.1 + t * 0.85)), 6, 6), std({ color: dark, roughness: 0.95 })); b.position.set(s * 0.13, 0.215, 0.235); this.brows.push(b); this.skull.add(b)
      // Leaf-shaped ears that pivot at the root: half of the acting happens here.
      const ear = new THREE.Group(), leaf = part(sculpt((x, y, z) => { const d = egg(0.21, 0, 0, 0.215, 0.092, 0.052)(x, y, z); return carve(d, egg(0.22, 0, 0.055, 0.15, 0.055, 0.045)(x, y, z), 0.02) }, [-0.06, -0.14, -0.1], [0.46, 0.14, 0.1], n(22), (_x, y, z, c) => { c.copy(z > 0.005 && Math.abs(y) < 0.06 ? pale : base) })); if (s < 0) { leaf.rotation.z = Math.PI; leaf.rotation.x = 0 } ear.add(leaf); ear.position.set(s * 0.19, 0.13, -0.06); this.ears.push(ear); this.skull.add(ear)
      const A = k.antler, tube = (p: number[][], r: number) => part(taperTube(p.map(q => V(q[0] * s * A, q[1] * A, q[2] * A)), t => r * (1 - t * 0.72), 12, 7), horn)
      this.horns.add(tube([[0, 0, 0], [0.13, 0.2, -0.10], [0.33, 0.42, -0.16], [0.36, 0.72, -0.04], [0.24, 0.98, 0.10]], 0.047), tube([[0.06, 0.11, -0.05], [0.10, 0.2, 0.12], [0.07, 0.34, 0.26]], 0.031), tube([[0.33, 0.44, -0.16], [0.5, 0.56, -0.12], [0.57, 0.74, -0.03]], 0.03), tube([[0.36, 0.70, -0.05], [0.5, 0.84, 0.02], [0.52, 0.99, 0.10]], 0.026), tube([[0.3, 0.88, 0.04], [0.16, 0.96, 0.17]], 0.02))
    }
    this.horns.position.set(0, 0.2, -0.05); { const all = (this.horns.children as THREE.Mesh[]).map((h, i) => h.geometry.translate(i < 5 ? -0.09 : 0.09, 0, 0)); this.horns.clear(); this.horns.add(part(merge(all), horn)) } // ten tubes, one draw call
    this.skull.add(this.horns)
    this.head.position.set(0, 0.74, 0.44); this.skull.scale.setScalar(1.28); this.head.add(this.skull); this.neck.add(this.head); this.group.add(this.body); this.group.scale.setScalar(k.size)
  }
  /** Seen from afar on a phone, a face is six pixels and twenty draw calls. */
  face(v: boolean) { for (const e of this.eyes) e.group.visible = v; for (const b of this.brows) b.visible = v; this.cavity.visible = v }
  /** Skips the easing, for cuts. */
  snap() { Object.assign(this.j, STANCES[this.stance]) }
  protected pose(f: { brow: number; tilt: number; smile: number; jitter: number }, open: number, dt: number) {
    const J = this.j, T = STANCES[this.stance], t = this.t, g = this.gallop, w = t * 10 + this.phase, br = Math.sin(t * (this.mood === 'sleep' ? 1.1 : 1.8)); for (const k of Object.keys(T) as (keyof Joints)[]) J[k] = damp(J[k], T[k], 5, dt)
    const jit = f.jitter * Math.sin(t * 39) * 0.02
    this.body.position.set(jit, RUMP.y + J.y + Math.abs(Math.sin(w * 0.5)) * 0.14 * g + br * 0.006, RUMP.z); this.body.rotation.x = J.pitch + Math.sin(w) * 0.09 * g; this.body.scale.set(1 + br * 0.012, 1 + br * 0.008, 1); this.neck.rotation.x = J.neck - Math.sin(w + 0.7) * 0.13 * g + br * 0.012
    // Added after the gaze, so the head stays level whatever the spine is doing.
    this.skull.rotation.x = -(J.pitch + J.neck) * J.level + (this.mood === 'sleep' ? 0.3 : 0); this.skull.rotation.z = this.mood === 'sleep' ? 0.18 : 0
    for (const l of this.legs) { const p = w + (l.front ? 0 : 2.5) + l.side * 0.35, run = Math.sin(p) * 0.95 * g; l.hip.rotation.x = (l.front ? J.fh : J.hh) * (1 - g) + run; l.hip.rotation.z = l.side * (this.stance === 'sit' ? (l.front ? -0.28 : 0.35) : this.stance === 'lie' ? 0.2 : 0.03); l.knee.rotation.x = (l.front ? J.fk : J.hk) * (1 - g) + Math.max(0, Math.cos(p)) * 1.35 * g }
    this.ears.forEach((e, i) => { const s = i ? 1 : -1, tw = Math.sin(t * 1.7 + i * 2.3) > 0.94 ? Math.sin(t * 40) * 0.25 : 0; e.rotation.z = s * (0.18 + f.brow * 0.45 - (this.mood === 'sleep' || this.mood === 'tired' ? 0.75 : 0) + tw + f.jitter * Math.sin(t * 33 + i) * 0.12); e.rotation.y = -s * (0.25 + Math.max(0, -f.brow) * 0.9 + g * 0.6) })
    this.brows.forEach((b, i) => { const s = i ? 1 : -1; b.rotation.z = -s * f.tilt * 0.8; b.position.y = 0.205 + f.brow * 0.035 })
    this.jaw.rotation.x = open * 0.42 + Math.max(0, f.smile) * 0.05 + Math.max(0, -f.smile) * 0.1 * f.jitter; this.cavity.scale.set(0.95, 0.12 + open * 0.75, 0.8); this.tail.rotation.x = Math.sin(t * 2.2) * 0.12 + (this.mood === 'wired' || this.mood === 'warm' ? Math.sin(t * 21) * 0.35 : 0)
  }
}

/** Three reindeer for the whole tale: acts IV and V share them instead of sculpting twins. */
const HERD = new Map<keyof typeof DEER, Reindeer>()
export function herd(k: keyof typeof DEER, q: { sculpt: number; fur: number }) { let d = HERD.get(k); if (!d) HERD.set(k, d = new Reindeer(DEER[k], q.sculpt * 0.85, q.fur)); return d }
export const grazing = () => HERD.size > 0

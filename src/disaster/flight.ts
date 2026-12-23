import * as THREE from 'three'
import type { Quality } from '../core/quality'
import { clamp, damp, rng } from '../core/shared'
import { haloMaterial, std } from '../world/materials'
import { makeParcel } from '../world/props'
import { groundY } from '../world/terrain'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** Over the forest and round the tree: the gift run. */
const RUN = [[2, 9, 134], [-9, 19, 108], [9, 21, 82], [-12, 24, 58], [10, 21, 36], [33, 22, 14], [31, 25, -18], [2, 26, -36], [-30, 25, -20], [-34, 23, 14], [-15, 23, 42], [14, 25, 60], [30, 29, 50], [22, 34, 32]]
/** Past the moon, then all the way down. */
const MOON = [[34, 31, 44], [10, 33.5, 40], [-16, 35, 36]], FALL = [[-30, 33, 50], [-22, 31, 66], [-4, 25, 66], [0.5, 15, 46], [0, 7, 30], [0, 3.0, 17], [0, 1.6, 7.5]]
const curve = (p: number[][]) => { const c = new THREE.CatmullRomCurve3(p.map(q => V(q[0], q[1], q[2])), false, 'centripetal'); c.arcLengthDivisions = 400; return c }
export const LEGS = { run: curve(RUN), moon: curve(MOON), fall: curve(FALL) }
export type Leg = keyof typeof LEGS
/** Reach of the steering, sideways and up. */
export const REACH = { x: 5.4, y: 2.9 }, CATCH = 2.5
interface Gift { g: THREE.Group; u: number; o: THREE.Vector2; state: 0 | 1 | 2; t: number; at: THREE.Vector3 }

/** Gift slots along the run, always reachable, never twice in a row on the same side. Pure, so it can be tested. */
export function slots(n: number) { const R = rng(1224), L: { u: number; x: number; y: number }[] = []; for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, wide = 0.25 + 0.7 * R(); L.push({ u: 0.16 + 0.76 * i / (n - 1), x: s * wide * REACH.x, y: (R() * 1.6 - 0.8) * REACH.y }) } return L }

export class Flight {
  /** Everything that flies: the sleigh, its crew and its engine. */
  train = new THREE.Group(); leg: Leg = 'run'; u = 0; steer = new THREE.Vector2(); caught = 0; missed = 0; gifts: Gift[] = []; pool = new THREE.Group(); dir = V(0, 0, 1); onCatch: (n: number) => void = () => {}; onMiss: () => void = () => {}
  private off = new THREE.Vector2(); private bank = 0; private p = V(0, 0, 0); private d = V(0, 0, 0); private right = V(1, 0, 0); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ')
  constructor(q: Quality) {
    const n = q.tier === 'mini' ? 12 : 14, papers = [['#c9303f', '#F5C76A'], ['#23785a', '#F4F5F8'], ['#3560b4', '#F5C76A'], ['#efe2c0', '#C62939']].map(([a, b]) => [std({ color: a, roughness: 0.4, emissive: a, emissiveIntensity: 0.3 }), std({ color: b, roughness: 0.3, emissive: b, emissiveIntensity: 0.35 })]), halo = haloMaterial('#ffd28a', 0.5)
    slots(n).forEach((s, i) => { const [a, b] = papers[i % 4], g = new THREE.Group(), box = makeParcel(1.15, 1.0, 1.15, a, b); box.position.y = -0.5; const h = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), halo); h.scale.setScalar(2.6); g.add(box, h); const at = this.point('run', s.u, new THREE.Vector2(s.x, s.y)); this.pool.add(g); this.gifts.push({ g, u: s.u, o: new THREE.Vector2(s.x, s.y), state: 0, t: 0, at }) }); this.pool.visible = false
  }
  private frame(leg: Leg, u: number) { const c = LEGS[leg]; c.getPointAt(clamp(u), this.p); c.getTangentAt(clamp(u), this.d); this.right.set(this.d.z, 0, -this.d.x).normalize() }
  private point(leg: Leg, u: number, o: THREE.Vector2) { this.frame(leg, u); const p = this.p.clone().addScaledVector(this.right, -o.x); p.y += o.y; return this.clear(p) }
  /** Trees are tall and nobody up here is insured. */
  private clear(p: THREE.Vector3) { if (Math.hypot(p.x, p.z) > 30) p.y = Math.max(p.y, groundY(p.x, p.z) + 9); return p }
  reset() { this.leg = 'run'; this.u = 0; this.caught = this.missed = 0; this.off.set(0, 0); this.bank = 0; this.train.scale.setScalar(1); this.gifts.forEach(g => { g.state = 0; g.t = 0; g.g.visible = true; g.g.scale.setScalar(1) }) }
  go(leg: Leg) { this.leg = leg; this.u = 0; this.off.set(0, 0); this.place(1) }
  private place(k: number) {
    this.frame(this.leg, this.u); const T = this.train, p = this.p.addScaledVector(this.right, -this.off.x); p.y += this.off.y; if (this.leg === 'run') this.clear(p); T.position.copy(p)
    const yaw = Math.atan2(this.d.x, this.d.z), pitch = -Math.asin(clamp(this.d.y, -1, 1)), a = LEGS[this.leg].getTangentAt(clamp(this.u + 0.03)), turn = Math.atan2(this.d.z * a.x - this.d.x * a.z, this.d.x * a.x + this.d.z * a.z); this.bank += (clamp(-turn * 1.1, -0.36, 0.36) - this.bank) * k
    this.e.set(pitch * 0.8, yaw, this.bank); this.q.setFromEuler(this.e); T.quaternion.slerp(this.q, k); this.dir.copy(this.d)
  }
  /** Steering is -1..1 on both axes; the sleigh answers like a wardrobe on ice. */
  update(dt: number, t: number) {
    const run = this.leg === 'run'; this.off.x = damp(this.off.x, run ? this.steer.x * REACH.x : 0, 3.4, dt); this.off.y = damp(this.off.y, (run ? this.steer.y * REACH.y : 0) + Math.sin(t * 1.7) * 0.18, 3.4, dt); this.place(1 - Math.exp(-5 * dt))
    const P = this.train.position; if (this.pool.visible) for (const [i, g] of this.gifts.entries()) {
      g.t += dt; if (g.state === 0) { g.g.position.copy(g.at); g.g.position.y += Math.sin(t * 1.3 + i) * 0.35; g.g.rotation.set(Math.sin(t + i) * 0.5, t * 1.1 + i, 0.2); g.g.visible = g.u > this.u - 0.02 && g.u < this.u + 0.36
        // Measured in the plane the sleigh crosses, so speed never matters.
        if (run && this.u > g.u + 0.004) { const near = Math.hypot(this.off.x - g.o.x, this.off.y - g.o.y); if (near < CATCH) { g.state = 1; g.t = 0; this.caught++; this.onCatch(this.caught) } else { g.state = 2; g.t = 0; this.missed++; this.onMiss() } } }
      else if (g.state === 1) { const k = clamp(g.t / 0.45); g.g.position.lerp(V(0, 3.4, -2.4).applyMatrix4(this.train.matrixWorld), k); g.g.scale.setScalar(1 - k * 0.7); if (k >= 1) g.g.visible = false }
      else { g.g.position.y -= (6 + g.t * 14) * dt; g.g.rotation.x += dt * 5; if (g.t > 1.6) g.g.visible = false } }
    void P
  }
}

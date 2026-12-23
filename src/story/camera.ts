import * as THREE from 'three'
import { clamp, damp, lerp, smooth } from '../core/shared'
import { groundY, trailX } from '../world/terrain'
import { radius, spine, tAtY } from '../tree/shape'

export interface Shot { pos: THREE.Vector3; look: THREE.Vector3; fov: number }
export const shot = (p: number[], l: number[], fov: number): Shot => ({ pos: new THREE.Vector3(...(p as [number, number, number])), look: new THREE.Vector3(...(l as [number, number, number])), fov })

/** Vertical fov that keeps the subject framed on a phone held upright. */
export function fitFov(fov: number, aspect: number) { return aspect >= 1.25 ? fov : 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.min(1.75, 1.25 / aspect)) * 180 / Math.PI }

export class CameraRig {
  mode: 'flight' | 'shot' | 'orbit' | 'room' = 'flight'
  u = 0; goal: Shot = shot([0, 3, 30], [0, 8, 0], 45); speed = 2; calm = false
  az = 0; h = 7; private azT = 0; private hT = 7; shake = 0; /** Portrait phones: how far back the visitor stands in a room, 1 = default. */ reach = 1; private look = new THREE.Vector3(); private fov = 45; private m = new THREE.Vector2(); mouse = new THREE.Vector2(); private pos = new THREE.Vector3(); private t = 0
  constructor(private cam: THREE.PerspectiveCamera) { this.flight(0); this.snap() }

  /** Trail, then the reveal: u 0..0.68 travels, 0.68..1 stops and looks up, up, up. */
  private flight(u: number) {
    const k = clamp(u / 0.68), e = k * k * (3 - 2 * k) * 0.35 + k * 0.65, z = lerp(112, 25.5, e), r = smooth(0.62, 1, u), x = trailX(z) * (1 - r)
    this.goal.pos.set(x, Math.max(groundY(x, z) + 1.35 + Math.sin(u * 22) * 0.18 * (1 - r) + r * 0.5 + 3.2 * (1 - smooth(0, 0.22, u)), 0.8), z)
    const zl = z - 14; const w = 1 - smooth(0.02, 0.2, u); this.goal.look.set(lerp(trailX(zl), 0, smooth(0.35, 0.66, u)), lerp(groundY(trailX(zl), zl) + 2.1 + smooth(0.4, 0.66, u) * 3, 13.6, r), lerp(zl, 0, smooth(0.3, 0.7, u)))
    this.goal.look.lerp(new THREE.Vector3(-3, 13, 0), w); this.goal.fov = lerp(lerp(44, 34, w), 60, r)
  }
  private orbit() {
    this.az = damp(this.az, this.azT, 5, 0.016); this.h = damp(this.h, this.hT, 4, 0.016)
    const t = tAtY(Math.min(26, this.h)), c = spine.getPoint(t), D = (radius(t) * 0.75 + 15.5) * (this.cam.aspect < 1 ? 1.32 : 1), y = this.h * 0.93 + 1.5
    const x = Math.sin(this.az) * D + c.x * 0.8, z = Math.cos(this.az) * D; this.goal.pos.set(x, Math.max(y, groundY(x, z) + 1), z); this.goal.look.set(c.x * 0.9, this.h + 0.6, 0); this.goal.fov = 47
  }
  /** Standing inside the workshop, turning on the spot: az 0 faces the wrapping machine, h raises the eyes towards the ceiling. */
  private room() {
    this.az = damp(this.az, this.azT, 5, 0.016); this.h = damp(this.h, this.hT, 4, 0.016)
    const s = Math.sin(this.az), c = Math.cos(this.az), up = smooth(4, 9, this.h), back = this.cam.aspect < 1 ? 9.6 * this.reach : 7.4
    this.goal.pos.set(-s * back, 3.0 + this.h * 0.22 - up * 1.2, c * back); this.goal.look.set(s * 6, this.h * 0.8 + up * 4.2, -c * 6); this.goal.fov = 50
  }
  private limit(az: number, h: number) { const r = this.mode === 'room'; this.azT = clamp(az, r ? -1.32 : -1.3, r ? 1.32 : 1.3); this.hT = clamp(h, r ? 1.4 : 2.2, r ? 9.5 : 26) }
  turn(dx: number, dy: number) { if (this.mode === 'room') this.limit(this.azT - dx * 0.55, this.hT + dy * 0.45); else this.limit(this.azT + dx, this.hT + dy) }
  aim(az: number, h: number) { this.limit(az, h) }
  to(s: Shot, speed = 2) { this.mode = 'shot'; this.goal = { pos: s.pos.clone(), look: s.look.clone(), fov: s.fov }; this.speed = speed }
  snap() { this.pos.copy(this.goal.pos); this.look.copy(this.goal.look); this.fov = this.goal.fov }
  update(dt: number) {
    this.t += dt; if (this.mode === 'flight') this.flight(this.u); else if (this.mode === 'orbit') this.orbit(); else if (this.mode === 'room') this.room()
    const k = this.mode === 'flight' ? 6 : this.speed, a = 1 - Math.exp(-k * dt); this.pos.lerp(this.goal.pos, a); this.look.lerp(this.goal.look, a); this.fov = lerp(this.fov, this.goal.fov, a)
    this.m.lerp(this.mouse, 1 - Math.exp(-3 * dt)); this.shake = Math.max(0, this.shake - dt * 0.9)
    const c = this.cam, t = this.t, d = this.pos.distanceTo(this.look), par = this.calm ? 0 : Math.min(0.6, d * 0.028), hh = this.calm ? 0 : 0.0022 * d, s = this.calm ? 0 : this.shake * this.shake * 0.45
    c.position.copy(this.pos); c.up.set(0, 1, 0); c.lookAt(this.look); c.translateX(this.m.x * par + Math.sin(t * 0.63) * hh + (Math.random() - 0.5) * s); c.translateY(this.m.y * par * 0.6 + Math.sin(t * 0.87 + 1) * hh + (Math.random() - 0.5) * s); c.lookAt(this.look)
    const f = fitFov(this.fov, c.aspect); if (Math.abs(f - c.fov) > 0.01) { c.fov = f; c.updateProjectionMatrix() }
  }
}

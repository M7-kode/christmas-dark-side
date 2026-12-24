import gsap from 'gsap'
import * as THREE from 'three'
import { grazing, herd, type Reindeer } from '../characters/reindeer'
import type { Quality } from '../core/quality'
import { rng, U } from '../core/shared'
import { std } from '../world/materials'
import { makeParcel } from '../world/props'
import type { Spot, Stage } from '../world/stage'
import { groundY } from '../world/terrain'
import { Bear } from '../workshop/stations'
import { Veil } from './veil'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), breathe = () => new Promise<void>(r => setTimeout(r, 0))
/** Where each reindeer lands: x, z, heading, manners. */
const MEADOW = [[2.9, 16.4, -0.1, 'lie'], [6.2, 17.0, -0.3, 'sit'], [9.8, 16.6, -0.5, 'stand']] as const
const MOUTH = V(0, 2.5, 7.6)
/** Reindeer are not all the same size: remembered from the first time they are met. */
const SIZES = new Map<Reindeer, number>()
function measure(d: Reindeer[]) { for (const x of d) if (!SIZES.has(x)) SIZES.set(x, x.group.scale.x) }

/** Act V happens where act I did: the set only gets back what it had swallowed. */
export class Magic {
  veil = new Veil(); deer: Reindeer[] = []; bear!: Bear; gifts: { g: THREE.Group; home: THREE.Vector3; ry: number }[] = []; /** 0 = on the snow, 1 = up there, circling. */ aloft = 0; angle = 0; private loot = new THREE.Group(); private saved: { p: THREE.Vector3; r: THREE.Euler } | null = null; private white = U.mask.value; private p = V(0, 0, 0); private q = V(0, 0, 0)
  constructor(private q0: Quality, private renderer: THREE.WebGLRenderer, readonly stage: Stage) {}
  async build(cam: THREE.Camera) {
    const q = this.q0, s = this.stage.scene, fresh = !grazing(); for (const k of ['burnout', 'syndic', 'vertigo'] as const) { this.deer.push(herd(k, q)); await breathe() } measure(this.deer)
    this.bear = new Bear(q.sculpt * 0.85); this.bear.group.scale.setScalar(0.8); this.bear.group.position.set(-7.6, groundY(-7.6, 15.4), 15.4); this.bear.group.rotation.y = 0.45; await breathe()
    const R = rng(1225), papers = [['#8d1420', '#F5C76A'], ['#164B38', '#F4F5F8'], ['#1c3566', '#8DEBFF'], ['#d8c9a8', '#C62939']].map(([a, b]) => [std({ color: a, roughness: 0.42, envMapIntensity: 1.1 }), std({ color: b, roughness: 0.28, metalness: 0.25 })])
    const n = q.tier === 'mini' ? 9 : q.light ? 13 : 20; for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, a = side * (0.36 + 0.95 * ((i >> 1) / (n / 2))), r = 10.6 + R() * 1.5, w = 0.7 + R() * 0.75, g = makeParcel(w, w * (0.6 + R() * 0.5), w * (0.8 + R() * 0.3), papers[i % 4][0], papers[i % 4][1]), x = Math.sin(a) * r, z = Math.cos(a) * r; this.gifts.push({ g, home: V(x, groundY(x, z) - 0.05, z), ry: R() * 3 }); this.loot.add(g) }
    // Every material must know the lights of this clearing before the film starts.
    if (fresh) for (const d of this.deer) s.add(d.group); s.add(this.bear.group, this.loot); await this.renderer.compileAsync(s, cam).catch(() => {}); s.remove(this.bear.group, this.loot); if (fresh) for (const d of this.deer) s.remove(d.group)
  }
  get cast() { return [this.stage.santa, this.stage.pignon, ...this.deer] }
  attach() {
    const { stage: s } = this, S = s.santa.group; if (!this.saved) this.saved = { p: S.position.clone(), r: S.rotation.clone() }; s.scene.add(this.bear.group, this.loot); this.bear.target = s.eyeTarget; U.mask.value = this.veil.texture; this.reset()
  }
  reset() {
    const s = this.stage; gsap.killTweensOf([this, U.glow, U.sync, U.maw, U.eyes, U.smile, U.lift, U.moon, s.baubles.drift, s.star.hot]); s.reset(); this.veil.fill(0); U.glow.value = 0.06; U.lift.value = 1; U.eyes.value = 0; s.baubles.drift.lift = s.baubles.drift.spin = 0; this.aloft = 0; this.angle = 0; s.pignon.group.visible = true; s.pignon.flail = s.pignon.run = 0; s.pignon.target = s.eyeTarget
    for (const c of [...this.cast, this.bear, ...this.gifts.map(g => ({ group: g.g }))]) { gsap.killTweensOf([c.group.position, c.group.rotation, c.group.scale]); c.group.scale.setScalar(0.0001) }
    this.deer.forEach((d, i) => { s.scene.add(d.group); d.target = s.eyeTarget; d.gallop = 0; d.stance = MEADOW[i][3]; d.mood = (['tired', 'flat', 'panic'] as const)[i]; d.snap() }); this.home()
  }
  detach() {
    const s = this.stage, S = s.santa.group; gsap.killTweensOf([this, U.glow, U.sync, U.maw, U.eyes, U.smile, U.lift, s.baubles.drift]); for (const c of [...this.cast, this.bear, ...this.gifts.map(g => ({ group: g.g }))]) gsap.killTweensOf([c.group.position, c.group.rotation, c.group.scale])
    for (const c of [s.santa, s.pignon, ...this.deer]) { c.group.scale.setScalar(1); c.group.rotation.set(0, 0, 0) } if (this.saved) { S.position.copy(this.saved.p); S.rotation.copy(this.saved.r) }
    for (const d of this.deer) { d.gallop = 0; d.group.removeFromParent(); d.group.visible = true; d.face(true); d.group.scale.setScalar(SIZES.get(d) ?? 1) } s.scene.remove(this.bear.group, this.loot); U.mask.value = this.white; s.reset(); U.eyes.value = 0; U.wind.value = 0.35
  }
  /** Everybody's place on the snow. */
  spot(i: number) { if (i === 0) return { p: this.saved!.p, ry: this.saved!.r.y }; if (i === 1) { const S = this.saved!.p, x = S.x + 2.45, z = S.z + 1; return { p: V(x, groundY(x, z), z), ry: -0.5 } } const [x, z, ry] = MEADOW[i - 2]; return { p: V(x, groundY(x, z), z), ry } }
  private home() { this.cast.forEach((c, i) => { const { p, ry } = this.spot(i); c.group.position.copy(p); c.group.rotation.set(0, ry, 0) }); this.gifts.forEach(g => { g.g.position.copy(g.home); g.g.rotation.set(0, g.ry, 0) }) }
  size(i: number) { const c = this.cast[i]; return i < 2 ? 1 : SIZES.get(c as Reindeer) ?? 1 }
  /** Spits something out of the mouth, on a curve, with the dignity that allows. */
  spit(o: THREE.Object3D, to: THREE.Vector3, ry: number, scale: number, sec = 1.05, turns = 1) {
    const k = { v: 0 }, side = Math.sign(to.x) || 1; o.position.copy(MOUTH); return gsap.to(k, { v: 1, duration: sec, ease: 'power1.out', onUpdate: () => { const v = k.v; o.position.lerpVectors(MOUTH, to, v); o.position.y += Math.sin(v * Math.PI) * 4.6; o.scale.setScalar(scale * Math.min(1, 0.15 + v * 1.7)); o.rotation.set((1 - v) * turns * 6.283, ry, (1 - v) * side * 1.4) }, onComplete: () => { o.position.copy(to); o.rotation.set(0, ry, 0); gsap.fromTo(o.scale, { y: scale * 0.62, x: scale * 1.2, z: scale * 1.2 }, { x: scale, y: scale, z: scale, duration: 0.9, ease: 'elastic.out(1.1, 0.35)' }); this.stage.burst(to.clone().add(V(0, 0.2, 0)), 10, '#b9ccf4', 2.4) } }).then(() => {})
  }
  /** Everybody already landed: for those who skip, and those who prefer less acrobatics. */
  settle(gifts = false) { this.home(); this.cast.forEach((c, i) => c.group.scale.setScalar(this.size(i))); if (gifts) this.gifts.forEach(g => g.g.scale.setScalar(1)) }
  showBear() { gsap.fromTo(this.bear.group.scale, { x: 0.01, y: 0.01, z: 0.01 }, { x: 0.8, y: 0.8, z: 0.8, duration: 0.8, ease: 'back.out(2)' }) }
  spots(): Spot[] { const at = (o: THREE.Object3D, y: number) => o.position.clone().setY(o.position.y + y); return [...this.deer.map((d, i) => ({ id: `deer${i}`, p: at(d.group, 1.1), r: 1.3 })), { id: 'bear', p: at(this.bear.group, 0.9), r: 0.9 }] }
  pick(ray: THREE.Ray) { let best = Infinity, id: string | null = null; for (const s of this.spots()) { if (ray.distanceToPoint(s.p) > s.r) continue; const z = this.p.copy(s.p).sub(ray.origin).dot(ray.direction); if (z > 0 && z < best) { best = z; id = s.id } } return id }
  /** A place on the merry-go-round: they climb around the tree, then keep turning for pleasure. */
  private lane(a: number, out: THREE.Vector3) { return out.set(Math.sin(a) * 15.5, 15.5 + Math.sin(a * 2 + 0.6) * 3.2, Math.cos(a) * 15.5) }
  update(dt: number) {
    if (this.aloft > 0) { this.angle += dt * 0.42; this.deer.forEach((d, i) => { const a = -0.6 + this.angle - i * 0.30, k = Math.min(1, Math.max(0, this.aloft * 1.5 - i * 0.25)), e = k * k * (3 - 2 * k), { p, ry } = this.spot(i + 2); this.lane(a, this.p); this.lane(a + 0.05, this.q); const o = d.group, yaw = Math.atan2(this.q.x - this.p.x, this.q.z - this.p.z), climb = Math.atan2(this.q.y - this.p.y, Math.hypot(this.q.x - this.p.x, this.q.z - this.p.z)); o.position.lerpVectors(p, this.p, e); o.position.y += Math.sin(e * Math.PI) * 2; const turn = Math.atan2(Math.sin(yaw - ry), Math.cos(yaw - ry)); o.rotation.set(-climb * e, ry + turn * Math.min(1, e * 3), -0.22 * e, 'YXZ'); d.gallop = Math.min(1, k * 4); if (k > 0) { d.stance = 'stand'; d.mood = 'wired' } }) }
    for (const c of [...this.deer, this.bear]) if (c.group.visible = c.group.scale.x > 0.01) c.update(dt)
    if (this.q0.tier === 'mini') for (const d of this.deer) d.face(this.aloft < 0.5)
    for (const g of this.gifts) g.g.visible = g.g.scale.x > 0.01; if (this.stage.pignon.group.scale.x < 0.01) this.stage.pignon.group.visible = false; else this.stage.pignon.group.visible = true
  }
}

import * as THREE from 'three'
import type { Quality } from '../core/quality'
import { U } from '../core/shared'
import { haloMaterial, std } from '../world/materials'
import type { Spot, Stage } from '../world/stage'
import { taperTube } from '../world/forest'
import { Elf, ELVES } from '../characters/elf'
import { mat, type Performer } from '../characters/kit'
import { station } from '../workshop/room'
import { Bear, Scraps } from '../workshop/stations'
import { C, makeHall } from './hall'
import { bench, BENCH, clerk, defence, dock, gavel, glasses, jury, pulpit, Scales, stacks, wig } from './furniture'
import { CASES, Hero, Reader } from './files'

/** Arm pose with the gavel resting on the bench. */
export const REST = 0.84
const breathe = () => new Promise<void>(r => setTimeout(r, 0)), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
interface Saved { o: THREE.Object3D; p: THREE.Vector3; r: THREE.Euler; s: THREE.Vector3; v: boolean }

/** The memory of the tree, furnished as a court of law. Borrows Santa, Pignon and Vinaigrette, and gives them back undressed. */
export class Court {
  scene = new THREE.Scene(); preavis!: Elf; etiquette!: Elf; edredon!: Elf; bear!: Bear; scales = new Scales(); heroes: Hero[] = []; own!: Hero; reader = new Reader(); scraps = new Scraps(160); eyeTarget = V(0, 3, 7); numberOne = new THREE.Group(); ready = false
  /** 0 = files fly at eye level, 1 = out of frame, so that nothing crosses a close-up. */
  lift = 1; private lifted = 1
  private gavel = gavel(); private wig = wig(); private glasses = glasses(); private saved: Saved[] = []; private swing: [THREE.Object3D, boolean][] = []; private sit = 0; private v = V(0, 0, 0); private key!: THREE.SpotLight; private moon!: THREE.SpotLight; private fill!: THREE.PointLight; private warm!: THREE.PointLight; private hemi!: THREE.HemisphereLight
  private spotsAt!: { vin: THREE.Object3D; law: THREE.Object3D; jury: THREE.Object3D; clerk: THREE.Object3D }
  constructor(private q: Quality, private renderer: THREE.WebGLRenderer, private act1: Stage) {}
  get santa() { return this.act1.santa } get pignon() { return this.act1.pignon } get vinaigrette() { return this.act1.vinaigrette }
  get cast(): Performer[] { return [this.santa, this.pignon, this.vinaigrette, this.preavis, this.etiquette, this.edredon, this.bear] }

  async build() {
    const s = this.scene, q = this.q; s.background = new THREE.Color('#03060f'); s.fog = new THREE.FogExp2('#050c1c', 0.012); s.add(makeHall(q)); await breathe()
    const p = pulpit(), d = defence(), c = clerk(), j = jury(); this.spotsAt = { vin: p, law: d, jury: j, clerk: c }; s.add(bench(), p, d, c, j, dock(), this.scales.group, this.reader.group, this.scraps.mesh, stacks([[-2.1, BENCH.top + 0.18, -6.4, 13], [2.0, BENCH.top + 0.18, -6.5, 8], [-4.9, 0, -5.2, 19], [-5.5, 0, -4.7, 9], [4.6, 0, -6.6, 24]])); await breathe()
    const elf = async (k: keyof typeof ELVES) => { const e = new Elf(ELVES[k], q.sculpt * 0.9); e.target = this.eyeTarget; await breathe(); return e }
    this.preavis = await elf('preavis'); this.etiquette = await elf('etiquette'); this.edredon = await elf('edredon'); this.bear = new Bear(q.sculpt * 0.9); this.bear.target = this.eyeTarget
    this.preavis.group.position.set(0, 0.34, -0.6); d.add(this.preavis.group); this.etiquette.group.position.set(0, 0.42, -0.5); c.add(this.etiquette.group); this.edredon.group.position.set(-0.1, 1.42, -0.7); j.add(this.edredon.group); this.bear.group.position.set(-0.72, 0.62, 0.35); this.bear.group.scale.setScalar(0.88); j.add(this.bear.group)
    CASES.forEach((k, i) => { const h = new Hero(i, CASES.length, k.tab); this.heroes.push(h); s.add(h.group) }); this.own = new Hero(2, 7, '#C62939', 1.75); this.own.group.visible = false; s.add(this.own.group)
    // File number one hangs where only the curious look.
    const gold = std({ color: '#c9933a', metalness: 0.55, roughness: 0.4, emissive: '#7a4a10', emissiveIntensity: 0.4 }, { rim: 0.8 }), n = this.numberOne; n.position.set(0, 13.2, -9.5); const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.5, 0.42), gold), halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), haloMaterial('#ffc05a', 0.35, 2)); halo.scale.setScalar(3.2); n.add(body, halo)
    for (const x of [-0.7, 0.7]) n.add(new THREE.Mesh(taperTube([V(x, 1.2, 0), V(x * 1.4, 7, 0), V(x * 1.7, 15, 0)], () => 0.05, 8, 5), mat.gold)); for (const y of [-0.6, 0.6]) { const r = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 0.52), mat.leather); r.position.y = y; n.add(r) } const lock = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 8, 20), mat.gold); lock.position.set(0, 0, 0.26); n.add(lock); s.add(n)
    this.lights(); this.environment()
  }
  private lights() {
    const s = this.scene, sh = this.q.shadows; this.hemi = new THREE.HemisphereLight('#6f95dc', '#2a1a16', 0.5); this.key = new THREE.SpotLight('#ffc88e', 250, 34, 0.52, 0.75, 1.5); this.key.position.set(3.2, 11.5, 3.5); this.key.target.position.set(0, 3.6, -7.6); this.moon = new THREE.SpotLight('#7fb0ff', 760, 48, 0.75, 0.8, 1.45); this.moon.position.set(-7, 17, -15); this.moon.target.position.set(0, 0, -1)
    this.warm = new THREE.PointLight('#ff9d4a', 30, 15, 1.6); this.warm.position.set(0, 5.0, -4.4); this.fill = new THREE.PointLight('#79c8ff', 34, 22, 1.4); this.fill.position.set(-2.5, 5.5, 4.5)
    if (sh) for (const l of [this.key, this.moon]) { l.castShadow = true; l.shadow.mapSize.setScalar(this.q.shadowSize); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.04 } s.add(this.hemi, this.key, this.key.target, this.moon, this.moon.target, this.warm, this.fill)
  }
  private environment() {
    const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(this.renderer), add = (c: number[], x: number, y: number, z: number, r: number) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]) })); m.position.set(x, y, z); s.add(m) }
    s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.MeshBasicMaterial({ color: '#0b1a33', side: THREE.BackSide }))); add([2.2, 4.5, 9], -8, 34, -22, 9); add([9, 4.5, 1.6], 14, 22, 16, 5); add([1, 2.4, 4.6], -34, 4, 12, 7); for (let i = 0; i < 18; i++) { const a = i * 2.4; add([5, 2.7, 0.9], Math.sin(a) * 34, -8 + (i % 6) * 6, Math.cos(a) * 34, 0.9) }
    this.scene.environment = pm.fromScene(s, 0.02).texture; this.scene.environmentIntensity = 0.6; pm.dispose()
  }
  attach() {
    if (this.saved.length) return; const v = this.vinaigrette
    for (const p of [this.santa, this.pignon, v]) { const o = p.group; this.saved.push({ o, p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone(), v: o.visible }); o.visible = true; o.scale.setScalar(1); p.target = this.eyeTarget }
    this.sit = v.sit; for (const c of v.group.children) if (c !== v.body) { this.swing.push([c, c.visible]); c.visible = false }
    this.scene.add(this.santa.group, this.pignon.group); this.spotsAt.vin.add(v.group); this.santa.head.add(this.wig, this.glasses); this.gavel.rotation.x = 2.75; this.gavel.scale.setScalar(0.82); this.santa.hand.add(this.gavel); this.reset()
  }
  detach() {
    for (const { o, p, r, s, v } of this.saved) { this.act1.scene.add(o); o.position.copy(p); o.rotation.copy(r); o.scale.copy(s); o.visible = v } this.saved = []; for (const [c, v] of this.swing) c.visible = v; this.swing = []; this.vinaigrette.sit = this.sit
    this.wig.removeFromParent(); this.glasses.removeFromParent(); this.gavel.removeFromParent(); this.santa.gesture = 0; this.santa.quick = 4; for (const p of [this.santa, this.pignon, this.vinaigrette]) p.target = this.act1.eyeTarget
  }
  reset() {
    U.moon.value = 0.75; C.lamp.value = 1; C.alarm.value = 0; this.ready = false; this.scales.to = 0.12; this.heroes.forEach(h => { h.done = false; h.busy = false }); this.own.busy = false; this.reader.group.visible = false
    const S = this.santa, v = this.vinaigrette, P = this.pignon; S.group.position.set(0, BENCH.seat, BENCH.z - 0.12); S.group.rotation.set(0, 0, 0); S.mood = 'flat'; S.gesture = REST; S.quick = 4; v.group.position.set(0, 2.18, -0.1); v.group.rotation.set(0, 0, 0); v.sit = 0; v.run = 0; v.mood = 'flat'
    const a = station(-0.13, 5.2); P.group.position.copy(a.position); P.group.rotation.set(0, 0.1, 0); P.run = 0; P.flail = 0; P.sit = 0; P.mood = 'shifty'; this.preavis.mood = 'tired'; this.etiquette.mood = 'warm'; this.etiquette.flail = 0; this.edredon.mood = 'sleep'; this.edredon.sit = 1; this.bear.mood = 'flat'; this.bear.lean = 0
  }
  private at(o: THREE.Object3D, y: number, z = 0) { return o.localToWorld(V(0, y, z)) }
  private spots(): Spot[] {
    const L: Spot[] = this.heroes.map((h, i) => ({ id: `case${i}`, p: h.group.position, r: h.busy || h.done ? 0 : 0.85 })); if (this.ready && !this.own.busy) L.push({ id: 'own', p: this.own.group.position, r: 1.3 })
    L.push({ id: 'one', p: this.numberOne.position, r: 1.7 }, { id: 'santa', p: V(0, 5.0, BENCH.z + 0.4), r: 1.5 }, { id: 'vin', p: this.at(this.spotsAt.vin, 3.3), r: 1.0 }, { id: 'law', p: this.at(this.preavis.group, 1.1), r: 0.9 }, { id: 'clerk', p: this.at(this.etiquette.group, 1.0), r: 0.9 }, { id: 'sleep', p: this.at(this.edredon.group, 1.0), r: 0.75 }, { id: 'bear', p: this.at(this.bear.group, 1.0), r: 0.95 }, { id: 'pignon', p: this.at(this.pignon.group, 0.9), r: 0.85 }, { id: 'scale', p: this.at(this.scales.group, 3.4), r: 1.7 }); return L
  }
  pick(ray: THREE.Ray): string | null { let best = Infinity, id: string | null = null; for (const s of this.spots()) { if (!s.r || ray.distanceToPoint(s.p) > s.r) continue; const z = this.v.copy(s.p).sub(ray.origin).dot(ray.direction) - (s.id.startsWith('case') || s.id === 'own' ? 4 : 0); if (z > -4 && z < best) { best = z; id = s.id } } return id }
  update(dt: number, cam: THREE.PerspectiveCamera, mouse: THREE.Vector2) {
    const t = U.time.value, P = C.lamp.value, A = C.alarm.value; this.eyeTarget.copy(cam.position); this.eyeTarget.x += mouse.x * 1.4; this.eyeTarget.y += mouse.y
    this.lifted += (this.lift - this.lifted) * Math.min(1, dt * 2.6); this.heroes.forEach(h => h.update(t, this.lifted)); this.own.update(t, this.lifted); if (!this.ready) this.own.group.visible = false; this.scales.update(dt, t); for (const p of this.cast) p.update(dt); this.edredon.head.rotation.set(0.2 + Math.sin(t * 1.2) * 0.05, 0.1, 0.32); this.scraps.update(dt); this.numberOne.rotation.y = Math.sin(t * 0.4) * 0.35; this.reader.update(cam, cam.aspect < 0.8)
    const f = 0.94 + 0.06 * Math.sin(t * 8.3) * Math.sin(t * 3.1), flick = A > 0.02 ? 0.6 + 0.4 * Math.sin(t * 23) * Math.sin(t * 7) : 1; this.key.intensity = 250 * P * flick; this.warm.intensity = 30 * P * f * flick; this.fill.intensity = 34 * (0.35 + 0.65 * P); this.moon.color.set(A > 0.3 ? '#ff5a3a' : '#7fb0ff'); this.hemi.intensity = 0.22 + 0.28 * P
  }
}

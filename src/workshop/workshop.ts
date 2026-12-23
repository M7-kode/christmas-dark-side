import * as THREE from 'three'
import type { Quality } from '../core/quality'
import { U } from '../core/shared'
import { std } from '../world/materials'
import { makeParcel, scan } from '../world/props'
import type { Spot, Stage } from '../world/stage'
import { Bursts } from '../tree/baubles'
import { Elf, ELVES } from '../characters/elf'
import type { Performer } from '../characters/kit'
import { HOLE, makeRoom, station, W } from './room'
import { Line, Wrapper } from './line'
import { Bear, bearCorner, crowd, Desk, Scraps, Stomach } from './stations'

const breathe = () => new Promise<void>(r => setTimeout(r, 0)), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
interface Loose { g: THREE.Group; v: THREE.Vector3; w: number; floor: number; life: number; toy: boolean }

/** The inside of the tree. Borrows Santa, Pignon and Vinaigrette from Act I and gives them back. */
export class Workshop {
  scene = new THREE.Scene(); room!: ReturnType<typeof makeRoom>; line!: Line; wrapper!: Wrapper; stomach!: Stomach; desk!: Desk; bear!: Bear; preavis!: Elf; edredon!: Elf; ressort!: Elf; etiquette!: Elf
  bursts = new Bursts(); scraps = new Scraps(260); eyeTarget = V(0, 3, 7); lift = { v: 0 }; box = new THREE.Group(); private crowd!: ReturnType<typeof crowd>; private loose: Loose[] = []; private saved: [THREE.Object3D, THREE.Vector3, THREE.Euler, THREE.Vector3, boolean][] = []
  private hot!: THREE.PointLight; private pitLight!: THREE.PointLight; private key!: THREE.SpotLight; private moon!: THREE.SpotLight; private desklight!: THREE.PointLight; private hemi!: THREE.HemisphereLight; private v = V(0, 0, 0); aside = false; private lane = 0; lap = { pignon: 0, ressort: 0 }; readonly santaAt = station(-0.79, 7.5)
  constructor(private q: Quality, private renderer: THREE.WebGLRenderer, private act1: Stage) {}
  get cast(): Performer[] { return [this.act1.santa, this.act1.pignon, this.act1.vinaigrette, this.preavis, this.edredon, this.ressort, this.etiquette, this.bear] }
  get santa() { return this.act1.santa } get pignon() { return this.act1.pignon } get vinaigrette() { return this.act1.vinaigrette }

  async build() {
    const s = this.scene, q = this.q, low = q.tier === 'low'; s.fog = new THREE.FogExp2('#1c0d07', 0.020); s.background = new THREE.Color('#050302')
    this.room = makeRoom(q); s.add(this.room.group); await breathe(); this.line = new Line(); s.add(this.line.group); await breathe(); this.wrapper = new Wrapper(q.sculpt); s.add(this.wrapper.group); await breathe()
    this.stomach = new Stomach(); this.desk = new Desk(); s.add(this.stomach.group, this.desk.group); await breathe()
    const elf = async (k: keyof typeof ELVES) => { const e = new Elf(ELVES[k], q.sculpt * 0.9); e.target = this.eyeTarget; await breathe(); return e }
    this.preavis = await elf('preavis'); this.edredon = await elf('edredon'); this.ressort = await elf('ressort'); this.etiquette = await elf('etiquette'); s.add(this.edredon.group, this.ressort.group, this.etiquette.group)
    this.preavis.group.position.set(-0.68, 0.45, -0.62); this.desk.group.add(this.preavis.group)
    const corner = bearCorner(); this.bear = new Bear(q.sculpt); this.bear.target = this.eyeTarget; this.bear.group.position.set(0, 1.02, 0.05); corner.add(this.bear.group); s.add(corner); await breathe()
    this.box.position.copy(station(0.13, 5.5).position); this.box.rotation.y = -0.35; void scan('cardboard_box_01', 0).then(m => { m.scale.setScalar(2.9); this.box.add(m) }); s.add(this.box)
    this.crowd = crowd(low ? 16 : 28); s.add(this.crowd.mesh, this.bursts.points, this.scraps.mesh)
    const P = [['#8d1420', '#F5C76A'], ['#164B38', '#F4F5F8'], ['#1c3566', '#8DEBFF']].map(([a, b]) => [std({ color: a, roughness: 0.42 }, { rim: 0.4 }), std({ color: b, roughness: 0.28, metalness: 0.25 }, { rim: 0.4 })])
    for (const [az, r, z] of [[-0.17, 5.9, 0.7], [-0.08, 6.6, 0.5], [0.50, 5.3, 0.55], [1.02, 5.6, 0.6], [-1.02, 6.9, 0.55], [1.55, 6.0, 0.8], [0.95, 5.0, 0.42]]) { const g = makeParcel(z, z * 0.8, z, P[this.loose.length % 3][0], P[this.loose.length % 3][1]); g.position.copy(station(az, r).position); g.rotation.y = az * 7; s.add(g); this.loose.push({ g, v: V(0, 0, 0), w: 0, floor: 0, life: Infinity, toy: false }) }
    this.blobs(); this.lights(); this.environment()
  }
  /** Soft contact shadows: cheap on every machine, and nobody floats. */
  private shadows: { m: THREE.Mesh; of: THREE.Object3D | null; r: number }[] = []
  private blobs() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(6,2,1,.85)'); g.addColorStop(0.55, 'rgba(6,2,1,.45)'); g.addColorStop(1, 'rgba(6,2,1,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64)
    const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), add = (of: THREE.Object3D | null, r: number, x = 0, z = 0, sx = 1) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, 0.015, z); m.scale.set(r * sx, 1, r); m.renderOrder = 1; this.scene.add(m); this.shadows.push({ m, of, r }) }
    add(this.santa.group, 2.1); for (const e of [this.pignon, this.edredon, this.ressort, this.etiquette]) add(e.group, 0.62); this.loose.forEach(l => add(l.g, 0.75))
    const at = (o: THREE.Object3D) => o.getWorldPosition(V(0, 0, 0)), d = at(this.desk.group), s = at(this.stomach.group), b = at(this.bear.group); add(null, 1.35, d.x, d.z); add(null, 2.6, s.x, s.z); add(null, 1.7, b.x, b.z); add(null, 2.4, 0, -9, 1.35); add(null, 1.2, this.box.position.x, this.box.position.z); add(null, 0.8, 3, -6.75)
  }
  private lights() {
    const s = this.scene; this.hemi = new THREE.HemisphereLight('#8fa0d8', '#3a1a0c', 0.55); this.hot = new THREE.PointLight('#ffa050', 60, 24, 1.6); this.hot.position.set(0.5, 6.4, -4.6); this.pitLight = new THREE.PointLight('#ff6a1a', 30, 15, 1.5); this.pitLight.position.set(HOLE.x, 2.6, HOLE.z - 0.4)
    this.key = new THREE.SpotLight('#ffd2a0', 130, 30, 0.75, 0.8, 1.5); this.key.position.set(2.5, 8.2, 7.5); this.key.target.position.set(-2.2, 1.4, -5); this.desklight = new THREE.PointLight('#ffb060', 14, 10, 1.6); this.desklight.position.set(6.8, 5.6, -0.8)
    this.moon = new THREE.SpotLight('#8fb4ff', 900, 40, 0.42, 0.7, 1.35); this.moon.position.set(0.5, 18.5, -1); this.moon.target.position.set(0, 0, -3.8); if (this.q.shadows) { this.moon.castShadow = true; this.moon.shadow.mapSize.setScalar(this.q.shadowSize); this.moon.shadow.bias = -0.0004; this.moon.shadow.normalBias = 0.04; this.key.castShadow = true; this.key.shadow.mapSize.setScalar(this.q.shadowSize); this.key.shadow.bias = -0.0005; this.key.shadow.normalBias = 0.04 }
    s.add(this.hemi, this.hot, this.pitLight, this.key, this.key.target, this.desklight, this.moon, this.moon.target)
  }
  /** Reflections for brass and copper: lantern constellations, a cold hole above, embers below. */
  private environment() {
    const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(this.renderer), add = (c: number[], x: number, y: number, z: number, r: number) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0], c[1], c[2]) })); m.position.set(x, y, z); s.add(m) }
    s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.MeshBasicMaterial({ color: '#2a1409', side: THREE.BackSide }))); add([3, 5, 10], 0, 40, 0, 9); add([8, 2.2, 0.3], 14, -14, -20, 6); for (let i = 0; i < 26; i++) { const a = i * 2.4; add([10, 5, 1.5], Math.sin(a) * 30, 4 + (i % 7) * 3.4, Math.cos(a) * 30, 1.1) }
    this.scene.environment = pm.fromScene(s, 0.02).texture; this.scene.environmentIntensity = 0.55; pm.dispose()
  }
  /** Borrow the Act I cast. */
  attach() {
    if (this.saved.length) return
    for (const p of [this.santa, this.pignon, this.vinaigrette]) { const g = p.group; this.saved.push([g, g.position.clone(), g.rotation.clone(), g.scale.clone(), g.visible]); this.scene.add(g); g.visible = true; g.scale.setScalar(1); p.target = this.eyeTarget }
    this.reset()
  }
  detach() { for (const [g, p, r, s, v] of this.saved) { this.act1.scene.add(g); g.position.copy(p); g.rotation.copy(r); g.scale.copy(s); g.visible = v } this.saved = []; for (const p of [this.santa, this.pignon, this.vinaigrette]) p.target = this.act1.eyeTarget }
  reset() {
    U.moon.value = 0.55; W.power.value = 1; W.pit.value = 0.45; this.lift.v = 0; this.line.speed = 1; this.line.run = 1; this.line.items.forEach((it, i) => { it.u = i / this.line.items.length; it.open = false }); this.wrapper.arm(0); this.wrapper.reach = 0; this.wrapper.lever.getObjectByName('stick')!.rotation.x = -0.5; this.stomach.pressure = 0.72; this.stomach.swell = 0; this.stomach.turn = 0; this.desk.reset(); this.bear.lean = 0; this.bear.mood = 'flat'; this.bear.group.rotation.y = 0
    const S = this.santa; S.group.position.copy(this.santaAt.position); S.group.rotation.y = 0.55; S.mood = 'flat'; S.gesture = 0; const v = this.vinaigrette, sw = station(0.27, 9.3, 5.7); v.group.position.copy(sw.position); v.group.rotation.set(0, sw.rotation.y, 0); v.sit = 1; v.mood = 'flat'
    this.pignon.group.scale.setScalar(1); this.pignon.flail = 0.3; this.lap.pignon = 1; this.lap.ressort = 0; this.preavis.mood = 'tired'
    for (const e of [this.edredon, this.ressort, this.etiquette]) { e.group.visible = false; e.group.scale.setScalar(1); e.sit = 0; e.run = 0; e.flail = 0; e.group.rotation.set(0, 0, 0); e.target = this.eyeTarget }
    this.loose = this.loose.filter(l => { if (l.toy) this.scene.remove(l.g); return !l.toy })
  }
  /** Throws the contents of an opened parcel into the room. */
  toss(src: THREE.Object3D, at: THREE.Vector3) { const g = new THREE.Group(), c = src.clone(); c.visible = true; g.add(c); g.position.copy(at); this.scene.add(g); this.loose.push({ g, v: V((Math.random() - 0.5) * 2, 5.5, 3.2 + Math.random() * 1.6), w: 5 + Math.random() * 5, floor: 0, life: 9, toy: true }) }
  hiccup() { for (const l of this.loose) { l.v.y = 4.5 + Math.random() * 2.5; l.w = Math.random() * 6 - 3 } }
  burst(p: THREE.Vector3, n: number, color: string, speed: number) { this.bursts.emit(p, n, new THREE.Color(color).multiplyScalar(2.2), { speed, grav: 2, size: 0.08, life: 1.2 }) }

  private head(p: Performer, k = 0.9) { return p.group.getWorldPosition(V(0, 0, 0)).add(V(0, k, 0)) }
  private spots(): Spot[] {
    const L: Spot[] = [{ id: 'form', p: this.desk.group.localToWorld(V(0, 1.7, -0.3)), r: 1.05 }, { id: 'valve', p: this.stomach.at(), r: 0.95 }, { id: 'valve', p: this.stomach.group.localToWorld(V(0, 2.1, 0.6)), r: 1.4 }, { id: 'bear', p: this.bear.group.getWorldPosition(V(0, 0, 0)).add(V(0, 1.2, 0)), r: 1.15 }, { id: 'lever', p: this.wrapper.leverAt.clone(), r: 0.75 }, { id: 'wrapper', p: V(0, 3.9, -8.2), r: 1.5 }, { id: 'uvula', p: this.room.uvula.drop.localToWorld(V(0, -3.5, 0)), r: 0.95 }, { id: 'santa', p: this.head(this.santa, 1.5), r: 1.45 }, { id: 'santa', p: this.head(this.santa, 3.0), r: 0.75 }, { id: 'notes', p: this.head(this.vinaigrette), r: 0.95 }, { id: 'pignon', p: this.head(this.pignon), r: 0.75 }]
    if (this.edredon.sit) L.push({ id: 'edredon', p: this.head(this.edredon), r: 0.85 }); if (this.lap.ressort) L.push({ id: 'ressort', p: this.head(this.ressort), r: 0.8 }); if (this.etiquette.group.visible && this.line.rider !== this.etiquette) L.push({ id: 'etiquette', p: this.head(this.etiquette), r: 0.8 })
    this.line.items.forEach((it, i) => { if (this.line.clickable(it)) L.push({ id: `item${i}`, p: this.line.at(it), r: 0.72 }) }); return L
  }
  pick(ray: THREE.Ray): string | null { let best = Infinity, id: string | null = null; for (const s of this.spots()) { if (ray.distanceToPoint(s.p) > s.r) continue; const z = this.v.copy(s.p).sub(ray.origin).dot(ray.direction) - (s.id.startsWith('item') ? 1.2 : 0); if (z > 0 && z < best) { best = z; id = s.id } } return id }

  update(dt: number, cam: THREE.Camera, mouse: THREE.Vector2) {
    const t = U.time.value, run = this.line.run, P = W.power.value; this.eyeTarget.copy(cam.position); this.eyeTarget.x += mouse.x * 1.4; this.eyeTarget.y += mouse.y; W.beat.value += dt * (0.62 + 0.5 * W.pit.value)
    this.line.update(t, dt, 0); this.wrapper.update(t, dt, run, mouse); this.stomach.update(t, dt); this.desk.update(dt); this.room.update(t, dt)
    this.lane += ((this.aside ? 1 : 0) - this.lane) * Math.min(1, dt * 4) // during close-ups the runners pass behind us
    // Laps of honour, laps of panic.
    for (const [e, on, r, sp, k] of [[this.pignon, this.lap.pignon, 3.3, 0.85, 0], [this.ressort, this.lap.ressort, 4.1, -1.5, 2]] as const) if (on) { const a = t * sp * 0.75 + k, x = Math.sin(a) * r, z = -1.7 + this.lane * 5.6 + Math.cos(a) * r * 0.66; e.group.position.set(x, 0, z); e.group.rotation.y = Math.atan2(Math.cos(a) * Math.sign(sp), -Math.sin(a) * 0.66 * Math.sign(sp)); e.run = 1 }
    for (const p of this.cast) if (p.group.visible) { p.update(dt); if (p !== this.bear && this.lift.v > 0.001) p.group.position.y = this.lift.v * 1.1 + (p === this.vinaigrette ? 5.7 : p === this.preavis ? 0.45 : 0) }
    if (this.edredon.sit) { this.edredon.head.rotation.set(0.15 + Math.sin(t * 1.3) * 0.05, 0.1, 0.3) } this.vinaigrette.group.rotation.z = Math.sin(t * 0.9) * 0.05
    this.crowd.update(t, dt, Math.max(0.05, run), this.lift.v); this.bursts.update(dt); this.scraps.update(dt)
    this.loose = this.loose.filter(l => { l.v.y -= 9.8 * dt; l.g.position.addScaledVector(l.v, dt); l.g.rotation.x += l.w * dt * 0.6; l.g.rotation.y += l.w * dt; if (l.g.position.y < l.floor) { l.g.position.y = l.floor; if (Math.abs(l.v.y) < 1) { l.v.set(0, 0, 0); l.w = 0; if (!l.toy) l.g.rotation.x = 0; else l.g.rotation.x *= 0.8 } else { l.v.y *= -0.45; l.v.x *= 0.7; l.v.z *= 0.6; l.w *= 0.5; if (!l.toy) l.g.rotation.x = 0 } } l.life -= dt; if (l.life < 0.4) l.g.scale.setScalar(Math.max(0.01, l.life / 0.4)); if (l.life <= 0) { this.scene.remove(l.g); return false } return true })
    for (const { m, of, r } of this.shadows) if (of) { m.visible = of.visible; m.position.set(of.position.x, 0.015, of.position.z); m.scale.setScalar(r * Math.max(0.3, 1 - of.position.y * 0.3)) }
    const f = 0.92 + 0.08 * Math.sin(t * 8.1) * Math.sin(t * 3.3), b = Math.exp(-(W.beat.value % 1) * 7); this.hot.intensity = 46 * P * f; this.key.intensity = 130 * (0.10 + 0.90 * P); this.desklight.intensity = 14 * P * f; this.hemi.intensity = 0.13 + 0.42 * P; this.pitLight.intensity = (10 + 85 * W.pit.value) * (0.85 + 0.4 * b)
  }
}

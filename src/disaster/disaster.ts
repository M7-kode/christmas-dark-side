import * as THREE from 'three'
import type { Quality } from '../core/quality'
import { damp, rng, U } from '../core/shared'
import { std, tex } from '../world/materials'
import type { Spot, Stage } from '../world/stage'
import { makeMoon, makeSky, makeSnow } from '../world/sky'
import { scan, writing } from '../world/props'
import { Bursts } from '../tree/baubles'
import { Bear } from '../workshop/stations'
import { Elf, ELVES } from '../characters/elf'
import { DEER, Reindeer } from '../characters/reindeer'
import { mat, type Performer } from '../characters/kit'
import { Flight } from './flight'
import { HEADING, PAD, RAMP, rampY, Runway, snowY, WAY } from './runway'
import { Sleigh } from './sleigh'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), breathe = () => new Promise<void>(r => setTimeout(r, 0))
interface Saved { o: THREE.Object3D; p: THREE.Vector3; r: THREE.Euler; s: THREE.Vector3; v: boolean }
/** Where each reindeer sulks: azimuth, distance, extra turn. */
const SULK = [[0.32, 5.7, 0.55], [0.72, 5.9, 0.1], [1.12, 5.6, -0.75]], TEAM = [V(1.2, 0, 6.3), V(-1.2, 0, 6.3), V(0, 0, 9.4)], COLLARS = TEAM.map(p => V(p.x, 1.75, p.z + 0.75))
const N = 90

/** The ridge, its passengers and its engine. Borrows Santa, Pignon and Vinaigrette, and also the sky of act I. */
export class Disaster {
  scene = new THREE.Scene(); runway!: Runway; sleigh!: Sleigh; flight!: Flight; deer: Reindeer[] = []; ressort!: Elf; bear!: Bear; bursts = new Bursts(); snow!: THREE.Points; eyeTarget = V(0, 3, 7); flying = false; pace = false; steaming = 0; /** 0..1, how far the snow has come down. */ slide = 0; aloft = false
  readonly mug = new THREE.Group(); readonly mask = new THREE.Group(); readonly scarf = new THREE.Group(); readonly picket = new THREE.Group(); private tail: THREE.Mesh[] = []; mound!: THREE.Mesh; rocks!: THREE.InstancedMesh; private rock: { x: number; z: number; r: number; d: number; s: number }[] = []; private saved: Saved[] = []; private swing: [THREE.Object3D, boolean][] = []; private sit = 0; private key!: THREE.SpotLight; private fireL!: THREE.PointLight; private fill!: THREE.PointLight; private hemi!: THREE.HemisphereLight; private v = V(0, 0, 0); private moon0 = 1; private wind0 = 0.35; private white = new THREE.Color(0.8, 0.9, 1.1)
  constructor(private q: Quality, private renderer: THREE.WebGLRenderer, readonly act1: Stage) {}
  get santa() { return this.act1.santa } get pignon() { return this.act1.pignon } get vinaigrette() { return this.act1.vinaigrette }
  get cast(): Performer[] { return [this.santa, this.pignon, this.vinaigrette, this.bear, ...this.deer, ...(this.flying ? [] : [this.ressort])] }
  get train() { return this.flight.train }

  async build(cam: THREE.Camera) {
    const s = this.scene, q = this.q, low = q.light; s.fog = new THREE.FogExp2('#18274a', 0.0165); const moon = makeMoon(); s.add(makeSky(), moon.group); this.runway = new Runway(q); s.add(this.runway.group); await breathe(); this.snow = makeSnow(Math.round(q.snow * 3)); s.add(this.snow, this.bursts.points)
    this.sleigh = new Sleigh(low); await breathe(); this.flight = new Flight(q); this.train.add(this.sleigh.group); s.add(this.train); await breathe()
    for (const k of ['burnout', 'syndic', 'vertigo'] as const) { const d = new Reindeer(DEER[k], q.sculpt * 0.85, q.fur); d.target = this.eyeTarget; this.deer.push(d); s.add(d.group); await breathe() }
    this.ressort = new Elf(ELVES.ressort, q.sculpt * 0.9); s.add(this.ressort.group); await breathe(); this.bear = new Bear(q.sculpt * 0.85); this.bear.group.scale.setScalar(0.72); this.bear.group.position.set(0, 0.86, 1.72); this.bear.target = this.ressort.target = this.eyeTarget; this.train.add(this.bear.group); await breathe()
    this.props(); this.avalanche(low); this.lights()
    // The same cast will fly under other lights: their shaders are prepared now, not on camera.
    this.team(); this.act1.scene.add(this.train, this.flight.pool); this.flight.pool.visible = true; await this.renderer.compileAsync(this.act1.scene, cam).catch(() => {}); this.act1.scene.remove(this.flight.pool); this.flight.pool.visible = false; s.add(this.train); this.place()
  }
  private props() {
    const [a, b, c] = this.deer, fleece = (color: string) => std({ color, roughness: 0.95, normalMap: tex('knitted_fleece_nor', 3), side: THREE.DoubleSide }, { rim: 0.6 })
    // Burnout: a sleep mask, and later the largest coffee in the northern hemisphere.
    const silk = std({ color: '#3a2a6a', roughness: 0.35 }, { rim: 0.8 }); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.128, 20, 12), silk); p.scale.set(1.08, 0.86, 0.5); p.position.set(s * 0.13, 0, 0.255); p.rotation.y = s * 0.25; const lash = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.009, 5, 14, Math.PI), mat.gold); lash.rotation.set(0, s * 0.25, Math.PI); lash.position.set(s * 0.148, 0.01, 0.318); this.mask.add(p, lash) } const strap = new THREE.Mesh(new THREE.TorusGeometry(0.252, 0.018, 6, 30), silk); strap.rotation.x = Math.PI / 2; this.mask.add(strap); a.skull.add(this.mask)
    const china = std({ color: '#efe9da', roughness: 0.2, envMapIntensity: 1.3 }, { rim: 0.3 }), cup = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.72, 28, 1, true), new THREE.MeshStandardMaterial({ color: '#efe9da', roughness: 0.2, side: THREE.DoubleSide })), base = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24).rotateX(Math.PI / 2), china), ear = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 18), china), drink = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#241008', roughness: 0.08 })), word = writing([['LITRE', 150]], 0.44, 0.24, '#a3101f'); base.position.y = -0.36; ear.position.x = 0.42; drink.position.y = 0.24; word.position.z = 0.352; this.mug.add(cup, base, ear, drink, word); this.mug.visible = false; this.scene.add(this.mug)
    // Syndic: placard and badge.
    const wood = std({ color: '#8a6844', roughness: 0.9 }), card = std({ color: '#efe6d0', roughness: 0.9, side: THREE.DoubleSide }, { snow: 0.25 }), stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.9, 7), wood), pan = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.05, 0.05), card), txt = writing([['EN GRÈVE', 118], ['depuis 1822', 66]], 1.54, 0.98, '#a3101f'); stick.position.y = 1.2; pan.position.set(0, 2.55, 0.06); pan.rotation.z = 0.05; txt.position.set(0, 2.55, 0.095); txt.rotation.z = 0.05; this.picket.add(stick, pan, txt); this.scene.add(this.picket); const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 20).rotateX(Math.PI / 2), std({ color: '#C62939', roughness: 0.3 })); badge.position.set(0.2, -0.32, 0.2); void b
    // Vertigo: the pit he dug, goggles for flying, a scarf for not looking.
    const m = this.mound = new THREE.Mesh(new THREE.SphereGeometry(0.95, 30, 18), std({ color: '#c4d2ec', roughness: 0.9, normalMap: tex('snow_02_nor', 2) }, { rim: 0.4 })); const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.12 * Math.sin(p.getX(i) * 6 + p.getZ(i) * 4) * Math.cos(p.getY(i) * 5); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.55, p.getZ(i) * k) } m.geometry.computeVertexNormals(); m.receiveShadow = true; this.scene.add(m)
    const red = fleece('#C62939'), band = new THREE.Mesh(new THREE.CylinderGeometry(0.325, 0.32, 0.235, 34, 1, true), red); band.scale.z = 1.06; band.position.set(0, 0.075, 0.02); const knot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), red); knot.position.set(0, 0.08, -0.35); this.scarf.add(band, knot); for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(0.17, 1.15, 1, 10).translate(0, -0.575, 0).rotateX(Math.PI / 2 - 0.25), f = new THREE.Mesh(g, red); g.userData.rest = Float32Array.from(g.attributes.position.array); f.position.set(s * 0.05, 0.08, -0.34); f.rotation.y = Math.PI + s * 0.25; this.scarf.add(f); this.tail.push(f) } this.scarf.visible = false; c.skull.add(this.scarf)
    const rim = new THREE.Group(); for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.022, 8, 22), mat.gold), l = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), new THREE.MeshStandardMaterial({ color: '#5fc6e8', roughness: 0.05, metalness: 0.4, envMapIntensity: 2 })); t.position.set(s * 0.115, 0.24, 0.19); t.rotation.set(-0.7, s * 0.2, 0); l.position.copy(t.position); l.rotation.copy(t.rotation); rim.add(t, l) } c.skull.add(rim)
    // Vinaigrette's authority is mostly acoustic.
    void scan('Megaphone_01', 0).then(o => { const g = new THREE.Group(); o.scale.setScalar(1.5); g.add(o); g.position.set(0.95, 0.02, 0.35); g.rotation.set(0, 0.6, 0); this.runway.group.add(g); g.position.add(this.runway.perch) })
  }
  /** Snow that has heard a man shout. */
  private avalanche(low: boolean) {
    const R = rng(77), n = low ? 46 : N, g = new THREE.SphereGeometry(1, 16, 11), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.16 * Math.sin(p.getX(i) * 5 + 1) * Math.sin(p.getY(i) * 6) * Math.cos(p.getZ(i) * 4); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k) } g.computeVertexNormals(); this.rocks = new THREE.InstancedMesh(g, std({ color: '#d3def2', roughness: 0.95 }, { rim: 0.5 }), n); this.rocks.frustumCulled = false; this.rocks.visible = false
    for (let i = 0; i < n; i++) this.rock.push({ x: (R() - 0.5) * 46, z: -30 - R() * 14, r: R() * 6, d: R() * 0.35, s: 1.1 + R() * 2.3 }); this.scene.add(this.rocks)
  }
  private lights() {
    const s = this.scene, m = new THREE.DirectionalLight('#a9c4ff', 1.9); m.position.set(-16, 22, -14); m.target.position.set(0, 0, -5); this.hemi = new THREE.HemisphereLight('#6d90dc', '#1b2238', 0.62)
    this.key = new THREE.SpotLight('#ffcf98', 420, 34, 0.62, 0.8, 1.55); this.key.position.set(2.5, 11, 6); this.key.target.position.set(0.6, 1.2, -5); this.fireL = new THREE.PointLight('#ff8a38', 46, 15, 1.6); this.fireL.position.set(-6.4, 2.1, 0.1); this.fill = new THREE.PointLight('#ff5236', 26, 18, 1.5); this.fill.position.set(6.5, 3.4, -8.4)
    if (this.q.shadows) for (const l of [m, this.key]) { l.castShadow = true; l.shadow.mapSize.setScalar(this.q.shadowSize); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.05 } Object.assign(m.shadow.camera, { left: -14, right: 14, top: 12, bottom: -10, near: 5, far: 60 }); s.add(m, m.target, this.hemi, this.key, this.key.target, this.fireL, this.fill)
  }

  attach() {
    if (this.saved.length) return; const v = this.vinaigrette; this.act1.borrowed = true; this.moon0 = U.moon.value; this.wind0 = U.wind.value; this.scene.environment = this.act1.scene.environment; this.scene.environmentIntensity = 0.55
    for (const p of [this.santa, this.pignon, v]) { const o = p.group; this.saved.push({ o, p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone(), v: o.visible }); p.target = this.eyeTarget } this.sit = v.sit; for (const c of v.group.children) if (c !== v.body) { this.swing.push([c, c.visible]); c.visible = false } this.reset()
  }
  detach() {
    if (!this.saved.length) return; this.land(); for (const { o, p, r, s, v } of this.saved) { this.act1.scene.add(o); o.position.copy(p); o.rotation.copy(r); o.scale.copy(s); o.visible = v } this.saved = []; for (const [c, v] of this.swing) c.visible = v; this.swing = []; this.vinaigrette.sit = this.sit; for (const p of [this.santa, this.pignon, this.vinaigrette]) p.target = this.act1.eyeTarget; this.pignon.flail = 0; this.santa.gesture = 0; this.santa.quick = 4; this.act1.borrowed = false; U.wind.value = this.wind0; U.moon.value = this.moon0; U.maw.value = 0
  }
  /** Everybody at their post, and nobody doing their job. */
  private place() {
    this.scene.add(this.train); this.train.position.copy(PAD); this.train.rotation.set(0, HEADING, 0); this.train.scale.setScalar(1); this.deer.forEach((d, i) => { const [a, r, turn] = SULK[i], x = Math.sin(a) * r, z = -Math.cos(a) * r; this.scene.add(d.group); d.group.position.set(x, snowY(x, z), z); d.group.rotation.set(0, -a + turn, 0); d.gallop = 0 })
    const [a, b, c] = this.deer; a.stance = 'lie'; a.mood = 'sleep'; b.stance = 'sit'; b.mood = 'flat'; c.stance = 'bury'; c.mood = 'panic'; this.deer.forEach(d => d.snap()); this.mask.position.set(0, 0.075, 0); this.mask.rotation.set(0, 0, 0); this.scarf.visible = false; this.mug.visible = false; this.picket.visible = true; const p = b.group; this.picket.position.set(p.position.x + 1.15, p.position.y, p.position.z - 0.35); this.picket.rotation.set(0.04, p.rotation.y, -0.13)
    c.group.updateMatrixWorld(true); this.mound.position.set(0, 0, 1.62).applyMatrix4(c.group.matrixWorld); this.mound.position.y = snowY(this.mound.position.x, this.mound.position.z) + 0.1; this.mound.visible = true; this.mound.scale.setScalar(1)
  }
  reset() {
    this.land(); this.place(); this.flight.reset(); this.sleigh.ice.visible = true; this.sleigh.reins.visible = false; this.runway.thermo.set(0.62); this.runway.board.set(['23:40', 'PARTOUT', 'ANNULÉ'], ['00:00', 'PARTOUT', 'EN RETARD'], ['1822', 'UN MERCI', 'JAMAIS']); this.rocks.visible = false; this.slide = 0; this.steaming = 0; this.aloft = false; U.moon.value = 0.85; U.wind.value = 3.2
    const S = this.santa, P = this.pignon, v = this.vinaigrette, R = this.ressort, at = (p: Performer, x: number, z: number, ry: number, y = snowY(x, z)) => { this.scene.add(p.group); p.group.visible = true; p.group.scale.setScalar(1); p.group.position.set(x, y, z); p.group.rotation.set(0, ry, 0) }
    at(S, -4.7, -2.9, 0.5); S.mood = 'flat'; S.gesture = 0; at(P, -0.9, -3.0, 0.1); P.mood = 'panic'; P.run = 0; P.flail = 0; P.sit = 0; this.pace = false; const k = this.runway.perch; at(v, k.x, k.z, -0.25, k.y - 0.42); v.sit = 1; v.run = 0; v.mood = 'flat'; at(R, -3.75, -5.55, HEADING - 0.1); R.run = 0.55; R.flail = 0.55; R.mood = 'panic'; R.group.rotation.x = 0; this.bear.mood = 'flat'
  }
  /** Harnesses the three of them, ready or not. */
  team() { this.deer.forEach((d, i) => { this.train.add(d.group); d.group.position.copy(TEAM[i]); d.group.rotation.set(0, 0, 0); d.stance = 'stand'; d.snap() }); this.sleigh.harness(COLLARS); this.sleigh.reins.visible = true }
  /** The whole company in one vehicle designed for one. */
  embark() {
    const seat = (p: Performer, x: number, y: number, z: number, s: number, ry = 0) => { this.train.add(p.group); p.group.visible = true; p.group.position.set(x, y, z); p.group.rotation.set(0, ry, 0); p.group.scale.setScalar(s) }; this.pace = false; this.team(); seat(this.santa, 0, this.sleigh.seat.y, this.sleigh.seat.z, 0.86); seat(this.pignon, 1.0, 0.86, 0.95, 1, -0.2); seat(this.vinaigrette, -1.0, 0.86, 0.95, 1, -0.7); this.pignon.run = 0; this.vinaigrette.sit = 0; this.picket.visible = this.mug.visible = this.mound.visible = false; const p = this.ressort.group; p.position.set(-3.9, snowY(-3.9, -5.4), -5.4); this.ressort.run = 0
  }
  /** Distance travelled on the ramp. */
  roll(d: number) { const y = rampY(d), a = Math.atan2(rampY(d + 1.5) - rampY(d - 1.5), 3), t = this.train; t.position.set(PAD.x + WAY.x * d, d > RAMP ? y : Math.max(0, y - 0.1), PAD.z + WAY.z * d); t.rotation.set(-a, HEADING, 0, 'YXZ') }
  takeoff() { this.flying = this.aloft = true; this.act1.scene.add(this.train, this.flight.pool, this.bursts.points); this.flight.pool.visible = true; this.flight.go('run'); U.wind.value = 1.2; U.moon.value = 1; U.glow.value = 1; U.sync.value = 0; U.eyes.value = 1; U.maw.value = 0.12; this.deer.forEach(d => { d.gallop = 1 }) }
  private land() { if (!this.aloft) return; this.flying = this.aloft = false; this.act1.scene.remove(this.flight.pool); this.scene.add(this.train, this.bursts.points); this.act1.moon.group.scale.setScalar(1); this.train.rotation.order = 'XYZ'; this.train.quaternion.identity(); this.deer.forEach(d => { d.gallop = 0 }) }

  private at(o: THREE.Object3D, y: number, z = 0) { return o.localToWorld(V(0, y, z)) }
  spots(): Spot[] {
    const D = this.deer.map((d, i): Spot => ({ id: `deer${i}`, p: this.at(d.group, i === 1 ? 1.5 : 1.0, 0.2), r: 1.25 })), t = this.runway.thermo.group.position, b = this.runway.board.group.position
    return [...D, { id: 'santa', p: this.at(this.santa.group, 1.4), r: 1.4 }, { id: 'santa', p: this.at(this.santa.group, 3, 0.3), r: 0.8 }, { id: 'pignon', p: this.at(this.pignon.group, 0.9), r: 0.8 }, { id: 'vin', p: this.at(this.vinaigrette.group, 1.0), r: 0.95 }, { id: 'ressort', p: this.at(this.ressort.group, 0.8), r: 0.8 }, { id: 'bear', p: this.at(this.bear.group, 1.1), r: 0.8 }, { id: 'temp', p: V(t.x, t.y + 5.4, t.z), r: 1.6 }, { id: 'temp', p: V(t.x, t.y + 2.4, t.z), r: 1.2 }, ...[-2.2, 0, 2.2].map(x => ({ id: 'board', p: V(b.x + x, b.y + 6.1, b.z), r: 1.7 })), ...[-1.5, 1].map(z => ({ id: 'sleigh', p: V(0, 1.4, z).applyMatrix4(this.train.matrixWorld), r: 1.4 }))]
  }
  pick(ray: THREE.Ray): string | null { if (this.aloft) return null; let best = Infinity, id: string | null = null; for (const s of this.spots()) { if (ray.distanceToPoint(s.p) > s.r) continue; const z = this.v.copy(s.p).sub(ray.origin).dot(ray.direction) - (s.id === 'bear' ? 2 : 0); if (z > 0 && z < best) { best = z; id = s.id } } return id }

  update(dt: number, cam: THREE.PerspectiveCamera, mouse: THREE.Vector2) {
    const t = U.time.value; this.eyeTarget.copy(cam.position); this.eyeTarget.x += mouse.x * 1.4; this.eyeTarget.y += mouse.y; if (this.flying) { this.act1.update(dt, cam, mouse, -1); this.eyeTarget.copy(cam.position) }
    for (const p of this.cast) p.update(dt); this.bursts.update(dt)
    if (this.scarf.visible) for (const [k, f] of this.tail.entries()) { const a = f.geometry.attributes.position, r = f.geometry.userData.rest as Float32Array, w = this.flying ? 1 : 0.55; for (let i = 0; i < a.count; i++) { const l = Math.hypot(r[i * 3 + 1], r[i * 3 + 2]) / 1.15; a.setX(i, r[i * 3] + Math.sin(t * 9 - l * 5 + k) * 0.13 * l * w); a.setY(i, r[i * 3 + 1] + Math.sin(t * 12 - l * 6 + k * 2) * 0.17 * l * w) } a.needsUpdate = true }
    if (this.steaming > 0 && Math.random() < dt * 40 * this.steaming) for (const s of [-1, 1]) this.bursts.emit(this.santa.head.localToWorld(V(s * 0.6, 0.1, 0)), 2, this.white, { speed: 0.9, grav: -1.6, size: 0.3, spread: 0.12, life: 0.9 })
    if (this.aloft) return
    this.runway.update(dt, t); if (this.pace) { const P = this.pignon, a = Math.sin(t * 0.85), v = Math.cos(t * 0.85); P.group.position.x = -0.7 + a * 1.25; P.group.position.y = snowY(P.group.position.x, P.group.position.z); P.run = Math.min(1, Math.abs(v) * 1.6); P.group.rotation.y = damp(P.group.rotation.y, v > 0 ? 1.35 : -1.35, 7, dt) }
    if (this.sleigh.ice.visible && this.ressort.run > 0) this.train.rotation.z = Math.sin(t * 13) * 0.006
    if (this.slide > 0) { this.rocks.visible = true; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(); this.rock.forEach((r, i) => { const k = Math.max(0, this.slide * 1.35 - r.d), z = r.z + k * k * 44; M.compose(V(r.x, snowY(r.x, z) + r.s * 0.4 + Math.abs(Math.sin(k * 9 + r.r)) * 1.6, z), Q.setFromEuler(E.set(k * 14 + r.r, r.r, 0)), V(r.s, r.s, r.s)); this.rocks.setMatrixAt(i, M); if (k > 0 && i % 4 === 0 && Math.random() < 0.5) this.bursts.emit(this.v.set(r.x, snowY(r.x, z) + 1, z), 2, this.white, { speed: 3, grav: 1, size: 0.9, spread: 2, life: 1 }) }); this.rocks.instanceMatrix.needsUpdate = true }
    const f = 0.9 + 0.1 * Math.sin(t * 11) * Math.sin(t * 4.3); this.fireL.intensity = 46 * f; this.fill.intensity = 26 * (0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(t * 2.6)), 2))
  }
}

import * as THREE from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import type { Quality } from '../core/quality'
import type { Post } from '../core/post'
import { damp, U } from '../core/shared'
import { std } from './materials'
import { groundY, makeTerrain } from './terrain'
import { makeMoon, makeSky, makeSnow } from './sky'
import { makeForest } from './forest'
import { makeClearing, makeLampPosts } from './props'
import { layGarland, makeGarland, makeStar } from '../tree/garland'
import { makeFoliage } from '../tree/foliage'
import { makeFace, makeWatchers } from '../tree/face'
import { Bursts, GLOBE_R, makeBaubles, makeWorlds } from '../tree/baubles'
import { EYES, surface, tAtY } from '../tree/shape'
import { Santa } from '../characters/santa'
import { Elf, ELVES } from '../characters/elf'

/** Vinaigrette's open-plan office: a swing, a laptop, no manager in sight. */
function makeDesk() {
  const g = new THREE.Group(), wood = std({ color: '#6b4526', roughness: 0.85 }, { snow: 0.5 }), rope = new THREE.MeshStandardMaterial({ color: '#b89a6a', roughness: 1 }), add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); g.add(k); return k }
  add(new THREE.BoxGeometry(0.8, 0.05, 0.3), wood, 0, 0.40, 0.02); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.012, 0.012, 3.4, 5), rope, s * 0.37, 2.1, 0.02)
  add(new THREE.BoxGeometry(0.34, 0.018, 0.22), new THREE.MeshStandardMaterial({ color: '#aeb6c4', metalness: 0.8, roughness: 0.3 }), 0, 0.56, 0.36).rotation.x = 0.1
  const lid = add(new THREE.BoxGeometry(0.34, 0.23, 0.012), new THREE.MeshStandardMaterial({ color: '#aeb6c4', metalness: 0.8, roughness: 0.3 }), 0, 0.66, 0.50); lid.rotation.x = 0.35
  const scr = add(new THREE.PlaneGeometry(0.31, 0.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.7, 2.1) }), 0, 0.662, 0.491); scr.rotation.set(0.35, Math.PI, 0, 'YXZ')
  return g
}
const breathe = () => new Promise<void>(r => setTimeout(r, 0))
export interface Spot { id: string; p: THREE.Vector3; r: number }

/** Builds the set and owns everything that lives on it. */
export class Stage {
  scene = new THREE.Scene(); worlds: ReturnType<typeof makeWorlds>['worlds'] = []; worldLight!: THREE.PointLight; santa!: Santa; pignon!: Elf; vinaigrette!: Elf; star!: ReturnType<typeof makeStar>; moon!: ReturnType<typeof makeMoon>; face!: ReturnType<typeof makeFace>; baubles!: ReturnType<typeof makeBaubles>; bursts = new Bursts(); snow!: THREE.Points
  /** Where actors look when they address the visitor. */
  eyeTarget = new THREE.Vector3(); private clearing!: ReturnType<typeof makeClearing>; private key!: THREE.SpotLight; private mouthLight!: THREE.PointLight; private hemi!: THREE.HemisphereLight; private moonLight!: THREE.DirectionalLight; private peekT = 0; private v = new THREE.Vector3(); private spots: Spot[] = []; private hidden = { p: surface(tAtY(4.6), 0.86, 1.06), a: 0.86 }
  /** True while another act has taken the cast away. */
  borrowed = false; private odd = false; private skipped = 0
  constructor(private q: Quality, public post: Post, private renderer: THREE.WebGLRenderer) {}

  async build() {
    const { scene, q } = this; scene.fog = new THREE.FogExp2(U.fogColor.value, U.fogDensity.value)
    scene.add(makeSky(), makeTerrain(q.shadows, q.tier === 'mini' ? 84 : 170)); this.moon = makeMoon(); scene.add(this.moon.group); this.lights(); await breathe()
    scene.add(makeForest(q.forest)); this.snow = makeSnow(q.snow); scene.add(this.snow, this.bursts.points); await breathe()
    const bulbs = layGarland(q.bulbs); scene.add(makeFoliage(q, bulbs), makeGarland(bulbs)); await breathe()
    this.star = makeStar(); this.face = makeFace(); scene.add(this.star.group, this.face.group, makeWatchers()); this.baubles = makeBaubles(q.tier === 'mini' ? 40 : q.light ? 64 : 96); scene.add(this.baubles.group); await breathe()
    this.santa = new Santa(q.sculpt, q.fur); this.santa.group.position.set(-4.7, groundY(-4.7, 13), 13); this.santa.group.rotation.y = 0.24; scene.add(this.santa.group); await breathe()
    this.pignon = new Elf(ELVES.pignon, q.sculpt); this.vinaigrette = new Elf(ELVES.vinaigrette, q.sculpt); const h = this.vinaigrette.group; h.position.copy(this.hidden.p); h.rotation.y = this.hidden.a; h.scale.setScalar(0.95); this.vinaigrette.sit = 1; h.add(makeDesk()); scene.add(this.pignon.group, h); await breathe()
    const w = makeWorlds(); this.worlds = w.worlds; this.worldLight = w.light; scene.add(w.group); await breathe()
    this.clearing = makeClearing(); scene.add(this.clearing.group, makeLampPosts(q.light ? 7 : 11))
    new HDRLoader().load(`${import.meta.env.BASE_URL}tex/night.hdr`, t => { t.mapping = THREE.EquirectangularReflectionMapping; this.environment(t) }, undefined, () => console.warn('[noel] ciel HDR indisponible, reflets simplifiés'))
    this.environment(null); this.collect(); this.reset()
  }
  /** Reflections: the real night sky plus warm garland light, so glass and gold have something to say. */
  private environment(sky: THREE.Texture | null) {
    const s = new THREE.Scene(), pm = new THREE.PMREMGenerator(this.renderer), bg = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.MeshBasicMaterial(sky ? { map: sky, side: THREE.BackSide, color: new THREE.Color(0.55, 0.75, 1.25) } : { color: '#0f1c3a', side: THREE.BackSide })); s.add(bg)
    const add = (c: THREE.Color, x: number, y: number, z: number, r: number) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); s.add(m) }
    add(new THREE.Color(9, 11, 15), -14, 18, -26, 3); for (let i = 0; i < 22; i++) { const a = i * 2.4; add(new THREE.Color(9, 4.6, 1.2), Math.sin(a) * 20, -8 + i * 0.9, Math.cos(a) * 20, 0.55) } add(new THREE.Color(2.4, 3.4, 5.4), 22, 9, 16, 5)
    const old = this.scene.environment; this.scene.environment = pm.fromScene(s, 0.02).texture; this.scene.environmentIntensity = 0.42; old?.dispose(); pm.dispose()
  }
  private lights() {
    const s = this.scene; this.hemi = new THREE.HemisphereLight('#5b7fc8', '#0a1022', 0.4); s.add(this.hemi)
    const m = this.moonLight = new THREE.DirectionalLight('#a9c4ff', 1.7); m.position.copy(U.moonDir.value).multiplyScalar(50); m.target.position.set(0, 1, 12); if (this.q.shadows) { m.castShadow = true; m.shadow.mapSize.setScalar(this.q.shadowSize); Object.assign(m.shadow.camera, { left: -15, right: 15, top: 13, bottom: -13, near: 10, far: 95 }); m.shadow.bias = -0.0006; m.shadow.normalBias = 0.05 } s.add(m, m.target)
    this.mouthLight = new THREE.PointLight('#ff8b35', 10, 26, 1.5); this.mouthLight.position.set(0, 2.7, 10); s.add(this.mouthLight)
    // A stage light for the cast: warm, high, slightly theatrical.
    const k = this.key = new THREE.SpotLight('#ffcf9a', 60, 26, 0.52, 0.8, 1.6); k.position.set(2.6, 6.6, 21); k.target.position.set(-3.6, 1.9, 13); s.add(k, k.target)
  }
  private collect() {
    this.worlds.forEach((w, i) => this.spots.push({ id: `world${i}`, p: w.center, r: GLOBE_R })); this.baubles.pts.forEach((b, i) => this.spots.push({ id: `ball${i}`, p: b.at, r: b.r * 1.35 }))
    EYES.forEach((e, i) => this.spots.push({ id: `eye${i}`, p: surface(e.t, e.a, 0.95), r: e.r * 0.95 })); const P = this.santa.group.position
    this.spots.push({ id: 'santa', p: P.clone().setY(P.y + 1.4), r: 1.5 }, { id: 'santa', p: P.clone().add(new THREE.Vector3(0.1, 3, 0.3)), r: 0.8 }, { id: 'maw', p: new THREE.Vector3(0, 2.5, 7.4), r: 2.3 }, { id: 'elf', p: this.hidden.p.clone().add(new THREE.Vector3(0, 1.0, 0)), r: 0.8 }, { id: 'star', p: new THREE.Vector3(), r: 1.5 }, { id: 'moon', p: this.moon.group.position, r: 8 }, { id: 'pignon', p: new THREE.Vector3(), r: 0.7 })
  }
  starWorld() { return this.star.body.getWorldPosition(new THREE.Vector3()) }
  pick(ray: THREE.Ray): string | null {
    let best = Infinity, id: string | null = null
    for (const s of this.spots) { if (s.id === 'star') s.p.copy(this.starWorld()); if (s.id === 'pignon') s.p.copy(this.pignon.group.position).setY(this.pignon.group.position.y + 0.9)
      const d = ray.distanceToPoint(s.p); if (d > s.r) continue; const z = this.v.copy(s.p).sub(ray.origin).dot(ray.direction); if (z < 0 || z > best) continue
      if (s.id.startsWith('ball') && s.p.x * ray.direction.x + s.p.z * ray.direction.z > 0.5) continue // on the far side of the tree
      best = z; id = s.id }
    return id
  }
  burst(p: THREE.Vector3, n: number, color: string, speed: number) { this.bursts.emit(p, n, new THREE.Color(color).multiplyScalar(2.2), { speed, grav: 1.6, size: 0.09, life: 1.4 }) }
  dropSnow(n: number) { const c = new THREE.Color(0.62, 0.74, 0.98); for (let i = 0; i < n; i++) this.bursts.emit(surface(0.05 + Math.random() * 0.7, (Math.random() - 0.5) * 3, 1), 2, c, { speed: 0.5, grav: 6, size: 0.2, spread: 0.7, life: 2.2 }) }
  peek(v: boolean) { this.peekT = v ? 4.5 : 0 }
  /** Back to the first frame, so "again" really is again. */
  reset() { U.glow.value = 0.6; U.smile.value = 0; U.lift.value = 1; this.baubles.drift.lift = 0; U.sync.value = 0; U.maw.value = 0; U.eyes.value = 0; U.moon.value = this.moon.card.visible ? 0.62 : 1; this.pignon.group.visible = false; this.santa.mood = 'tired'; this.santa.gesture = 0; this.santa.target = this.eyeTarget }
  /** Places everyone where the film would have left them. */
  settle() { const P = this.santa.group.position, p = this.pignon; p.group.visible = true; p.group.position.set(P.x + 2.45, groundY(P.x + 2.45, P.z + 1), P.z + 1); p.group.rotation.y = -0.5; p.run = 0; p.target = this.eyeTarget; U.glow.value = 0.42 }

  update(dt: number, cam: THREE.Camera, mouse: THREE.Vector2, focus: number) {
    const t = U.time.value; this.eyeTarget.copy(cam.position); this.eyeTarget.x += mouse.x * 1.6; this.eyeTarget.y += mouse.y * 1.0
    U.shake.value *= Math.exp(-dt * 1.5); const near = cam.position.z < 40 && !this.borrowed; if (!this.borrowed) this.santa.group.visible = this.vinaigrette.group.visible = near; this.clearing.group.visible = !this.q.light || cam.position.z < 70
    if (near) { this.santa.update(dt); if (this.pignon.group.visible) this.pignon.update(dt) }
    this.peekT = Math.max(0, this.peekT - dt); const V = this.vinaigrette, hang = this.peekT > 0 ? 1 : 0, seen = (Math.sin(t * 0.37) > -0.2 ? 0.7 : 0.15); if (near && V.group.visible) { const k = damp(V.group.userData.k ?? 0, Math.max(hang, seen), 5, dt); V.group.userData.k = k; V.target = this.eyeTarget; const r = -0.75 + k * 1.0; V.group.rotation.z = Math.sin(t * 1.1) * 0.05; V.group.position.set(this.hidden.p.x + Math.sin(this.hidden.a) * r, this.hidden.p.y, this.hidden.p.z + Math.cos(this.hidden.a) * r); V.update(dt) }
    this.star.swing.rotation.set(Math.sin(t * 0.8) * 0.05, 0, Math.sin(t * 0.63) * 0.09 + U.shake.value * Math.sin(t * 9) * 0.3); this.star.body.rotation.y = Math.sin(t * 0.5) * 0.7
    this.skipped += dt; if (cam.position.z < 40 && (this.q.tier !== 'mini' || (this.odd = !this.odd))) { this.baubles.update(t, this.skipped); this.skipped = 0 }
    this.worlds.forEach((w, i) => { w.vel += -w.ang * 9 * dt; w.vel *= Math.exp(-dt * 1.2); w.ang += w.vel * dt; w.swing.rotation.z = w.ang * 0.4 + Math.sin(t * 0.9 + i) * 0.022 + U.shake.value * Math.sin(t * 8 + i) * 0.12; w.d.group.visible = cam.position.distanceToSquared(w.center) < (this.q.tier === 'mini' ? 330 : 1100) && this.v.copy(cam.position).sub(w.center).normalize().dot(w.out) > -0.3; if (w.d.group.visible && (focus < 0 || focus === i)) w.d.update(t + i * 7, dt, i === focus ? 1 : 0) })
    this.clearing.update(t); this.bursts.update(dt)
    const fl = 0.9 + 0.1 * Math.sin(t * 7.3) * Math.sin(t * 3.1), g = Math.min(1, U.glow.value); this.mouthLight.intensity = (7 + 42 * U.maw.value) * fl * (0.25 + 0.75 * g); this.key.intensity = 58 * (0.18 + 0.82 * g); this.hemi.intensity = 0.22 + 0.2 * U.moon.value; this.moonLight.intensity = 1.7 * U.moon.value; void this.face
  }
}

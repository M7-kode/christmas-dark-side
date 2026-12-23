import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clamp, damp, smooth } from '../core/shared'
import { std, tex } from '../world/materials'
import { makeParcel, scan, writing } from '../world/props'
import { taperTube } from '../world/forest'
import { blend, egg, sculpt } from '../characters/sculpt'
import { Eye, lock, mat } from '../characters/kit'
import type { Elf } from '../characters/elf'
import { HOLE } from './room'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), BELT = 1.3
export const MZ = -9.0
const path = new THREE.CatmullRomCurve3([V(-10.9, BELT, -5.6), V(-8.8, BELT, -7.4), V(-5.6, BELT, -8.8), V(-2.6, BELT, MZ), V(0, BELT, MZ), V(2.6, BELT, MZ), V(4.3, BELT, -8.7), V(5.2, BELT, -7.7)], false, 'centripetal')
/** Where on the line things go in as things, and come out as parcels. */
export const U_IN = 0.545, U_OUT = 0.735, U_END = 0.965
const N = 10
export type Kind = 'duck' | 'elf' | 'clock' | 'blocks' | 'horn'
const ORDER: Kind[] = ['duck', 'elf', 'clock', 'blocks', 'elf', 'horn', 'duck', 'elf', 'blocks', 'clock']
export interface Item { kind: Kind; u: number; g: THREE.Group; raw: THREE.Group; wrapped: THREE.Group; legs: THREE.Object3D[]; open: boolean; tint: string }

/** Pure: position on the belt, including the drop from the tube and the plunge into the pit. */
export function itemPose(u: number, out: THREE.Vector3) {
  path.getPointAt(clamp(u / U_END), out)
  if (u < 0.06) { const t = u / 0.06; out.y += 5.4 * Math.max(0, 1 - (t / 0.55) ** 2) + (t > 0.55 ? Math.abs(Math.sin((t - 0.55) / 0.45 * Math.PI * 1.5)) * 0.45 * (1 - t) * 2 : 0) }
  if (u > U_END) { const t = (u - U_END) / (1 - U_END); out.lerp(V(HOLE.x, 0, HOLE.z), Math.min(1, t * 1.15)); out.y = BELT + 0.9 * Math.sin(t * Math.PI) * (1 - t) - 2.4 * t * t }
  return out
}

/** Chain four: slats, rollers, a tube that drops toys, and whoever was standing too close. */
export class Line {
  group = new THREE.Group(); items: Item[] = []; speed = 1; run = 1; rider: Elf | null = null
  onSwallow: ((i: Item) => void) | null = null; onWrap: ((i: Item) => void) | null = null
  private slats: THREE.InstancedMesh; private off = 0; private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private p = V(0, 0, 0); private tan = V(0, 0, 0); private S = 74; private L = path.getLength()
  constructor() {
    const dark = std({ color: '#2a211d', roughness: 0.55, metalness: 0.5 }, { rim: 0.25 }), brass = mat.gold, g = this.group, side: THREE.BufferGeometry[] = [], legs: THREE.BufferGeometry[] = []
    const off = (d: number, y: number) => Array.from({ length: 30 }, (_, i) => { const u = i / 29, p = path.getPointAt(u), t = path.getTangentAt(u); return V(p.x - t.z * d, p.y + y, p.z + t.x * d) })
    for (const s of [-1, 1]) side.push(taperTube(off(s * 0.62, -0.02), () => 0.055, 70, 6), taperTube(off(s * 0.62, -0.30), () => 0.04, 70, 5))
    for (let i = 0; i < 15; i++) { const u = i / 14, p = path.getPointAt(u), t = path.getTangentAt(u); for (const s of [-1, 1]) { const c = new THREE.CylinderGeometry(0.05, 0.07, BELT, 6); c.translate(p.x - t.z * 0.62 * s, BELT / 2, p.z + t.x * 0.62 * s); legs.push(c) } }
    g.add(new THREE.Mesh(mergeGeometries(side)!, brass), new THREE.Mesh(mergeGeometries(legs)!, dark))
    this.slats = new THREE.InstancedMesh(new THREE.BoxGeometry(this.L / this.S * 0.86, 0.06, 1.1), std({ map: tex('weathered_brown_planks_col', 0.5, true), color: '#a5775a', roughness: 0.7 }, { rim: 0.15 }), this.S); this.slats.frustumCulled = false; this.slats.receiveShadow = true; g.add(this.slats)
    // The delivery tube.
    const a = path.getPointAt(0.03), tube = new THREE.Mesh(taperTube([V(a.x - 2.6, 9.6, a.z + 0.6), V(a.x - 0.9, 9.3, a.z + 0.2), V(a.x, 8.3, a.z), V(a.x, 6.6, a.z)], () => 0.62, 26, 18), std({ color: '#b8762e', metalness: 0.9, roughness: 0.32, envMapIntensity: 1.6, side: THREE.DoubleSide }, { rim: 0.4 })); g.add(tube)
    for (const y of [6.62, 7.7]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.07, 8, 26).rotateX(Math.PI / 2), brass); r.position.set(a.x, y, a.z); g.add(r) }
    const P = [['#8d1420', '#F5C76A'], ['#164B38', '#F4F5F8'], ['#1c3566', '#8DEBFF'], ['#c9b48a', '#C62939']].map(([x, y]) => [std({ color: x, roughness: 0.42 }, { rim: 0.4 }), std({ color: y, roughness: 0.28, metalness: 0.25 }, { rim: 0.4 }), x] as const)
    for (let i = 0; i < N; i++) this.items.push(this.make(ORDER[i], P[i % 4], i / N))
  }
  private make(kind: Kind, P: readonly [THREE.Material, THREE.Material, string], u: number): Item {
    const g = new THREE.Group(), raw = new THREE.Group(), legs: THREE.Object3D[] = [], elf = kind === 'elf', w = elf ? 0.82 : 0.78, wrapped = new THREE.Group(), box = makeParcel(w, elf ? 0.92 : 0.62, w, P[0], P[1]); wrapped.add(box)
    if (elf) { // whoever is in there is still running
      for (const s of [-1, 1]) { const l = new THREE.Group(); l.position.set(s * 0.17, 0.90, 0.18); const st: THREE.BufferGeometry[][] = [[], []]; for (let i = 0; i < 6; i++) st[i % 2].push(new THREE.CylinderGeometry(0.055, 0.055, 0.075, 9).translate(0, 0.04 + i * 0.075, 0)); l.add(new THREE.Mesh(mergeGeometries(st[0])!, mat.fur), new THREE.Mesh(mergeGeometries(st[1])!, std({ color: '#C62939', roughness: 0.7 })))
        const shoe = new THREE.Mesh(lock([[0, 0.46, -0.07], [0, 0.49, 0.06], [0, 0.48, 0.22], [0, 0.40, 0.34], [0, 0.31, 0.29]], t => 0.085 * (1 - t * 0.85), 12, 8), mat.leather); l.add(shoe); wrapped.add(l); legs.push(l) }
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42, 7), std({ color: '#dba27f', roughness: 0.5 }, { sss: 0.1 })); ear.position.set(w / 2 + 0.14, 0.55, 0.05); ear.rotation.z = -1.35; ear.scale.z = 0.4; wrapped.add(ear)
    } else if (kind === 'blocks') for (const [x, y, r, c, l] of [[-0.16, 0.16, 0.2, '#C62939', 'N'], [0.18, 0.16, -0.3, '#164B38', 'O'], [0, 0.48, 0.5, '#F5C76A', 'N']] as const) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.31, 0.31), std({ color: c, roughness: 0.5 }, { rim: 0.3 })), t = writing([[l, 380]], 0.28, 0.28, '#fff8e6'); t.position.z = 0.158; b.add(t); b.position.set(x, y, 0); b.rotation.y = r; raw.add(b) }
    else { const [n, s, y] = kind === 'duck' ? ['rubber_duck_toy', 2.6, 0] as const : kind === 'clock' ? ['alarm_clock_01', 4.2, 0] as const : ['Megaphone_01', 2.3, 0.05] as const; void scan(n, 0).then(m => { m.scale.setScalar(s); m.position.y = y; raw.add(m) }) }
    g.add(raw, wrapped); this.group.add(g); return { kind, u, g, raw, wrapped, legs, open: false, tint: P[2] }
  }
  at(i: Item) { return i.g.position.clone().add(V(0, 0.55, 0)) }
  clickable(i: Item) { return i.g.visible && !i.open && i.u > U_OUT + 0.02 && i.u < U_END + 0.015 }
  update(t: number, dt: number, rushed: number) {
    this.run = damp(this.run, this.speed, this.speed ? 2 : 1.4, dt); const v = this.run * (1 + rushed * 1.4), du = v * dt * 0.0235; this.off = (this.off + du * this.L / U_END) % (this.L / this.S)
    for (let i = 0; i < this.S; i++) { const u = clamp((i * this.L / this.S + this.off) / this.L, 0.0005, 0.9995); path.getPointAt(u, this.p); path.getTangentAt(u, this.tan); this.p.y -= 0.03; this.slats.setMatrixAt(i, this.M.compose(this.p, this.Q.setFromAxisAngle(V(0, 1, 0), Math.atan2(-this.tan.z, this.tan.x)), V(1, 1, 1))) } this.slats.instanceMatrix.needsUpdate = true
    let ride: Item | null = null
    for (const it of this.items) {
      const was = it.u; it.u += du; if (it.u >= 1) { it.u -= 1; it.open = false; this.onSwallow?.(it) } if (was < U_OUT && it.u >= U_OUT) this.onWrap?.(it)
      const inside = it.u > U_IN + 0.045 && it.u < U_OUT - 0.045, raw = it.u < (U_IN + U_OUT) / 2; it.g.visible = !inside && !it.open; it.raw.visible = raw && it.kind !== 'elf'; it.wrapped.visible = !raw
      itemPose(it.u, it.g.position); path.getTangentAt(clamp(it.u / U_END, 0, 1), this.tan); it.g.rotation.set(it.u > U_END ? (it.u - U_END) * 40 : 0, Math.atan2(-this.tan.z, this.tan.x) + (it.u > 0.7 ? 0.25 : -0.3), Math.sin(t * 7 + it.u * 90) * 0.012 * v)
      if (it.kind === 'elf') { if (raw && it.u > 0.05 && it.u < U_IN + 0.045 && (!ride || it.u > (ride as Item).u)) ride = it; it.legs.forEach((l, k) => { l.rotation.x = Math.sin(t * 12 + k * Math.PI + it.u * 40) * 0.6; l.rotation.z = Math.sin(t * 9 + k) * 0.14 }); if (!raw) it.wrapped.rotation.z = Math.sin(t * 11 + it.u * 50) * 0.035 }
    }
    if (this.rider) { const r = this.rider; r.group.visible = !!ride; if (ride) { r.group.position.copy((ride as Item).g.position); r.group.rotation.y = 0.35; r.run = 0.75 * this.run; r.flail = 0.8; r.mood = 'panic' } }
  }
}

/** The wrapper. It loves its job, which is the problem. */
export class Wrapper {
  group = new THREE.Group(); eyes: Eye[] = []; mood = 0; reach = 0; lit = 0; chew = 0; private jaw = new THREE.Group(); private body = new THREE.Group(); private arms: { sh: THREE.Group; el: THREE.Group; s: number }[] = []; private rolls: THREE.Mesh[] = []; private funnel = new THREE.Group(); private lamp: THREE.MeshStandardMaterial; readonly lever = new THREE.Group(); private guardM: THREE.Mesh; private look = new THREE.Vector2()
  leverAt = V(3.0, 2.35, -6.75)
  constructor(res: number) {
    const g = this.group, b = this.body; g.position.set(0, 0, MZ)
    const red = std({ color: '#a11422', roughness: 0.26, metalness: 0.15, envMapIntensity: 1.5 }, { rim: 0.55, rimColor: '#ff9a80' }), dark = std({ color: '#1b1614', roughness: 0.5, metalness: 0.4 }, { rim: 0.3 }), brass = mat.gold, cream = std({ color: '#e6d7b4', roughness: 0.4 }, { rim: 0.3 })
    const box = (x: number, y: number, z: number, hx: number, hy: number, hz: number, r: number) => { const a = Math.max(Math.abs(x) - hx, 0), c = Math.max(Math.abs(y) - hy, 0), d = Math.max(Math.abs(z) - hz, 0); return Math.hypot(a, c, d) - r }
    const hull = sculpt((x, y, z) => { let d = blend(box(x, y - 1.75, z, 1.75, 1.35, 0.95, 0.38), egg(0, 3.7, 0.05, 1.75, 1.35, 1.25)(x, y, z), 0.5); const tun = Math.hypot(Math.max(Math.abs(y - 1.95) - 0.42, 0), Math.max(Math.abs(z) - 0.44, 0)) - 0.16; d = Math.max(d, -tun); const m = Math.hypot(Math.max(Math.abs(x) - 0.95, 0), (y - 2.62) * 1.0) - 0.30; return Math.max(d, -Math.max(m, 0.75 - z)) }, [-2.35, -0.1, -1.6], [2.35, 5.3, 1.6], Math.round(68 * res)); const hm = new THREE.Mesh(hull, red); hm.castShadow = true; hm.receiveShadow = true; b.add(hm)
    const cav = new THREE.Mesh(new THREE.BoxGeometry(3.7, 1.75, 1.9), new THREE.MeshBasicMaterial({ color: '#140503', side: THREE.BackSide })); cav.position.set(0, 2.15, 0); b.add(cav); const furnace = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.35, 0.05) })); furnace.position.set(0, 2.6, 0.70); b.add(furnace)
    // Brass bands and rivets
    for (const y of [0.55, 3.18]) { const c = new THREE.CatmullRomCurve3([[-2.05, 1.2], [0, 1.42], [2.05, 1.2], [2.2, 0], [2.05, -1.2], [0, -1.4], [-2.05, -1.2], [-2.2, 0]].map(([x, z]) => V(x * (y > 1 ? 0.965 : 1), y, z * (y > 1 ? 0.99 : 1))), true); b.add(new THREE.Mesh(new THREE.TubeGeometry(c, 60, 0.075, 7, true), brass)) }
    const rv = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), brass, 26), M = new THREE.Matrix4(); for (let i = 0; i < 26; i++) { const r = i % 13, x = (r / 12 - 0.5) * 3.5; rv.setMatrixAt(i, M.makeTranslation(x, i < 13 ? 0.95 : 2.98, 1.345 + (i < 13 ? 0 : -0.02))) } b.add(rv)
    // Teeth: two rows of brass combs, the lower one chews
    const comb = (n: number, flip: number) => { const l: THREE.BufferGeometry[] = []; for (let i = 0; i < n; i++) { const c = new THREE.ConeGeometry(0.095, 0.30, 5); if (flip < 0) c.rotateX(Math.PI); c.translate((i / (n - 1) - 0.5) * 2.1, 0, 0); l.push(c) } return new THREE.Mesh(mergeGeometries(l)!, cream) }
    const up = comb(11, -1), lo = comb(10, 1); up.position.set(0, 2.80, 1.28); lo.position.set(0, 0, 0); this.jaw.position.set(0, 2.38, 1.30); this.jaw.add(lo); const lipM = new THREE.Mesh(taperTube([V(-1.25, 0.1, -0.02), V(-0.9, -0.14, 0.08), V(0, -0.20, 0.12), V(0.9, -0.14, 0.08), V(1.25, 0.1, -0.02)], () => 0.085, 24, 8), brass); this.jaw.add(lipM); b.add(up, this.jaw)
    for (const s of [-1, 1]) {
      const e = new Eye(0.56, s < 0 ? '#F5C76A' : '#8DEBFF', red, 0.2); e.group.position.set(s * 0.74, 3.98, 1.02); if (s > 0) e.group.scale.setScalar(0.82); this.eyes.push(e); b.add(e.group); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.60, 0.075, 10, 34), brass); rim.position.set(s * 0.74, 3.98, 1.04); if (s > 0) rim.scale.setScalar(0.82); b.add(rim)
      // rubber strips at the mouths of the tunnel
      for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.85).translate(0, -0.42, 0), new THREE.MeshStandardMaterial({ color: '#241c1a', roughness: 0.8, side: THREE.DoubleSide })); f.position.set(s * 2.14, 2.5, -0.44 + i * 0.176); f.rotation.y = Math.PI / 2; f.name = 'flap'; b.add(f) }
      // arms
      const sh = new THREE.Group(), el = new THREE.Group(); sh.position.set(s * 1.95, 3.35, 0.85); el.position.y = -1.35; sh.add(new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), brass), new THREE.Mesh(taperTube([V(0, 0, 0), V(0.05 * s, -0.7, 0), V(0, -1.35, 0)], t => 0.13 + 0.025 * Math.sin(t * 60), 26, 9), dark), el); el.add(new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), brass), new THREE.Mesh(taperTube([V(0, 0, 0), V(0, -0.6, 0.03), V(0, -1.15, 0)], t => 0.115 + 0.022 * Math.sin(t * 54), 24, 9), dark))
      for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(taperTube([V(0, -1.1, 0), V(Math.sin(i * 2.1) * 0.24, -1.28, Math.cos(i * 2.1) * 0.24), V(Math.sin(i * 2.1) * 0.10, -1.55, Math.cos(i * 2.1) * 0.10)], t => 0.075 * (1 - t * 0.6), 8, 7), brass); el.add(f) }
      b.add(sh); this.arms.push({ sh, el, s })
    }
    // Paper rolls on the head, like curlers
    const paper = (a: string, c: string) => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d')!; x.fillStyle = a; x.fillRect(0, 0, 64, 64); x.fillStyle = c; for (let i = 0; i < 4; i++) x.fillRect(0, i * 16, 64, 7); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); return std({ map: t, roughness: 0.5 }, { rim: 0.3 }) }
    for (const [x, y, z, r, a, c] of [[-0.75, 5.18, 0.05, 0.34, '#C62939', '#f4ecd8'], [0.35, 5.38, -0.1, 0.28, '#164B38', '#F5C76A'], [-0.1, 5.0, 0.72, 0.22, '#1c3566', '#8DEBFF']] as const) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.5, 22).rotateZ(Math.PI / 2), paper(a, c)); m.position.set(x, y, z); b.add(m); this.rolls.push(m) }
    const fun = new THREE.Mesh(new THREE.LatheGeometry([[0.2, 0], [0.22, 0.8], [0.18, 1.3], [0.42, 1.75], [0.38, 1.78], [0.14, 1.3]].map(p => new THREE.Vector2(p[0], p[1])), 22), brass); this.funnel.position.set(1.35, 4.55, -0.35); this.funnel.rotation.z = -0.22; this.funnel.add(fun); b.add(this.funnel)
    const plate = writing([['L’Emballeuse', 92], ['ne s’arrête jamais', 50]], 2.1, 0.62, '#F5C76A'); plate.position.set(0, 1.42, 1.345); b.add(plate)
    g.add(b)
    // The stop lever nobody remembers installing: its own pedestal, in front of the belt.
    const L = this.lever; L.position.set(3.0, 0, 2.25); const col = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.42, 1.7, 20), dark), head = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.40, 0.24, 24), brass); col.position.y = 0.85; head.position.y = 1.78; this.lamp = new THREE.MeshStandardMaterial({ color: '#c4101c', roughness: 0.15, emissive: '#ff1420', emissiveIntensity: 0 })
    const stick = new THREE.Group(); stick.name = 'stick'; stick.position.y = 1.88; const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.62, 10), brass), knob = new THREE.Mesh(new THREE.SphereGeometry(0.17, 22, 16), this.lamp); rod.position.y = 0.3; knob.position.y = 0.66; stick.add(rod, knob); stick.rotation.x = -0.5
    this.guardM = new THREE.Mesh(new THREE.SphereGeometry(0.62, 26, 16, 0, 6.2832, 0, 1.75), new THREE.MeshPhysicalMaterial({ color: '#cfe6f5', transparent: true, opacity: 0.22, roughness: 0.04, metalness: 0, envMapIntensity: 2.2, depthWrite: false })); this.guardM.position.y = 2.22; this.guardM.scale.y = 1.35
    const lab = new THREE.Group(), lt = writing([['Arrêt', 210], ['(décoratif)', 92]], 0.86, 0.5, '#f4ecd8'); lt.position.z = 0.035; lab.add(new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.58, 0.05), red), lt); lab.position.set(0, 1.18, 0.46); lab.rotation.x = -0.07; L.add(col, head, stick, this.guardM, lab); g.add(L)
  }
  /** 0..1: raises the glass and lights the knob. */
  arm(k: number) { this.lit = k }
  private lid = 0
  update(t: number, dt: number, run: number, gaze: THREE.Vector2) {
    const w = t * 5.2; this.body.position.y = Math.abs(Math.sin(w)) * 0.035 * run; this.body.scale.set(1 + Math.sin(w * 2) * 0.006 * run, 1 - Math.sin(w * 2) * 0.012 * run, 1); this.body.rotation.z = Math.sin(w) * 0.007 * run
    this.chew = Math.max(0, this.chew - dt * 0.9); this.jaw.position.y = 2.38 - Math.abs(Math.sin(t * 11)) * (0.05 * run + 0.20 * this.chew) - this.reach * 0.18
    this.rolls.forEach((r, i) => { r.rotation.x += dt * run * (3 + i) }); this.funnel.rotation.z = -0.22 + Math.sin(w) * 0.05 * run; this.funnel.scale.y = 1 + Math.sin(w * 2) * 0.05 * run
    this.look.lerp(gaze, 1 - Math.exp(-4 * dt)); const asleep = run < 0.1 && !this.reach ? 1 : 0; this.lid = damp(this.lid, asleep ? 0.92 : 0.24 + this.chew * 0.3 - this.reach * 0.22, 3, dt); const bl = Math.sin(t * 0.7) > 0.985 ? 1 : 0
    this.eyes.forEach((e, i) => { e.gaze(this.look.x * 0.5 + (i ? -0.05 : 0.05), this.look.y * 0.35 - 0.12); e.lids(Math.max(this.lid, bl), 0.18, (i ? -1 : 1) * (0.12 - this.reach * 0.45)) })
    this.arms.forEach(({ sh, el, s }) => { const k = this.reach; sh.rotation.set(-0.35 - 1.1 * k + Math.sin(w + s) * 0.22 * run * (1 - k), 0, s * (0.42 + 0.35 * k + Math.sin(w * 0.5 + s) * 0.10 * run)); el.rotation.set(-1.0 + 0.55 * k + Math.sin(w + s * 2) * 0.45 * run * (1 - k), 0, -s * (0.55 + 0.15 * k)) })
    this.group.children[0].children.forEach(c => { if (c.name === 'flap') c.rotation.z = Math.sin(t * 6 + c.position.z * 9) * 0.10 * run })
    this.guardM.position.y = 2.22 + smooth(0, 1, this.lit) * 1.3; (this.guardM.material as THREE.MeshPhysicalMaterial).opacity = 0.22 * (1 - this.lit); this.guardM.visible = this.lit < 0.98; this.lamp.emissiveIntensity = this.lit * (2.4 + 2 * Math.sin(t * 5))
  }
}

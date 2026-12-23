import * as THREE from 'three'
import { std, tex } from '../world/materials'
import { ball, blend, bone, carve, egg, mirror, sculpt } from './sculpt'
import { cloth, Eye, furRing, lock, mat, merge, Performer } from './kit'

export interface ElfLook { coat: string; trim: string; skin: string; iris: string; hat: 'tall' | 'flop'; nose: number; ears: number; eye: number; size?: [number, number]; extra?: 'tie' | 'glasses' | 'spring' }
export const ELVES: Record<'pignon' | 'vinaigrette' | 'edredon' | 'preavis' | 'ressort' | 'etiquette', ElfLook> = {
  pignon:      { coat: '#1f6b4a', trim: '#F5C76A', skin: '#dba27f', iris: '#8DEBFF', hat: 'tall', nose: 0.20, ears: 1.15, eye: 0.135 },
  vinaigrette: { coat: '#3d2a5c', trim: '#C62939', skin: '#a9744f', iris: '#9fd84a', hat: 'flop', nose: 0.13, ears: 0.9, eye: 0.115 },
  edredon:     { coat: '#2b4c86', trim: '#F4F5F8', skin: '#e2b39a', iris: '#7a5a3a', hat: 'flop', nose: 0.16, ears: 1.3, eye: 0.11 },
  preavis:     { coat: '#4d5563', trim: '#8d93a3', skin: '#c9b09c', iris: '#6f7f95', hat: 'flop', nose: 0.27, ears: 0.8, eye: 0.12, size: [0.86, 1.18], extra: 'tie' },
  ressort:     { coat: '#c4461f', trim: '#F5C76A', skin: '#e0a57c', iris: '#F5C76A', hat: 'tall', nose: 0.12, ears: 1.45, eye: 0.15, size: [0.9, 0.84], extra: 'spring' },
  etiquette:   { coat: '#a8405f', trim: '#F4F5F8', skin: '#8a5a3c', iris: '#8DEBFF', hat: 'tall', nose: 0.15, ears: 1.0, eye: 0.13, size: [1.14, 0.95], extra: 'glasses' },
}

export class Elf extends Performer {
  private mouthM: THREE.Mesh; private teeth: THREE.Mesh; private brows: THREE.Mesh[] = []; private ears: THREE.Group[] = []; private hat = new THREE.Group()
  readonly arms: THREE.Group[] = []; readonly legs: THREE.Group[] = []; body = new THREE.Group()
  /** Running amount 0..1; flail 0..1 waves the arms about. */
  run = 0; flail = 0; sit = 0
  constructor(k: ElfLook, res = 1) {
    super(); this.headFollow = 0.75
    const felt = std({ color: k.coat, roughness: 0.9, normalMap: tex('knitted_fleece_nor', 2), side: THREE.DoubleSide }, { rim: 0.7 })
    const trim = std({ color: k.trim, roughness: 0.7 }, { rim: 0.4 }), dark = mat.leather
    const base = new THREE.Color(k.skin), red = new THREE.Color('#c9483f')
    const skin = std({ vertexColors: true, roughness: 0.5 }, { rim: 0.35, rimColor: '#ffc9b0', sss: 0.06 }), lid = std({ color: base.clone().lerp(red, 0.22), roughness: 0.55 }, { sss: 0.15 })

    const coat = new THREE.Mesh(cloth([[0.36, 0.42], [0.33, 0.6], [0.23, 0.82], [0.15, 0.98], [0.07, 1.02]], 7, 0.12, { seg: 48 }), felt); coat.castShadow = true
    const collar = new THREE.Mesh(merge(Array.from({ length: 9 }, (_, i) => new THREE.ConeGeometry(0.09, 0.2, 4).rotateX(Math.PI - 0.75).translate(0, 0.93, 0.19).rotateY(i / 9 * 6.283))), trim)
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.032, 8, 30), dark); belt.rotation.x = Math.PI / 2; belt.position.y = 0.66
    const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 6, 4), mat.gold); buckle.rotation.z = Math.PI / 4; buckle.position.set(0, 0.66, 0.325)
    this.body.add(coat, collar, belt, buckle)

    const e = k.eye, skull = mirror((x, y, z) => {
      let d = egg(0, 0, 0, 0.30, 0.275, 0.27)(x, y, z); d = blend(d, egg(0, -0.17, 0.05, 0.16, 0.13, 0.15)(x, y, z), 0.12); d = blend(d, ball(0.17, -0.07, 0.15, 0.10)(x, y, z), 0.09)
      return carve(d, ball(0.115, 0.045, 0.30, e * 0.98)(x, y, z), 0.05) })
    const head = (x: number, y: number, z: number) => blend(skull(x, y, z), blend(bone([0, 0.0, 0.24], [0, -0.03, 0.27 + k.nose * 0.7], 0.045, 0.05)(x, y, z), ball(0, -0.035, 0.27 + k.nose, 0.062)(x, y, z), 0.05), 0.06)
    const hm = new THREE.Mesh(sculpt(head, [-0.4, -0.38, -0.34], [0.4, 0.36, 0.62], Math.round(52 * res), (x, y, z, c) => { const a = Math.abs(x), n = Math.exp(-(x * x + (y + 0.035) ** 2 + (z - 0.27 - k.nose) ** 2) * 150), ck = Math.exp(-((a - 0.19) ** 2 + (y + 0.08) ** 2) * 90) * (z > 0.08 ? 1 : 0); c.copy(base).lerp(red, Math.min(0.75, n * 0.8 + ck * 0.55)) }), skin); hm.castShadow = true
    this.head.add(hm); this.head.position.set(0, 1.27, 0.03); this.head.scale.setScalar(1.12)
    for (const s of [-1, 1]) {
      const eye = new Eye(e, k.iris, lid, 0.2); eye.group.position.set(s * 0.115, 0.045, 0.185); this.eyes.push(eye); this.head.add(eye.group)
      const ear = new THREE.Group(), L = 0.42 * k.ears
      const eg = sculpt((x, y, z) => { const d = bone([0, 0, 0], [L, 0.13, -0.05], 0.10, 0.004)(x, y, z * 2.1) / 1.5; return carve(d, bone([0.05, 0.0, 0.055], [L * 0.7, 0.09, 0.02], 0.052, 0.004)(x, y, z), 0.03) }, [-0.12, -0.14, -0.12], [L + 0.06, 0.26, 0.12], 34, (x, _y, _z, c) => { c.copy(base).lerp(red, Math.min(0.6, x / L * 0.6)) })
      const em = new THREE.Mesh(eg, skin); if (s < 0) { em.rotation.y = Math.PI; em.scale.z = -1 } ear.add(em); ear.position.set(s * 0.26, 0.0, -0.01); this.ears.push(ear); this.head.add(ear)
      const b = new THREE.Mesh(lock([[-0.07, 0, 0], [0, 0.018, 0.012], [0.075, -0.004, -0.008]], t => 0.02 * Math.sin(Math.PI * (0.1 + t * 0.85)), 6, 6), std({ color: '#4a2c1a', roughness: 0.9 })); b.position.set(s * 0.115, 0.045 + e * 1.12, 0.285); this.brows.push(b); this.head.add(b)
      const arm = new THREE.Group(); arm.position.set(s * 0.17, 0.9, 0)
      const sl = new THREE.Mesh(sculpt((x, y, z) => bone([0, 0, 0], [0, -0.36, 0], 0.06, 0.085)(x, y, z), [-0.14, -0.5, -0.14], [0.14, 0.12, 0.14], 18), felt), hd = new THREE.Mesh(sculpt((x, y, z) => blend(egg(0, -0.05, 0, 0.055, 0.07, 0.04)(x, y, z), bone([s * -0.03, -0.02, 0.02], [s * -0.08, -0.06, 0.03], 0.02)(x, y, z), 0.03), [-0.13, -0.15, -0.08], [0.13, 0.05, 0.08], 18), std({ color: k.skin, roughness: 0.55 }, { sss: 0.2 })); hd.position.y = -0.44
      const cf = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 6, 16), trim); cf.rotation.x = Math.PI / 2; cf.position.y = -0.38; arm.add(sl, hd, cf); this.arms.push(arm); this.body.add(arm)
      const leg = new THREE.Group(); leg.position.set(s * 0.11, 0.48, 0)
      for (const k of [0, 1]) leg.add(new THREE.Mesh(merge([0, 1, 2].map(i => new THREE.CylinderGeometry(0.05, 0.05, 0.066, 10).translate(0, -0.03 - (i * 2 + k) * 0.066, 0))), k ? trim : mat.fur))
      const shoe = new THREE.Mesh(lock([[0, -0.40, -0.06], [0, -0.42, 0.06], [0, -0.42, 0.20], [0, -0.34, 0.31], [0, -0.25, 0.27], [0, -0.27, 0.22]], t => 0.078 * (1 - t * 0.86), 16, 10), dark); leg.add(shoe); this.legs.push(leg); this.body.add(leg)
    }
    this.mouthM = new THREE.Mesh(new THREE.SphereGeometry(0.085, 18, 12), mat.mouth); this.mouthM.position.set(0, -0.165, 0.178); this.head.add(this.mouthM)
    this.teeth = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.036, 0.016), mat.tooth); this.teeth.position.set(0, -0.137, 0.232); this.head.add(this.teeth)

    const hp = k.hat === 'tall' ? [[0, 0.1, -0.03], [0, 0.4, -0.07], [0.05, 0.72, -0.08], [-0.03, 1.0, -0.05], [0.10, 1.2, 0.02]] : [[0, 0.1, -0.03], [0, 0.36, -0.07], [0.12, 0.56, -0.1], [0.34, 0.54, -0.08], [0.46, 0.30, -0.02]]
    const hc = lock(hp, t => 0.29 * Math.pow(1 - t, 0.8) + 0.02, 22, 18); hc.deleteAttribute('color'); const hatM = new THREE.Mesh(hc, felt); hatM.castShadow = true
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), mat.gold), end = hp[hp.length - 1]; bell.position.set(end[0], end[1] - 0.03, end[2]); const brim = furRing(0.275, 0.05, Math.round(150 * res), 0.055); brim.position.y = 0.155; brim.rotation.x = -0.14
    this.hat.add(hatM, bell, brim); this.head.add(this.hat); this.body.add(this.head); this.group.add(this.body)
    if (k.size) this.body.scale.set(k.size[0], k.size[1], k.size[0])
    if (k.extra === 'tie') { const t = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.34, 4), std({ color: '#C62939', roughness: 0.6 })); t.scale.z = 0.35; t.position.set(0, 0.76, 0.30); t.rotation.x = -0.32; this.body.add(t) }
    if (k.extra === 'glasses') for (const s of [-1, 1]) { const g = new THREE.Mesh(new THREE.TorusGeometry(e * 1.05, 0.014, 8, 26), mat.gold); g.position.set(s * 0.125, 0.04, 0.325); g.rotation.y = s * 0.12; this.head.add(g) }
    if (k.extra === 'spring') for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => new THREE.Vector3(Math.cos(i * 0.9) * 0.07 + s * 0.11, -0.02 + i * 0.004, Math.sin(i * 0.9) * 0.07 + 0.05))), 90, 0.012, 5), mat.gold); this.body.add(c) }
    this.pose(this.f, 0)
  }
  protected pose(f: { brow: number; tilt: number; smile: number; jitter: number }, open: number) {
    const t = this.t, w = t * 13
    this.mouthM.scale.set(0.95 - open * 0.25 + f.jitter * 0.1, 0.10 + open * 1.0 + f.jitter * 0.30, 0.55); this.teeth.position.y = -0.142 + 0.02 * open; this.teeth.visible = open > 0.12 || f.jitter > 0.5
    this.brows.forEach((b, i) => { const s = i ? 1 : -1; b.rotation.z = -s * f.tilt * 0.8; b.position.y = 0.045 + this.eyes[0].r * 1.12 + f.brow * 0.035 })
    this.ears.forEach((e, i) => { const s = i ? 1 : -1; e.rotation.z = s * (f.brow * 0.25 - 0.12 + Math.sin(t * 2.3 + i) * 0.03 + Math.sin(t * 27) * 0.06 * f.jitter); e.rotation.y = -s * 0.25 })
    this.hat.rotation.z = Math.sin(t * 1.4) * 0.03 + Math.sin(w) * 0.05 * this.run
    this.body.position.y = Math.abs(Math.sin(w)) * 0.13 * this.run + Math.sin(t * 2) * 0.004; this.body.rotation.x = 0.16 * this.run; this.body.rotation.z = Math.sin(w) * 0.07 * this.run
    this.legs.forEach((l, i) => { l.rotation.x = Math.sin(w + i * Math.PI) * 0.95 * this.run - this.sit * (1.35 + Math.sin(t * 1.6 + i * 2) * 0.12) })
    this.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.set(-0.15 - this.sit * (0.75 + Math.sin(t * 17 + i * 2) * 0.05) + Math.sin(w + (i + 1) * Math.PI) * 1.0 * this.run - this.flail * 2.35 + Math.sin(t * 15 + i * 2) * 0.35 * this.flail, 0, s * (0.28 + this.flail * 0.35 + Math.sin(t * 13 + i) * 0.25 * this.flail)) })
  }
}

import * as THREE from 'three'
import { rng } from '../core/shared'
import { std, tex } from '../world/materials'
import { ball, blend, bone, carve, egg, mirror, sculpt } from './sculpt'
import { cloth, Eye, fur, furRing, lock, mat, merge, Performer } from './kit'

/** Shaped like a tired mountain: enormous coat, narrow shoulders, no neck, a face that has seen every list. */
export class Santa extends Performer {
  private jaw = new THREE.Group(); private brows: THREE.Group[] = []; private stache: THREE.Group[] = []; private cavity: THREE.Mesh; private hat = new THREE.Group()
  private torso = new THREE.Group(); readonly armR: THREE.Group; readonly armL: THREE.Group; private elbowR: THREE.Group; private elbowL: THREE.Group; readonly hand = new THREE.Group()
  /** 0 rest, 1 gesture (open palm), used by the director. */
  gesture = 0; /** How fast the arm follows. */ quick = 4; private g = 0

  constructor(res = 1, furK = 1) {
    super(); const R = rng(2412); this.headFollow = 0.5
    const velvet = std({ color: '#a3101f', roughness: 0.78, normalMap: tex('velour_velvet_nor', 1.6), normalScale: new THREE.Vector2(0.9, 0.9), side: THREE.DoubleSide }, { rim: 0.75, rimColor: '#ff7a86', sss: 0.10 })
    const white = std({ vertexColors: true, color: '#f1f3f8', roughness: 0.85 }, { rim: 0.6 })
    const skin = std({ vertexColors: true, roughness: 0.52, envMapIntensity: 0.7 }, { rim: 0.35, rimColor: '#ffc9b0', sss: 0.07 })
    const lid = std({ color: '#c07f72', roughness: 0.55 }, { rim: 0.2, sss: 0.15 })
    const n = (k: number) => Math.round(k * furK)

    const coat = new THREE.Mesh(cloth([[1.34, 0.28], [1.42, 0.62], [1.36, 1.15], [1.16, 1.75], [0.86, 2.25], [0.52, 2.62], [0.2, 2.72]], 11, 0.075), velvet); coat.castShadow = true
    const hem = furRing(1.36, 0.17, n(620), 0.15, 0.05); hem.position.y = 0.32
    const strip = fur(n(330), 0.12, (a, b, p, nn) => { const y = 0.4 + a * 1.75, r = 1.42 - Math.pow(Math.max(0, y - 0.7) / 1.9, 1.7) * 0.72; p.set((b - 0.5) * 0.30, y, r); nn.set((b - 0.5) * 1.2, 0, 1) })
    const belt = new THREE.Mesh(cloth([[1.33, 1.13], [1.40, 1.16], [1.385, 1.3], [1.35, 1.42], [1.26, 1.44]], 1, 0), mat.leather)
    const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 4), mat.gold); buckle.geometry.rotateZ(Math.PI / 4); buckle.position.set(0, 1.29, 1.42); buckle.scale.set(1.15, 1, 1)
    const boots = [-1, 1].map(s => { const b = new THREE.Mesh(sculpt((x, y, z) => blend(bone([0, 0.35, 0], [0, 0.1, 0], 0.17)(x, y, z), egg(0, 0.09, 0.2, 0.2, 0.15, 0.34)(x, y, z), 0.12), [-0.3, -0.08, -0.3], [0.3, 0.6, 0.6], 26), mat.leather); b.position.set(s * 0.46, 0, 0.75); b.rotation.y = s * 0.3; return b })
    this.torso.add(coat, hem, strip, belt, buckle); this.group.add(this.torso, ...boots)

    // Head
    const sock = ball(0.185, 0.10, 0.52, 0.135), bag = egg(0.19, -0.055, 0.435, 0.105, 0.05, 0.06), cheek = ball(0.255, -0.115, 0.33, 0.185), ear = egg(0.51, 0.0, -0.02, 0.07, 0.14, 0.10)
    const half = mirror((x, y, z) => { let d = egg(0, 0, 0, 0.49, 0.55, 0.47)(x, y, z); d = blend(d, cheek(x, y, z), 0.14); d = blend(d, bone([0, 0.205, 0.45], [0.30, 0.225, 0.36], 0.075, 0.055)(x, y, z), 0.12); d = blend(d, ear(x, y, z), 0.05); d = carve(d, sock(x, y, z), 0.09); return blend(d, bag(x, y, z), 0.05) })
    const nose = (x: number, y: number, z: number) => blend(ball(0, -0.055, 0.60, 0.135)(x, y, z), Math.min(ball(0.10, -0.085, 0.545, 0.068)(Math.abs(x), y, z)), 0.07)
    const head: (x: number, y: number, z: number) => number = (x, y, z) => blend(half(x, y, z), blend(nose(x, y, z), bone([0, 0.17, 0.46], [0, 0.0, 0.56], 0.062, 0.085)(x, y, z), 0.09), 0.09)
    const cSkin = new THREE.Color('#dba088'), cRed = new THREE.Color('#cf3f3b'), cBag = new THREE.Color('#8d5670')
    const hg = sculpt(head, [-0.68, -0.68, -0.6], [0.68, 0.68, 0.8], Math.round(62 * res), (x, y, z, c) => {
      const a = Math.abs(x), nz = Math.exp(-(x * x + (y + 0.055) ** 2 + (z - 0.64) ** 2) * 34), ck = Math.exp(-((a - 0.29) ** 2 + (y + 0.12) ** 2) * 26) * (z > 0.2 ? 1 : 0), bg = Math.exp(-((a - 0.19) ** 2 * 60 + (y + 0.045) ** 2 * 260)) * (z > 0.3 ? 1 : 0)
      c.copy(cSkin).lerp(cRed, Math.min(0.62, nz * 0.75 + ck * 0.42)).lerp(cBag, bg * 0.72)
    })
    const skull = new THREE.Mesh(hg, skin); skull.castShadow = true; this.head.position.set(0, 2.98, 0.28); this.head.scale.setScalar(1.14); this.head.add(skull)
    for (const s of [-1, 1]) {
      const e = new Eye(0.112, '#5f8fae', lid); e.group.position.set(s * 0.185, 0.095, 0.40); this.eyes.push(e); this.head.add(e.group)
      const b = new THREE.Group(); b.position.set(s * 0.20, 0.255, 0.475)
      b.add(new THREE.Mesh(merge(Array.from({ length: 15 }, (_, i) => { const u = i / 14 - 0.4, o = (R() - 0.5) * 0.02; return lock([[s * (u * 0.26 - 0.03), o, 0.0], [s * (u * 0.30 + 0.05), 0.055 + o, 0.05], [s * (u * 0.34 + 0.13), 0.06 - i * 0.004 + o, 0.03]], t => 0.030 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2)) + 0.002, 7, 6) })), white)); this.brows.push(b); this.head.add(b)
      const m = new THREE.Group(); m.position.set(0, -0.185, 0.545)
      m.add(new THREE.Mesh(merge(Array.from({ length: 11 }, (_, i) => { const k = i / 10; return lock([[s * 0.01, 0.0 - k * 0.03, 0.03 - k * 0.03], [s * (0.14 + k * 0.03), -0.02 - k * 0.09, 0.05 - k * 0.02], [s * 0.32, -0.10 - k * 0.12, -0.04], [s * (0.47 - k * 0.05), -0.07 - k * 0.15, -0.15], [s * (0.54 - k * 0.08), 0.03 - k * 0.15, -0.17]], t => (0.050 - k * 0.006) * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.18)), 0.8) + 0.003, 14, 8) })), white)); this.stache.push(m); this.head.add(m)
    }
    this.cavity = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 12), mat.mouth); this.cavity.position.set(0, -0.31, 0.44); this.head.add(this.cavity)
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.026, 8, 16, Math.PI), std({ color: '#c47a70', roughness: 0.4 }, { sss: 0.2 })); lip.rotation.z = Math.PI; lip.position.set(0, -0.335, 0.52); this.jaw.add(lip)
    const locks: THREE.BufferGeometry[] = [], N = 105
    for (let i = 0; i < N; i++) { // three layers, short ones on top so the beard reads as volume
      const layer = i % 3, a = ((i + 0.5) / N * 2 - 1) * 1.75 + (R() - 0.5) * 0.12, s = Math.sin(a), c = Math.max(0, Math.cos(a)), L = (1.5 - layer * 0.36) * (0.45 + 0.55 * c) + R() * 0.12, out = 0.40 + c * 0.42 - layer * 0.02, sw = (R() - 0.5) * 0.34
      const y0 = -0.06 - c * 0.36, x0 = s * 0.47, z0 = 0.06 + c * 0.42
      locks.push(lock([[x0, y0, z0], [s * 0.60, y0 - L * 0.22, z0 + 0.13 + layer * 0.05], [s * 0.60 + sw * 0.4, y0 - L * 0.55, out + 0.02 + layer * 0.05], [s * 0.42 + sw, y0 - L * 0.88, out + 0.06], [s * 0.30 + sw * 1.7, y0 - L, out + 0.17]], t => 0.088 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)), 0.75) + 0.003, 14, 8))
    }
    const beard = new THREE.Mesh(merge(locks), white); beard.castShadow = true; this.jaw.add(beard); this.head.add(this.jaw)
    const back = new THREE.Mesh(merge(Array.from({ length: 16 }, (_, i) => { const a = 1.7 + i / 15 * 2.9, s = Math.sin(a), c = Math.cos(a); return lock([[s * 0.42, 0.2, c * 0.40], [s * 0.55, -0.1, c * 0.52], [s * 0.60, -0.42, c * 0.58], [s * 0.70, -0.5, c * 0.68]], t => 0.12 * (1 - t * 0.8), 8, 6) })), white); this.head.add(back)

    // Hat, folded over by its own weight
    const hp = [[0, 0.20, -0.04], [0, 0.55, -0.08], [-0.05, 0.92, -0.14], [-0.26, 1.18, -0.14], [-0.55, 1.12, -0.04], [-0.72, 0.84, 0.06]]
    const cone = lock(hp, t => 0.535 * Math.pow(1 - t, 0.72) + 0.06 + 0.018 * Math.sin(t * 34), 30, 24); cone.deleteAttribute('color'); (cone.attributes.uv as THREE.BufferAttribute).array.forEach((v, i, arr) => { (arr as Float32Array)[i] = v * 2.4 })
    const hatM = new THREE.Mesh(cone, velvet); hatM.castShadow = true
    const pom = fur(n(200), 0.15, (a, b, p, nn) => { const y = 1 - 2 * a, r = Math.sqrt(1 - y * y), u = b * 6.283 + a * 40; nn.set(Math.cos(u) * r, y, Math.sin(u) * r); p.copy(nn).multiplyScalar(0.12) }); pom.position.set(-0.74, 0.74, 0.08)
    const brim = furRing(0.49, 0.105, n(420), 0.115); brim.position.set(0, 0.36, -0.01); brim.rotation.x = -0.16; brim.scale.set(1.04, 1, 1.0)
    this.hat.add(hatM, pom, brim); this.head.add(this.hat); this.group.add(this.head)

    const arm = (s: number) => {
      const sh = new THREE.Group(), el = new THREE.Group(); sh.position.set(s * 0.66, 2.3, 0.12)
      const up = new THREE.Mesh(sculpt((x, y, z) => bone([0, 0, 0], [0, -0.78, 0], 0.27, 0.22)(x, y, z) + 0.012 * Math.sin(y * 26 + x * 6), [-0.36, -1.1, -0.36], [0.36, 0.36, 0.36], 30), velvet)
      const fo = new THREE.Mesh(sculpt((x, y, z) => bone([0, 0, 0], [0, -0.62, 0], 0.22, 0.26)(x, y, z) + 0.010 * Math.sin(y * 30 + z * 5), [-0.36, -0.98, -0.36], [0.36, 0.32, 0.36], 28), velvet); up.castShadow = fo.castShadow = true
      const cuff = furRing(0.20, 0.11, n(210), 0.085); cuff.position.y = -0.74
      const mitt = new THREE.Mesh(sculpt((x, y, z) => blend(egg(0, -0.14, 0, 0.17, 0.23, 0.11)(x, y, z), bone([s * -0.1, -0.05, 0.03], [s * -0.24, -0.15, 0.07], 0.068)(x, y, z), 0.06), [-0.36, -0.46, -0.2], [0.36, 0.14, 0.24], 30), mat.leather); mitt.position.y = -0.8; mitt.scale.setScalar(1.3)
      el.position.y = -0.78; el.add(fo, cuff, mitt); sh.add(up, el); this.torso.add(sh); return [sh, el, mitt] as const
    }
    const [r, er, mr] = arm(-1), [l, el] = arm(1); this.armR = r; this.elbowR = er; this.armL = l; this.elbowL = el; mr.add(this.hand)

    // The mug says it all.
    const mug = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const x = cv.getContext('2d')!
    x.fillStyle = '#efe9da'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#C62939'; x.textAlign = 'center'; x.font = '700 40px "Alegreya Sans", sans-serif'; ['PATRON', 'DU SIÈCLE', '(1 candidat)'].forEach((w, i) => x.fillText(w, 256, 88 + i * 50))
    const mt = new THREE.CanvasTexture(cv); mt.colorSpace = THREE.SRGBColorSpace
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.32, 24, 1, true), new THREE.MeshStandardMaterial({ map: mt, roughness: 0.25, side: THREE.DoubleSide })); cup.rotation.y = Math.PI
    const drink = new THREE.Mesh(new THREE.CircleGeometry(0.14, 20), new THREE.MeshStandardMaterial({ color: '#2a130a', roughness: 0.1 })); drink.rotation.x = -Math.PI / 2; drink.position.y = 0.11
    const ear2 = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 8, 16), new THREE.MeshStandardMaterial({ color: '#efe9da', roughness: 0.25 })); ear2.position.x = 0.17
    mug.add(cup, drink, ear2); mug.position.set(0.0, -0.18, 0.2); mug.rotation.x = 1.5; el.children[2].add(mug)
    this.pose(this.f, 0, 1)
  }

  protected pose(f: { brow: number; tilt: number; smile: number }, open: number, dt: number) {
    const t = this.t, br = Math.sin(t * 1.25)
    this.torso.scale.set(1 + br * 0.008, 1 + br * 0.006, 1 + br * 0.012); this.head.position.y = 2.98 + br * 0.018
    this.jaw.position.set(0, -open * 0.085, -open * 0.02); this.jaw.rotation.x = open * 0.10 + Math.sin(t * 0.8) * 0.008
    this.cavity.scale.set(0.75 + open * 0.25, 0.18 + open * 0.95, 0.7); this.cavity.position.y = -0.31 - open * 0.045
    this.stache.forEach((m, i) => { const s = i ? 1 : -1; m.rotation.z = s * (f.smile * 0.13 + open * 0.10); m.position.y = -0.185 + open * 0.022 })
    this.brows.forEach((b, i) => { const s = i ? 1 : -1; b.position.y = 0.255 + f.brow * 0.055 + open * 0.012; b.rotation.z = -s * f.tilt * 0.75 })
    this.hat.rotation.z = Math.sin(t * 0.9) * 0.015 - this.head.rotation.y * 0.05
    this.g += (this.gesture - this.g) * Math.min(1, dt * this.quick)
    const g = this.g
    this.armR.rotation.set(-0.12 - g * 0.72 + br * 0.02, 0, -0.42 - g * 0.35); this.elbowR.rotation.set(-0.35 - g * 0.85 + Math.sin(t * 2.1) * 0.05 * g, 0, 0.25 * (1 - g))
    this.armL.rotation.set(-0.42 + br * 0.02, 0, 0.30); this.elbowL.rotation.set(-1.45 - open * 0.03, 0, -0.35)
  }
}

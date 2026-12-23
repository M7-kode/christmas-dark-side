import * as THREE from 'three'
import { std } from '../world/materials'
import { scan } from '../world/props'
import { taperTube } from '../world/forest'
import { ball, blend, bone, egg, mirror, sculpt } from '../characters/sculpt'
import { Eye, lock, mat } from '../characters/kit'
import { Elf, ELVES } from '../characters/elf'

export interface Diorama { id: string; title: string; line: string; sfx: string; group: THREE.Group; light: string; update(t: number, dt: number, active: number): void }
const v = (p: number[][]) => p.map(q => new THREE.Vector3(q[0], q[1], q[2]))
const G = (...c: THREE.Object3D[]) => { const g = new THREE.Group(); if (c.length) g.add(...c); return g }
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); return k }
const FLOOR = -0.52
const snowFloor = () => { const g = new THREE.SphereGeometry(1, 28, 10, 0, 6.2832, Math.PI * 0.5, Math.PI * 0.5); g.scale(0.90, 0.55, 0.90); const top = new THREE.CircleGeometry(0.9, 28); top.rotateX(-Math.PI / 2); const m = std({ color: '#8fa3c6', roughness: 0.9 }); return G(mesh(top, m, 0, FLOOR), mesh(g, m, 0, FLOOR)) }

/** 1. Édredon, asleep in a parcel that has already been posted twice. */
export function sleeper(): Diorama {
  const e = new Elf(ELVES.edredon, 0.7); e.mood = 'sleep'; e.target = null
  e.group.scale.setScalar(0.62); e.group.position.set(-0.04, FLOOR - 0.05, 0.11); e.body.rotation.x = 0
  const box = G(); void scan('cardboard_box_01', 0.2).then(b => { b.scale.setScalar(1.9); b.position.set(0, 0, 0); box.add(b) }); box.position.set(0, FLOOR, 0.02)
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d')!; x.font = '700 58px "Grenze Gotisch Variable", serif'; x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText('Z', 32, 50); const zt = new THREE.CanvasTexture(cv)
  const zs = [0, 1, 2].map(() => new THREE.Sprite(new THREE.SpriteMaterial({ map: zt, transparent: true, depthWrite: false, color: '#ffe9b8' })))
  const tilt = G(e.group); return { id: 'carton', title: 'Le colis dormant', line: 'b_carton', sfx: 'snore', light: '#ffc27a', group: G(snowFloor(), box, tilt, ...zs), update(t, dt) {
    e.update(dt); e.head.rotation.set(0.12 + Math.sin(t * 1.3) * 0.05, 0.15, 0.30); e.mouth = 0.25 + 0.25 * Math.sin(t * 1.3); tilt.scale.y = 1 + Math.sin(t * 1.3) * 0.012
    zs.forEach((z, i) => { const u = (t * 0.28 + i / 3) % 1; z.position.set(0.30 + u * 0.28 + Math.sin(u * 7) * 0.05, 0.22 + u * 0.5, 0.25); z.scale.setScalar(0.07 + u * 0.13); z.material.opacity = Math.sin(u * Math.PI) * 0.9 }) } }
}

/** 2. The unidentified parcel. The shoe belongs to Quality Control. */
export function biter(): Diorama {
  const paper = std({ color: '#7c1230', roughness: 0.35, envMapIntensity: 1.3 }), rib = std({ color: '#F5C76A', metalness: 0.5, roughness: 0.28 })
  const w = 0.62, base = G(mesh(new THREE.BoxGeometry(w, 0.36, w), paper, 0, 0.18, 0), mesh(new THREE.BoxGeometry(0.1, 0.365, w * 1.01), rib, 0, 0.18, 0), mesh(new THREE.BoxGeometry(w * 0.9, 0.02, w * 0.9), mat.mouth, 0, 0.355, 0))
  const lid = G(); lid.position.set(0, 0.36, -w / 2); lid.add(mesh(new THREE.BoxGeometry(w * 1.1, 0.15, w * 1.1), paper, 0, 0.085, w / 2), mesh(new THREE.BoxGeometry(0.1, 0.156, w * 1.12), rib, 0, 0.085, w / 2), mesh(new THREE.BoxGeometry(w * 1.12, 0.156, 0.1), rib, 0, 0.085, w / 2))
  for (let i = 0; i < 4; i++) { const h = G(mesh(new THREE.TorusGeometry(0.09, 0.022, 6, 16), rib, 0.09, 0.22, 0)); h.children[0].rotation.z = 0.7; h.children[0].scale.z = 2.2; h.position.z = w / 2; h.rotation.y = i * 1.57 + 0.4; lid.add(h) }
  const tooth = new THREE.ConeGeometry(0.036, 0.13, 6), n = 7
  for (let i = 0; i < n; i++) { const x = (i / (n - 1) - 0.5) * w * 0.86, a = mesh(tooth, mat.tooth, x, 0.41, w / 2 - 0.03), b = mesh(tooth, mat.tooth, x + 0.03, -0.04, w - 0.01); a.scale.y = 0.8 + 0.4 * Math.abs(Math.sin(i * 4)); b.rotation.x = Math.PI; base.add(a); if (i < n - 1) lid.add(b) }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) base.add(mesh(tooth, mat.tooth, s * (w / 2 - 0.03), 0.40, w / 2 - 0.12 - i * 0.12))
  const eyes = [-1, 1].map(s => { const e = new Eye(0.082, '#F5C76A', paper, 0.18); e.group.position.set(s * 0.15, 0.16, w * 1.06); lid.add(e.group); return e })
  const tongue = mesh(taperTube(v([[0, 0.38, 0], [0.03, 0.42, 0.2], [0.05, 0.40, 0.36], [0.06, 0.24, 0.44], [0.08, 0.14, 0.42]]), t => 0.085 * (1 - t * 0.45), 14, 10), new THREE.MeshStandardMaterial({ color: '#c0405c', roughness: 0.25 })); tongue.scale.set(1.3, 1, 1); base.add(tongue)
  const shoe = mesh(lock([[-0.24, 0.35, 0.16], [-0.27, 0.45, 0.24], [-0.31, 0.43, 0.38], [-0.33, 0.50, 0.45], [-0.32, 0.55, 0.41]], t => 0.058 * (1 - t * 0.8), 14, 9), std({ color: '#1f6b4a', roughness: 0.5 })); base.add(shoe)
  const hop = G(base, lid); hop.position.y = FLOOR; hop.scale.setScalar(1.12); hop.rotation.y = 0.12
  return { id: 'cadeau', title: 'Le cadeau non identifié', line: 'b_cadeau', sfx: 'chomp', light: '#ff9a6a', group: G(snowFloor(), hop), update(t, _dt, act) {
    const c = (t * 0.45) % 1, chew = c < 0.55 ? Math.abs(Math.sin(c / 0.55 * Math.PI * 3)) : 0, wide = c > 0.62 ? Math.sin((c - 0.62) / 0.38 * Math.PI) : 0
    lid.rotation.x = -0.16 - chew * 0.22 - wide * (0.35 + act * 0.25); hop.position.y = FLOOR + Math.abs(Math.sin(c / 0.55 * Math.PI * 3)) * 0.03 * (c < 0.55 ? 1 : 0); hop.rotation.z = Math.sin(t * 5) * 0.02 * chew; tongue.rotation.z = Math.sin(t * 2) * 0.12; shoe.rotation.y = Math.sin(t * 9) * 0.12 * chew
    eyes.forEach((e, i) => { e.gaze(Math.sin(t * 0.7) * 0.4, 0.1); e.lids(0.22 + chew * 0.3 + (Math.sin(t * 0.9) > 0.97 ? 0.8 : 0), 0.2, i ? 0.32 : -0.32) }) } }
}

/** 3. Reindeer on sick leave: armchair, crutches, scarf, a hay fever in December. */
export function reindeer(): Diorama {
  const hide = std({ color: '#7d5438', roughness: 0.85, vertexColors: true }, { rim: 0.5 }), pale = new THREE.Color('#e7cfae'), dark = new THREE.Color('#5c3a26'), base = new THREE.Color('#ffffff')
  const body = mesh(sculpt((x, y, z) => { const a = Math.abs(x); let d = blend(egg(0, 0.02, 0, 0.20, 0.27, 0.18)(x, y, z), egg(0, -0.12, 0.05, 0.22, 0.17, 0.2)(x, y, z), 0.1); d = blend(d, bone([0, 0.18, 0.02], [0, 0.40, 0.06], 0.115, 0.08)(x, y, z), 0.08); d = blend(d, bone([0.13, -0.18, 0.1], [0.17, -0.16, 0.33], 0.075, 0.05)(a, y, z), 0.06); d = blend(d, bone([0.17, -0.16, 0.33], [0.18, -0.38, 0.38], 0.045, 0.036)(a, y, z), 0.04); return blend(d, bone([0.17, 0.12, 0.06], [0.13, -0.05, 0.22], 0.055, 0.036)(a, y, z), 0.05) }, [-0.32, -0.5, -0.26], [0.32, 0.52, 0.5], 46, (x, y, z, c) => { c.copy(base); if (z > 0.08 && Math.abs(x) < 0.12 && y > -0.25) c.lerp(pale, 0.75); if (y < -0.33) c.copy(dark).multiplyScalar(0.4) }), hide)
  const head = G(), hm = mesh(sculpt(mirror((x, y, z) => { let d = egg(0, 0, 0, 0.125, 0.13, 0.14)(x, y, z); d = blend(d, bone([0, -0.03, 0.08], [0, -0.075, 0.25], 0.09, 0.082)(x, y, z), 0.07); return blend(d, ball(0.06, -0.03, 0.10, 0.06)(x, y, z), 0.04) }), [-0.2, -0.22, -0.18], [0.2, 0.18, 0.38], 38, (_x, y, z, c) => { c.copy(base); if (z > 0.17) c.lerp(pale, 0.8); if (y < -0.1) c.lerp(pale, 0.4) }), hide); head.add(hm); head.position.set(0, 0.47, 0.08); head.scale.setScalar(1.15)
  const nose = mesh(new THREE.SphereGeometry(0.05, 18, 14), new THREE.MeshStandardMaterial({ color: '#d3202f', roughness: 0.18, emissive: '#ff1a22', emissiveIntensity: 1 }), 0, -0.035, 0.33); head.add(nose)
  const eyes = [-1, 1].map(s => { const e = new Eye(0.05, '#6b3d1d', std({ color: '#8b5f42', roughness: 0.7 }), 0.32); e.group.position.set(s * 0.072, 0.045, 0.115); head.add(e.group); return e })
  const ears = [-1, 1].map(s => { const e = G(mesh(taperTube(v([[0, 0, 0], [s * 0.07, 0.03, 0], [s * 0.17, 0.0, -0.01]]), t => 0.036 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.8)) + 0.003, 8, 8), std({ color: '#7d5438', roughness: 0.85 }))); e.position.set(s * 0.1, 0.07, -0.02); head.add(e); return e })
  const horn = std({ color: '#c9a878', roughness: 0.6 }); for (const s of [-1, 1]) head.add(mesh(taperTube(v([[s * 0.05, 0.1, -0.02], [s * 0.13, 0.24, -0.06], [s * 0.21, 0.33, -0.02], [s * 0.19, 0.46, 0.02]]), t => 0.021 * (1 - t * 0.7), 12, 6), horn), mesh(taperTube(v([[s * 0.13, 0.24, -0.06], [s * 0.10, 0.33, 0.02], [s * 0.07, 0.38, 0.05]]), t => 0.015 * (1 - t * 0.7), 6, 5), horn), mesh(taperTube(v([[s * 0.2, 0.32, -0.03], [s * 0.29, 0.38, 0.0], [s * 0.31, 0.45, 0.02]]), t => 0.015 * (1 - t * 0.7), 6, 5), horn))
  const th = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.17, 8), new THREE.MeshStandardMaterial({ color: '#f4f5f8', roughness: 0.1 }), 0.08, -0.10, 0.36); th.rotation.set(1.2, 0, -0.7); head.add(th, mesh(new THREE.SphereGeometry(0.015, 8, 8), nose.material, 0.135, -0.075, 0.415))
  const scarf = std({ color: '#2f6b8a', roughness: 0.95 }); const sc = mesh(new THREE.TorusGeometry(0.115, 0.044, 8, 22), scarf, 0, 0.32, 0.05); sc.rotation.x = Math.PI / 2 - 0.15
  const deer = G(body, head, sc, mesh(lock([[0.07, 0.3, 0.15], [0.1, 0.18, 0.22], [0.09, 0.02, 0.23]], () => 0.036, 8, 6), scarf)); deer.position.set(0, FLOOR + 0.54, 0.0)
  const furn = G(); void scan('ArmChair_01', 0).then(c => { c.scale.setScalar(0.82); furn.add(c) }); void scan('vintage_crutches_01', 0).then(c => { c.scale.setScalar(0.62); c.position.set(0.48, 0, 0.05); c.rotation.z = 0.16; furn.add(c) }); furn.position.set(0, FLOOR, -0.12)
  const puff = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#dff2ff', transparent: true, opacity: 0, depthWrite: false })); const all = G(furn, deer, puff); all.scale.setScalar(0.95); all.position.y = -0.02
  return { id: 'renne', title: 'L’arrêt maladie', line: 'b_renne', sfx: 'sneeze', light: '#ffd9a8', group: G(snowFloor(), all), update(t, dt) {
    const c = (t * 0.22) % 1, inh = c > 0.62 && c < 0.78 ? (c - 0.62) / 0.16 : 0, boom = c >= 0.78 && c < 0.9 ? Math.exp(-(c - 0.78) * 40) : 0
    head.rotation.set(-0.45 * inh + 0.65 * boom + Math.sin(t * 1.1) * 0.03 + 0.05, Math.sin(t * 0.6) * 0.18 * (1 - inh), 0.08 + Math.sin(t * 0.8) * 0.05); deer.position.y = FLOOR + 0.54 + Math.sin(t * 1.4) * 0.005 - boom * 0.03
    ears.forEach((e, i) => { const s = i ? 1 : -1; e.rotation.z = s * (-0.35 + inh * 0.7 - boom * 0.9 + (Math.sin(t * 1.9 + i * 2) > 0.93 ? 0.35 : 0)) }); eyes.forEach((e, i) => { e.gaze(Math.sin(t * 0.5) * 0.25, 0.05); e.lids(boom > 0.02 || inh > 0.7 ? 1 : 0.52, 0.3, i ? -0.25 : 0.25) })
    ;(nose.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.7 + 0.5 * Math.sin(t * 2.4) + boom * 6; nose.scale.setScalar(1 + inh * 0.25 + boom * 0.5); const p = c >= 0.78 && c < 0.95 ? (c - 0.78) / 0.17 : 0; puff.material.opacity = p ? (1 - p) * 0.35 : 0; puff.position.set(0, 0.0, 0.45 + p * 0.25); puff.scale.setScalar(0.1 + p * 0.5); void dt } }
}

/** 4. A snowman and the consequences of his own request. */
export function snowman(): Diorama {
  const sn = std({ color: '#e9f1fb', roughness: 0.55, envMapIntensity: 0.9 }, { rim: 0.7, sss: 0.05 }), coal = std({ color: '#15151a', roughness: 0.6 }), man = G()
  const bodyG = sculpt((x, y, z) => { let d = egg(0, 0.20, 0, 0.29, 0.25, 0.28)(x, y, z); d = blend(d, ball(0, 0.52, 0, 0.19)(x, y, z), 0.09); d = blend(d, egg(0, 0.02, 0.02, 0.42, 0.06, 0.38)(x, y, z), 0.16); return d + 0.012 * Math.sin(x * 21 + y * 9) * Math.sin(z * 19) }, [-0.5, -0.06, -0.48], [0.5, 0.76, 0.48], 44); man.add(mesh(bodyG, sn))
  const head = G(mesh(sculpt((x, y, z) => blend(ball(0, 0, 0, 0.155)(x, y, z), egg(0.05, -0.1, 0.07, 0.06, 0.1, 0.05)(x, y, z), 0.07), [-0.2, -0.24, -0.2], [0.2, 0.2, 0.2], 30), sn)); head.position.set(0, 0.76, 0.02)
  const carrot = mesh(new THREE.ConeGeometry(0.032, 0.24, 9), std({ color: '#e2701f', roughness: 0.6 }), 0, -0.01, 0.25); carrot.rotation.x = Math.PI / 2; const nose = G(carrot); head.add(nose)
  for (const s of [-1, 1]) head.add(mesh(new THREE.SphereGeometry(0.022, 10, 8), coal, s * 0.055, 0.04, 0.142)); for (let i = 0; i < 6; i++) { const a = (i / 5 - 0.5) * 1.5; head.add(mesh(new THREE.SphereGeometry(0.012, 8, 6), coal, Math.sin(a) * 0.09, -0.045 - Math.cos(a) * 0.035, 0.135)) } // still smiling
  const hat = G(mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.15, 20), coal, 0, 0.09, 0), mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.016, 24), coal, 0, 0.015, 0), mesh(new THREE.CylinderGeometry(0.117, 0.118, 0.035, 20), std({ color: '#C62939', roughness: 0.6 }), 0, 0.04, 0)); hat.position.y = 0.115; hat.rotation.z = -0.15; head.add(hat); man.add(head)
  const twig = std({ color: '#4a3524', roughness: 0.9 }); for (const s of [-1, 1]) man.add(mesh(taperTube(v([[s * 0.15, 0.54, 0.02], [s * 0.32, 0.60, 0.1], [s * 0.42, 0.50 + (s > 0 ? 0.16 : 0), 0.16]]), t => 0.014 * (1 - t * 0.5), 8, 5), twig)); for (let i = 0; i < 3; i++) man.add(mesh(new THREE.SphereGeometry(0.02, 8, 8), coal, 0, 0.40 + i * 0.09 - 0.12, 0.275 - i * 0.045 + (i ? -0.02 : 0)))
  man.position.set(-0.20, FLOOR, 0.08); man.scale.setScalar(0.98)
  const water = new THREE.MeshPhysicalMaterial({ color: '#6f9fc4', roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.6, envMapIntensity: 2 }), pud = mesh(new THREE.CircleGeometry(0.42, 30), water, -0.15, FLOOR + 0.008, 0.14); pud.rotation.x = -Math.PI / 2
  const stove = G(); void scan('barrel_stove', 0).then(s => { s.scale.setScalar(0.85); s.rotation.y = -0.6; stove.add(s) }); stove.position.set(0.40, FLOOR, -0.14); const flames = Array.from({ length: 9 }, (_, i) => { const hot = i % 3 === 0, f = mesh(taperTube(v([[0, 0, 0], [0.012, 0.09, 0], [-0.01, 0.19, 0.01], [0.01, 0.27, 0]]), t => 0.058 * Math.sin(Math.PI * Math.min(1, 0.28 + t * 0.72)) + 0.002, 9, 7), new THREE.MeshBasicMaterial({ color: hot ? new THREE.Color(6, 3.4, 0.9) : new THREE.Color(4.2, 1.1, 0.12) }), Math.sin(i * 2.4) * 0.024 * i ** 0.9, 0.70, Math.cos(i * 2.4) * 0.024 * i ** 0.9); stove.add(f); return f })
  const drops = [0, 1, 2, 3].map(() => mesh(new THREE.SphereGeometry(0.014, 8, 8), water))
  return { id: 'neige', title: 'Le bureau près du poêle', line: 'b_neige', sfx: 'sizzle', light: '#ff9d52', group: G(snowFloor(), man, pud, stove, ...drops), update(t) {
    const m = 0.5 - 0.5 * Math.cos(t * 0.16); man.scale.set(0.98 + m * 0.16, 0.98 - m * 0.34, 0.98 + m * 0.16); head.scale.set(1 / (1 + m * 0.1), 1 / (1 - m * 0.22), 1 / (1 + m * 0.1)); head.rotation.set(0.05 + m * 0.12, 0.3 + Math.sin(t * 0.5) * 0.1, -m * 0.28); nose.rotation.x = m * 0.75; pud.scale.setScalar(0.45 + m * 0.65); hat.rotation.z = -0.15 - m * 0.25
    flames.forEach((f, i) => { const k = 0.8 + 0.3 * Math.sin(t * (7 + i) + i * 3) * Math.sin(t * 4.3 + i); f.scale.set(1, k, 1); f.rotation.set(Math.sin(t * 6 + i) * 0.12, t * 1.5 + i, Math.sin(t * 5 + i * 2) * 0.14) }); drops.forEach((d, i) => { const u = (t * 0.6 + i * 0.27) % 1; d.position.set(-0.20 + Math.sin(i * 2.4) * 0.17, FLOOR + 0.72 * (1 - m * 0.3) * (1 - u * u), 0.12 + Math.cos(i * 2.4) * 0.14); d.visible = u < 0.97 }) } }
}

/** 5. Gingerbread, tied to the rails. The train is late, as always. */
export function railway(): Diorama {
  const wood = std({ color: '#5a3b24', roughness: 0.9 }), steel = std({ color: '#9aa4b4', metalness: 0.95, roughness: 0.3, envMapIntensity: 1.6 }), track = G()
  for (let i = 0; i < 13; i++) track.add(mesh(new THREE.BoxGeometry(0.07, 0.025, 0.34), wood, -0.84 + i * 0.14, 0.013, 0)); for (const s of [-1, 1]) track.add(mesh(new THREE.BoxGeometry(1.75, 0.03, 0.018), steel, 0, 0.04, s * 0.11))
  const cookie = std({ color: '#9a5a2a', roughness: 0.8 }), ice = std({ color: '#fbf6ea', roughness: 0.5 }), flat2 = (d: number, z: number) => Math.max(d, Math.abs(z) - 0.022)
  const man = G(mesh(sculpt((x, y, z) => { const a = Math.abs(x); let d = ball(0, 0.17, 0, 0.095)(x, y, 0); d = blend(d, bone([0, 0.06, 0], [0, -0.06, 0], 0.072, 0.075)(x, y, 0), 0.05); d = blend(d, bone([0.04, 0.05, 0], [0.18, 0.08, 0], 0.044)(a, y, 0), 0.04); d = blend(d, bone([0.04, -0.08, 0], [0.09, -0.24, 0], 0.052)(a, y, 0), 0.04); return flat2(d, z) - 0.012 }, [-0.28, -0.34, -0.06], [0.28, 0.3, 0.06], 52), cookie))
  const mouth = mesh(new THREE.TorusGeometry(0.022, 0.007, 6, 14), ice, 0, 0.135, 0.032); man.add(mouth); for (const s of [-1, 1]) man.add(mesh(new THREE.SphereGeometry(0.016, 10, 8), ice, s * 0.036, 0.19, 0.03), mesh(new THREE.SphereGeometry(0.008, 8, 6), mat.pupil, s * 0.036, 0.19, 0.044), mesh(taperTube(v([[s * 0.17, 0.045, 0.032], [s * 0.185, 0.08, 0.034], [s * 0.17, 0.115, 0.032]]), () => 0.007, 6, 5), ice), mesh(taperTube(v([[s * 0.045, -0.20, 0.032], [s * 0.085, -0.215, 0.034], [s * 0.125, -0.20, 0.032]]), () => 0.007, 6, 5), ice)); for (let i = 0; i < 2; i++) man.add(mesh(new THREE.SphereGeometry(0.014, 8, 8), std({ color: '#C62939', roughness: 0.3 }), 0, 0.04 - i * 0.055, 0.032))
  const rope = std({ color: '#cdb98d', roughness: 0.95 }), victim = G(man); man.rotation.x = -Math.PI / 2 + 0.35; victim.rotation.y = 0; victim.position.set(0.40, 0.12, 0.02); for (const z of [-0.02, 0.05, 0.11]) { const r = mesh(new THREE.TorusGeometry(0.098, 0.011, 6, 22), rope, 0, -0.015, z); r.scale.y = 0.62; victim.add(r) }
  const red = std({ color: '#b3182a', roughness: 0.25, envMapIntensity: 1.5 }), blk = std({ color: '#16181f', roughness: 0.4 }), loco = G(), wheels: THREE.Mesh[] = []
  const boiler = mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.3, 20), red, 0.05, 0.19, 0); boiler.rotation.z = Math.PI / 2; const front = mesh(new THREE.CylinderGeometry(0.093, 0.093, 0.03, 20), mat.gold, 0.205, 0.19, 0); front.rotation.z = Math.PI / 2; const lamp = mesh(new THREE.SphereGeometry(0.028, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4, 1.8) }), 0.225, 0.24, 0)
  loco.add(boiler, front, lamp, mesh(new THREE.BoxGeometry(0.17, 0.22, 0.2), red, -0.17, 0.225, 0), mesh(new THREE.BoxGeometry(0.21, 0.025, 0.24), blk, -0.17, 0.345, 0), mesh(new THREE.BoxGeometry(0.46, 0.035, 0.17), blk, -0.02, 0.095, 0), mesh(new THREE.CylinderGeometry(0.038, 0.024, 0.11, 14), blk, 0.13, 0.315, 0), mesh(new THREE.SphereGeometry(0.034, 12, 8), mat.gold, 0.02, 0.28, 0))
  for (const s of [-1, 1]) for (const [x, r] of [[-0.17, 0.062], [-0.02, 0.05], [0.11, 0.05]]) { const w = mesh(new THREE.CylinderGeometry(r, r, 0.022, 16), mat.gold, x, 0.04 + r * 0.95, s * 0.11); w.rotation.x = Math.PI / 2; const sp = mesh(new THREE.BoxGeometry(r * 1.6, 0.024, 0.012), blk); w.add(sp); wheels.push(w); loco.add(w) }
  const puffs = [0, 1, 2, 3, 4].map(() => mesh(new THREE.IcosahedronGeometry(0.05, 2), new THREE.MeshStandardMaterial({ color: '#dfe6f2', transparent: true, opacity: 0.6, roughness: 1, depthWrite: false }))), rail = G(track, victim, loco, ...puffs); rail.position.y = FLOOR; rail.rotation.y = -0.28
  return { id: 'train', title: 'Le 17 h 42', line: 'b_train', sfx: 'toot', light: '#ffcf8a', group: G(snowFloor(), rail), update(t) {
    const c = (t * 0.09) % 1, go = c < 0.5 ? 1 - Math.pow(1 - c / 0.5, 3) : c < 0.66 ? 1 : 1 - THREE.MathUtils.smoothstep(c, 0.66, 0.98), x = -0.62 + go * 0.66, near = THREE.MathUtils.smoothstep(go, 0.6, 1); loco.position.set(x, Math.abs(Math.sin(t * 18)) * 0.004, 0); wheels.forEach(w => { w.rotation.y = -x * 18 }); loco.rotation.z = c > 0.46 && c < 0.54 ? 0.03 * Math.sin((c - 0.46) * 60) : 0
    man.rotation.z = Math.sin(t * (6 + near * 16)) * (0.03 + near * 0.09); man.rotation.x = -Math.PI / 2 + 0.35 + near * 0.22; mouth.scale.setScalar(0.8 + near * 0.9 + Math.sin(t * 20) * 0.12 * near); puffs.forEach((p, i) => { const u = (t * 0.5 + i / 5) % 1; p.position.set(x + 0.13 - u * 0.16, 0.37 + u * 0.34, Math.sin(u * 5 + i) * 0.04); p.scale.setScalar(0.4 + u * 1.5); p.material.opacity = 0.5 * (1 - u) }) } }
}
export const DIORAMAS = [sleeper, biter, reindeer, snowman, railway]

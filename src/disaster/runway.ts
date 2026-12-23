import * as THREE from 'three'
import type { Quality } from '../core/quality'
import { damp, fbm, rng, smooth, U } from '../core/shared'
import { haloMaterial, std, tex } from '../world/materials'
import { firGeometry, taperTube } from '../world/forest'
import { scan } from '../world/props'
import { mat, merge } from '../characters/kit'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** Where the sleigh is stuck, and which way out it faces. */
export const PAD = V(-0.6, 0, -6.6), HEADING = 1.9, WAY = V(Math.sin(HEADING), 0, Math.cos(HEADING))
export const RAMP = 27
/** Height of the ramp at distance d from the sleigh: flat, then a leap of faith. */
export const rampY = (d: number) => 0.14 + Math.pow(Math.max(0, d - 9) / 18, 2.1) * 7.5
const place = (d: number, side = 0) => V(PAD.x + WAY.x * d - WAY.z * side, 0, PAD.z + WAY.z * d + WAY.x * side)
export function snowY(x: number, z: number) {
  const r = Math.hypot(x, z + 2), d = (x - PAD.x) * WAY.x + (z - PAD.z) * WAY.z, side = Math.abs(-(x - PAD.x) * WAY.z + (z - PAD.z) * WAY.x)
  const hill = smooth(11, 40, r) * (fbm(x * 0.07 + 4, z * 0.07 + 8, 3) * 15 - 1.5), cliff = smooth(13, 36, d) * smooth(26, 8, side)
  return hill * (1 - cliff) - cliff * 16 + (fbm(x * 0.35, z * 0.35, 2) - 0.4) * 0.35 * smooth(2, 7, r)
}

function ground(q: Quality) {
  const seg = q.tier === 'mini' ? 70 : 130, g = new THREE.PlaneGeometry(130, 130, seg, seg); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = Math.pow(Math.max(Math.abs(x), Math.abs(z)) / 65, 0.7); p.setXYZ(i, x * k, snowY(x * k, z * k), z * k) } g.computeVertexNormals()
  const m = new THREE.Mesh(g, std({ color: '#9db0d6', map: tex('snow_02_col', 26, true), normalMap: tex('snow_02_nor', 26), normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.84, envMapIntensity: 0.4 }, { rim: 0.12 })); m.receiveShadow = true; return m
}

/** Written on a canvas, one amber letter per flap. */
class Board {
  group = new THREE.Group(); private c = document.createElement('canvas'); private t: THREE.CanvasTexture
  constructor() {
    this.c.width = 1024; this.c.height = 512; this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4; const wood = std({ map: tex('weathered_brown_planks_col', 0.6, true), color: '#6e5a48', roughness: 0.9 }, { snow: 0.9 })
    const face = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.2), new THREE.MeshBasicMaterial({ map: this.t, color: new THREE.Color(1.35, 1.35, 1.35) })); face.position.set(0, 6.1, 0.16); const box = new THREE.Mesh(new THREE.BoxGeometry(6.9, 3.7, 0.28), wood); box.position.y = 6.1; const roof = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.16, 0.95), wood); roof.position.set(0, 8.05, 0.2); roof.rotation.x = 0.16; this.group.add(box, face, roof); for (const s of [-1, 1]) { const l = new THREE.Mesh(taperTube([V(s * 2.6, -0.5, 0), V(s * 2.66, 2, 0), V(s * 2.6, 4.6, 0)], () => 0.13, 8, 7), wood); l.castShadow = true; this.group.add(l) } this.set(['23:40', 'PARTOUT', 'ANNULÉ'], ['00:00', 'PARTOUT', 'EN RETARD'], ['1822', 'UN MERCI', 'JAMAIS'])
  }
  set(...rows: [string, string, string][]) {
    const x = this.c.getContext('2d')!; x.fillStyle = '#0b0d13'; x.fillRect(0, 0, 1024, 512); x.textBaseline = 'middle'; x.fillStyle = '#F4F5F8'; x.font = '600 62px "Grenze Gotisch Variable", serif'; x.fillText('Départs', 40, 58)
    rows.forEach((r, i) => { const y = 166 + i * 122, col = /JAMAIS|ANNUL/.test(r[2]) ? '#ff6a5e' : /RETARD/.test(r[2]) ? '#ffc760' : '#9ff0c0'; [[40, 5], [262, 8], [622, 9]].forEach(([px, n], k) => { for (let j = 0; j < n; j++) { x.fillStyle = '#191d28'; x.fillRect(px + j * 40, y - 42, 36, 84); x.fillStyle = '#0b0d13'; x.fillRect(px + j * 40, y - 1, 36, 2) } x.fillStyle = k === 2 ? col : '#ffd98a'; x.font = '700 58px "Alegreya Sans", sans-serif'; x.textAlign = 'center'; [...r[k]].forEach((ch, j) => x.fillText(ch, px + j * 40 + 18, y + 3)); x.textAlign = 'left' }) }); this.t.needsUpdate = true
  }
}

/** Santa's patience, measured in degrees and displayed for everybody's safety. */
class Thermometer {
  group = new THREE.Group(); level = 0.62; private l = 0.62; private juice: THREE.Mesh; readonly bulb: THREE.Mesh; private glass = new THREE.Group(); private jag: THREE.Mesh; broken = false
  constructor() {
    const wood = std({ map: tex('weathered_brown_planks_col', 0.5, true), color: '#7d6a55', roughness: 0.9 }, { snow: 0.9 }), g = this.group, c = document.createElement('canvas'); c.width = 320; c.height = 1024; const x = c.getContext('2d')!; x.fillStyle = '#efe6d2'; x.fillRect(0, 0, 320, 1024); x.fillStyle = '#7a1420'; x.textAlign = 'center'; x.font = '600 74px "Grenze Gotisch Variable", serif'; x.fillText('Patience', 160, 78); x.font = '600 38px "Grenze Gotisch Variable", serif'; x.fillText('du patron', 160, 120)
    x.fillStyle = x.strokeStyle = '#2a1a12'; x.lineWidth = 4; for (let i = 0; i <= 20; i++) { const y = 860 - i * 34; x.beginPath(); x.moveTo(206, y); x.lineTo(i % 5 ? 224 : 240, y); x.stroke() } x.textAlign = 'left'; x.font = '700 32px "Alegreya Sans", sans-serif'; ['Zen', 'Noël', 'Lundi', 'Lutins', 'Fuyez'].forEach((w, i) => x.fillText(w, 20, 870 - i * 170))
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 7, 0.16), wood), face = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 6.6), std({ map: t, roughness: 0.8 }, { rim: 0.1 })); board.position.y = 4; face.position.set(0, 4, 0.1); board.castShadow = true
    const red = new THREE.MeshStandardMaterial({ color: '#c3111f', emissive: '#ff1a22', emissiveIntensity: 0.55, roughness: 0.2 }), clear = new THREE.MeshStandardMaterial({ color: '#cfeaff', transparent: true, opacity: 0.2, roughness: 0.04, envMapIntensity: 2.4, depthWrite: false }); this.juice = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 1, 14).translate(0, 0.5, 0), red); this.juice.position.set(0.05, 1.62, 0.3); this.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 16), red); this.bulb.position.set(0.05, 1.4, 0.34); const tube = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 4.6, 6, 16), clear); tube.position.set(0.05, 4.0, 0.3); const ball = new THREE.Mesh(new THREE.SphereGeometry(0.44, 22, 16), clear); ball.position.copy(this.bulb.position); this.glass.add(tube, ball)
    this.jag = new THREE.Mesh(merge(Array.from({ length: 9 }, (_, i) => new THREE.ConeGeometry(0.05, 0.28 + (i % 3) * 0.16, 3).translate(Math.sin(i * 0.7) * 0.16 + 0.05, 2.35, Math.cos(i * 0.7) * 0.16 + 0.3))), new THREE.MeshStandardMaterial({ color: '#cfeaff', roughness: 0.05, envMapIntensity: 2 })); this.jag.visible = false; g.add(board, face, this.juice, this.bulb, this.glass, this.jag); for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.4, 8), wood); l.position.set(s * 0.8, 0.2, 0); g.add(l) }
  }
  set(v: number, broken = false) { this.level = v; this.broken = broken; this.glass.visible = !broken; this.jag.visible = broken }
  update(dt: number, t: number) { this.l = damp(this.l, this.broken ? 0.1 : this.level, this.broken ? 9 : 2.2, dt); const b = this.level > 0.9 && !this.broken ? 0.012 * Math.sin(t * 34) : 0; this.juice.scale.y = 0.35 + this.l * 4.35 + b; (this.bulb.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.45 + (this.level > 0.8 ? 0.5 + 0.5 * Math.sin(t * 9) : 0); this.group.rotation.z = -0.05 + (this.level > 0.9 && !this.broken ? Math.sin(t * 41) * 0.007 : 0) }
}

/** The ridge above the forest: a ski jump, eleven beacons and no control tower. */
export class Runway {
  group = new THREE.Group(); board = new Board(); thermo = new Thermometer(); sock = new THREE.Group(); private beacons: THREE.MeshBasicMaterial[] = []; private fire: THREE.Mesh; perch = V(3.0, 2.24, -10.4)
  constructor(q: Quality) {
    const g = this.group, R = rng(404), low = q.light; g.add(ground(q)); const wood = std({ map: tex('weathered_brown_planks_col', 0.5, true), normalMap: tex('weathered_brown_planks_nor', 0.5), color: '#83705c', roughness: 0.9 }, { snow: 0.72 }), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(1, 1, 1)
    // Planks one by one; the slope is read back by the sleigh when it leaves.
    const N = 58, pl = new THREE.InstancedMesh(new THREE.BoxGeometry(4.3, 0.12, 0.42), wood, N); for (let i = 0; i < N; i++) { const d = 3.4 + i * (RAMP - 3.4) / N, p = place(d), a = Math.atan2(rampY(d + 0.2) - rampY(d - 0.2), 0.4); p.y = rampY(d) - 0.05; pl.setMatrixAt(i, M.compose(p, Q.setFromEuler(new THREE.Euler(-a, HEADING + (R() - 0.5) * 0.05, (R() - 0.5) * 0.015, 'YXZ')), S.set(1 + R() * 0.08, 1, 1))) } pl.castShadow = pl.receiveShadow = true; pl.frustumCulled = false; g.add(pl)
    const posts: THREE.BufferGeometry[] = []; for (let d = 11; d < RAMP; d += 2.6) for (const s of [-1.9, 1.9]) { const p = place(d, s), y = snowY(p.x, p.z), h = rampY(d) - y; posts.push(new THREE.CylinderGeometry(0.11, 0.14, h, 7).translate(p.x, y + h / 2, p.z)) } const ps = new THREE.Mesh(merge(posts), wood); ps.castShadow = true; g.add(ps)
    // Beacons take turns, which is the only organised thing here.
    const poles: THREE.BufferGeometry[] = [], sph = new THREE.SphereGeometry(0.11, 12, 8), groups = [0, 1, 2].map(() => { const m = new THREE.MeshBasicMaterial({ color: '#ff2a20' }); this.beacons.push(m); return m }), halo = haloMaterial('#ff3a26', 0.42); for (let i = 0; i < 8; i++) for (const s of [-2.4, 2.4]) { const d = 4.6 + i * 3, p = place(d, s), y = d > 11 ? rampY(d) : snowY(p.x, p.z); poles.push(new THREE.CylinderGeometry(0.035, 0.05, 0.9, 6).translate(p.x, y + 0.4, p.z)); const b = new THREE.Mesh(sph, groups[i % 3]); b.position.set(p.x, y + 0.92, p.z); const h = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), halo); h.scale.setScalar(0.85); h.position.copy(b.position); g.add(b, h) } g.add(new THREE.Mesh(merge(poles), mat.leather))
    // Firs that have given up standing straight.
    const n = low ? 34 : 64, fir = firGeometry(), firs = new THREE.InstancedMesh(fir, std({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }, { rim: 0.5 }), n); { // Snow is painted per vertex: heavy at the top of each skirt, bare needles at its hem.
      const p = fir.attributes.position, c = new Float32Array(p.count * 3), hem = new THREE.Color('#14302f'), cap = new THREE.Color('#b9cbe8'), k = new THREE.Color(), per = p.count / 5; for (let i = 0; i < p.count; i++) { const tier = Math.floor(i / per), top = -1.1 + tier * 0.72 + 0.5; k.copy(p.getY(i) > top ? cap : i % 2 ? hem : hem.clone().lerp(cap, 0.35)); c.set([k.r, k.g, k.b], i * 3) } fir.setAttribute('color', new THREE.BufferAttribute(c, 3)) } for (let i = 0; i < n; i++) { let x = 0, z = 0; do { const a = R() * 6.283, r = 15 + R() * 26; x = Math.sin(a) * r; z = -2 + Math.cos(a) * r } while (Math.abs(-(x - PAD.x) * WAY.z + (z - PAD.z) * WAY.x) < 6 && (x - PAD.x) * WAY.x + (z - PAD.z) * WAY.z > 0 || (z > 4 && Math.abs(x) < 13)); const s = 1.5 + R() * 1.9; firs.setMatrixAt(i, M.compose(V(x, snowY(x, z) + s * 1.3, z), Q.setFromEuler(new THREE.Euler(0, R() * 6, -0.06 - R() * 0.12)), S.set(s, s * (1.1 + R() * 0.7), s))) } firs.castShadow = true; firs.frustumCulled = false; g.add(firs)

    this.board.group.position.set(-0.4, snowY(-0.4, -13.4), -13.4); this.board.group.rotation.set(0, 0.03, -0.025); this.thermo.group.position.set(-5.2, snowY(-5.2, -9.6) - 0.1, -9.6); this.thermo.group.rotation.y = 0.42; g.add(this.board.group, this.thermo.group)
    // Windsock, horizontal, knitted, exhausted.
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 6.4, 8), std({ color: '#c9d2e2', roughness: 0.6 }, { snow: 0.6 })); pole.position.set(9.2, 2.8, -13.6); this.sock.position.set(9.2, 5.8, -13.6); for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.34 - i * 0.045, 0.38 - i * 0.045, 0.52, 14, 1, true).rotateZ(Math.PI / 2), std({ color: i % 2 ? '#f0ece2' : '#C62939', roughness: 0.95, side: THREE.DoubleSide }, { rim: 0.4 })); c.position.x = 0.3 + i * 0.5; this.sock.add(c) } g.add(pole, this.sock)
    const put = (name: string, x: number, z: number, s: number, ry: number, y = 0, snow = 0.7) => void scan(name, snow).then(m => { m.scale.setScalar(s); m.position.set(x, snowY(x, z) + y, z); m.rotation.y = ry; g.add(m) }), P = this.perch
    put('wooden_crate_02', P.x, P.z, 1.9, 0.3); put('wooden_crate_02', P.x + 0.1, P.z, 1.6, -0.2, 1.1); put('wooden_barrels_01', 6.6, -8.4, 1.25, 0.6); put('barrel_stove', -7.0, -0.9, 1.35, 1.5, 0, 0.2); put('WetFloorSign_01', -2.7, -1.0, 1.5, 0.3, 0, 0.3); put('metal_toolbox', -1.9, -3.6, 1.8, 0.8); put('vintage_suitcase', 6.3, -0.6, 1.2, -1.2); put('wooden_ladder', -7.0, -9.8, 2.4, 0.3); put('moon_rock_02', -9.5, -6.5, 6, 1); put('moon_rock_02', 9.8, -3.4, 5, 2.4)
    this.fire = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), haloMaterial('#ff8a34', 0.7)); this.fire.position.set(-7.0, 1.1, -0.9); this.fire.scale.setScalar(2.1); g.add(this.fire)
  }
  update(dt: number, t: number) { this.beacons.forEach((m, i) => { const k = Math.pow(Math.max(0, Math.sin(t * 2.6 - i * 2.1)), 3); m.color.setRGB(0.5 + 5 * k, 0.05 + 0.4 * k, 0.04 + 0.25 * k) }); this.sock.children.forEach((c, i) => { c.position.y = Math.sin(t * 7 - i * 0.9) * 0.045 * i; c.position.z = Math.sin(t * 5.3 - i * 0.8) * 0.06 * i }); this.sock.rotation.y = 0.15 + Math.sin(t * 0.8) * 0.12; this.fire.scale.setScalar(2.05 + Math.sin(t * 11) * 0.1 + Math.sin(t * 7.3) * 0.08); this.thermo.update(dt, t); void U }
}

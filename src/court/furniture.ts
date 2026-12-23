import * as THREE from 'three'
import { rng } from '../core/shared'
import { std, tex } from '../world/materials'
import { scan, writing } from '../world/props'
import { taperTube } from '../world/forest'
import { mat, merge } from '../characters/kit'
import { station } from '../workshop/room'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const wood = () => std({ map: tex('weathered_brown_planks_col', 0.45, true), normalMap: tex('weathered_brown_planks_nor', 0.45), color: '#8a5236', roughness: 0.48, envMapIntensity: 1.3 }, { rim: 0.35 })
const velvet = () => std({ color: '#7d0f1c', roughness: 0.8, normalMap: tex('velour_velvet_nor', 1.4), side: THREE.DoubleSide }, { rim: 0.6, rimColor: '#ff7a86', sss: 0.08 })
export const BENCH = { z: -7.6, top: 3.55, seat: 1.72 }

/** The bench: three storeys of furniture between the judge and any possible doubt. */
export function bench() {
  const g = new THREE.Group(), W = wood(), dark = std({ color: '#2c1710', roughness: 0.42, envMapIntensity: 1.2 }, { rim: 0.4 }), H = BENCH.top; g.position.set(0, 0, BENCH.z)
  const panels: THREE.BufferGeometry[] = [], trims: THREE.BufferGeometry[] = [], darks: THREE.BufferGeometry[] = []
  const wing = (cx: number, cz: number, ry: number, w: number) => {
    const put = (l: THREE.BufferGeometry[], b: THREE.BufferGeometry, x: number, y: number, z: number) => { b.translate(x, y, z); b.rotateY(ry); b.translate(cx, 0, cz); l.push(b) }
    put(panels, new THREE.BoxGeometry(w, H, 0.5), 0, H / 2, 0); put(darks, new THREE.BoxGeometry(w + 0.24, 0.5, 0.9), 0, 0.25, 0.05); put(darks, new THREE.BoxGeometry(w + 0.3, 0.2, 1.25), 0, H + 0.08, 0.02); put(trims, new THREE.BoxGeometry(w + 0.32, 0.07, 1.28), 0, H - 0.06, 0.02); put(trims, new THREE.BoxGeometry(w + 0.12, 0.06, 0.62), 0, 0.58, 0)
    const n = Math.max(1, Math.round(w / 1.25)); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n), pw = w / n - 0.34; for (const [y, h] of [[1.25, 0.95], [2.62, 1.25]]) { put(darks, new THREE.BoxGeometry(pw, h, 0.06), x, y, 0.24); for (const s of [-1, 1]) { put(trims, new THREE.BoxGeometry(0.045, h + 0.05, 0.09), x + s * pw / 2, y, 0.27); put(trims, new THREE.BoxGeometry(pw, 0.045, 0.09), x, y + s * h / 2, 0.27) } } }
    for (const s of [-1, 1]) put(panels, new THREE.CylinderGeometry(0.17, 0.21, H - 0.5, 12), s * (w / 2 - 0.02), H / 2 + 0.25, 0.2)
  }
  wing(0, 1.55, 0, 3.7); wing(-2.72, 0.98, 0.62, 2.3); wing(2.72, 0.98, -0.62, 2.3)
  const pm = new THREE.Mesh(merge(panels), W), dm = new THREE.Mesh(merge(darks), dark), tm = new THREE.Mesh(merge(trims), mat.gold); pm.castShadow = dm.castShadow = true; pm.receiveShadow = true; g.add(pm, dm, tm)
  // Red drape down the middle, with the only law anyone remembers.
  const d = new THREE.PlaneGeometry(1.75, 2.75, 26, 14), p = d.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, Math.sin(p.getX(i) * 11) * 0.045 * (0.4 - y * 0.28)); if (y < -1.3) p.setY(i, y - 0.24 * (1 - Math.abs(p.getX(i)) / 0.875)) } d.computeVertexNormals(); const drape = new THREE.Mesh(d, velvet()); drape.position.set(0, 2.2, 1.98); g.add(drape)
  const law = writing([['Article premier', 58], ['Le juge a', 104], ['toujours raison', 88], ['(voir article premier)', 44]], 1.62, 1.3, '#f2cf7c'); (law.material as THREE.MeshStandardMaterial).emissive.set('#5a3a10'); law.position.set(0, 2.45, 2.08); g.add(law)
  // The chair behind him: a Gothic window that somebody upholstered.
  const S = new THREE.Shape(); S.moveTo(-1.75, 0); S.lineTo(-1.75, 4.6); S.quadraticCurveTo(-1.6, 6.7, 0, 8.3); S.quadraticCurveTo(1.6, 6.7, 1.75, 4.6); S.lineTo(1.75, 0); const I = new THREE.Path(); I.moveTo(-1.38, 0.2); I.lineTo(-1.38, 4.5); I.quadraticCurveTo(-1.25, 6.2, 0, 7.5); I.quadraticCurveTo(1.25, 6.2, 1.38, 4.5); I.lineTo(1.38, 0.2); const back = new THREE.ShapeGeometry(S, 18); S.holes.push(I)
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(S, { depth: 0.3, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 18 }), W), pad = new THREE.Mesh(back, velvet()), chair = new THREE.Group(); pad.position.z = 0.08; frame.castShadow = true; chair.add(frame, pad)
  const R: THREE.BufferGeometry[] = []; for (let y = 0.9; y < 6.6; y += 0.62) for (let k = -2; k <= 2; k++) { const x = (k + (Math.round(y / 0.62) % 2 ? 0.5 : 0)) * 0.55; if (Math.abs(x) < 1.25 - Math.max(0, y - 4.4) * 0.5) R.push(new THREE.SphereGeometry(0.045, 8, 6).translate(x, y, 0.1)) } chair.add(new THREE.Mesh(merge(R), mat.gold)); chair.position.set(0, 1.7, -1.75); g.add(chair)
  for (const s of [-1, 1]) { const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), mat.gold); ball.position.set(s * 1.62, 6.55, -1.6); g.add(ball); void scan('wooden_lantern_01', 0).then(l => { l.scale.setScalar(1.55); l.position.set(s * 2.75, H + 0.18, 0.95); g.add(l) }); const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 3.2, 0.9) })); f.scale.y = 1.7; f.position.set(s * 2.75, H + 0.45, 0.95); g.add(f) }
  const st = new THREE.Mesh(new THREE.BoxGeometry(4.6, BENCH.seat, 3), dark); st.position.set(0, BENCH.seat / 2, -0.4); g.add(st); return g
}
/** Files nobody has opened since they were stacked. */
export function stacks(at: [number, number, number, number][]) {
  const R = rng(33), m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.07, 0.84), std({ roughness: 0.85 }, { rim: 0.35 }), at.reduce((s, a) => s + a[3], 0)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = V(0, 1, 0), c = new THREE.Color(); let i = 0
  for (const [x, y, z, n] of at) { let a = R() * 3, ox = 0, oz = 0; for (let k = 0; k < n; k++) { a += (R() - 0.5) * 0.35; ox += (R() - 0.5) * 0.05; oz += (R() - 0.5) * 0.05; m.setMatrixAt(i, M.compose(V(x + ox, y + 0.04 + k * 0.072, z + oz), Q.setFromAxisAngle(Y, a), V(1, 1, 1))); m.setColorAt(i++, c.set(['#7d5a30', '#8c6a3e', '#b3a68a', '#5e0f18', '#6e4c26', '#12382c'][Math.floor(R() * 6)])) } }
  m.castShadow = true; return m
}
/** Wig of the court, worn by whoever needs authority. */
export function wig(s = 1) {
  const g = new THREE.Group(), white = std({ vertexColors: true, color: '#eef0f6', roughness: 0.75 }, { rim: 0.6 }), roll = (x: number, y: number, z: number, r: number, l: number, ry: number) => { const c = new THREE.CapsuleGeometry(r, l, 5, 12).rotateZ(Math.PI / 2), q = c.attributes.position, k = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getY(i), q.getZ(i)), t = 0.70 + 0.30 * Math.sin(a * 3 + q.getX(i) * 40); k.set([t * 0.97, t * 0.98, t], i * 3) } c.setAttribute('color', new THREE.BufferAttribute(k, 3)); c.rotateY(ry); c.translate(x, y, z); return c }
  const l: THREE.BufferGeometry[] = []; for (const d of [-1, 1]) for (let i = 0; i < 5; i++) l.push(roll(d * (0.55 + i * 0.012), 0.26 - i * 0.17, 0.16, 0.088, 0.14, d * 1.05), roll(d * (0.52 + i * 0.012), 0.24 - i * 0.17, -0.12, 0.088, 0.14, d * 1.5)); for (const d of [-1, 1]) l.push(roll(d * 0.17, 0.41, 0.42, 0.085, 0.16, d * 0.3), roll(d * 0.43, 0.37, 0.28, 0.085, 0.12, d * 0.95)); g.add(new THREE.Mesh(merge(l), white)); g.scale.setScalar(s); return g
}
/** Half-moon glasses, found at last. They were on his nose. */
export function glasses() { const g = new THREE.Group(); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.012, 8, 28, Math.PI).rotateZ(Math.PI), mat.gold), b = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.23, 6).rotateZ(Math.PI / 2), mat.gold); m.position.set(s * 0.16, 0.0, 0); b.position.set(s * 0.16, 0.0, 0); g.add(m, b) } const n = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 12, Math.PI), mat.gold); n.position.y = -0.01; g.add(n); g.position.set(0, -0.015, 0.655); return g }
/** The gavel is a candy cane that made a career. */
export function gavel() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; x.fillStyle = '#efe9df'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#b01424'; for (let i = -1; i < 2; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64 + 32, 0); x.lineTo(i * 64 + 96, 64); x.lineTo(i * 64 + 64, 64); x.fill() } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1, 4)
  const g = new THREE.Group(), h = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.25, 12), std({ map: t, roughness: 0.2 }, { rim: 0.4 })), W = std({ color: '#6d2416', roughness: 0.3, envMapIntensity: 1.5 }, { rim: 0.5 }), head = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.66, 20).rotateX(Math.PI / 2), W); h.position.y = 0.45; head.position.y = 1.12; g.add(h, head)
  for (const z of [-0.33, 0.33, 0]) { const r = new THREE.Mesh(new THREE.TorusGeometry(z ? 0.215 : 0.212, 0.028, 8, 24), mat.gold); r.position.set(0, 1.12, z); g.add(r) } return g
}
/** Prosecutor's pulpit: tall, thin, and pleased about it. */
export function pulpit() {
  const g = station(0.62, 6.9), W = wood(), b: THREE.BufferGeometry[] = [], t: THREE.BufferGeometry[] = []; b.push(new THREE.CylinderGeometry(0.95, 0.72, 0.9, 8, 1).translate(0, 2.15, 0), new THREE.CylinderGeometry(0.26, 0.5, 1.7, 8).translate(0, 0.86, 0), new THREE.CylinderGeometry(0.95, 1.05, 0.18, 8).translate(0, 0.09, 0)); for (const [y, r] of [[2.6, 0.97], [1.72, 0.74], [0.2, 1.0]]) t.push(new THREE.TorusGeometry(r, 0.045, 6, 32).rotateX(Math.PI / 2).translate(0, y, 0))
  const m = new THREE.Mesh(merge(b), W); m.castShadow = true; const desk = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 0.62), W); desk.position.set(0, 2.98, 0.72); desk.rotation.x = 0.42; const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.46), new THREE.MeshStandardMaterial({ color: '#a89c80', roughness: 0.9 })); sheet.position.set(0, 3.02, 0.74); sheet.rotation.x = -Math.PI / 2 + 0.42; const sign = writing([['L’accusation', 104]], 1.15, 0.3, '#f2cf7c'); (sign.material as THREE.MeshStandardMaterial).emissive.set('#5a3a10'); sign.position.set(0, 2.14, 0.86); sign.rotation.x = 0.23; g.add(m, new THREE.Mesh(merge(t), mat.gold), desk, sheet, sign); return g
}
/** The defence got what was left. */
export function defence() {
  const g = station(-0.50, 5.9); void scan('SchoolDesk_01', 0).then(m => { m.scale.setScalar(1.35); m.rotation.y = Math.PI; g.add(m) }); const s = writing([['Avocat', 116], ['(jusqu’à midi)', 56]], 0.78, 0.4, '#2b2230'), c = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.46, 0.03), new THREE.MeshStandardMaterial({ color: '#b08a58', roughness: 0.95 })); c.position.set(0.05, 0.86, 0.56); c.rotation.z = -0.07; s.position.z = 0.02; c.add(s); g.add(c); void scan('metal_toolbox', 0).then(m => { m.scale.setScalar(1.3); m.position.set(1.15, 0, 0.2); m.rotation.y = 0.5; g.add(m) }); return g
}
/** Clerk's corner: labels, stamps, and a cabinet that swallowed the letter Z. */
export function clerk() { const g = station(0.27, 5.0); void scan('wooden_crate_02', 0).then(m => { m.scale.setScalar(1.35); m.position.set(0, 0, 0.35); g.add(m) }); void scan('alarm_clock_01', 0).then(m => { m.scale.setScalar(3.2); m.position.set(1.15, 0, 0.35); m.rotation.y = -0.5; g.add(m) }); g.add(stacks([[-1.0, 0, 0.1, 15], [-1.25, 0, 0.85, 7], [0.95, 0, -0.45, 20]])); return g }
/** Twelve jurors were requested. This is what was lying around. */
export function jury() {
  const g = station(-1.12, 7.9), W = wood(), b: THREE.BufferGeometry[] = [], t: THREE.BufferGeometry[] = []; b.push(new THREE.BoxGeometry(5.0, 1.0, 0.22).translate(0, 0.5, 1.5), new THREE.BoxGeometry(5.0, 0.7, 1.3).translate(0, 0.35, 0.6), new THREE.BoxGeometry(5.0, 1.5, 1.4).translate(0, 0.75, -0.7)); for (const s of [-1, 1]) b.push(new THREE.BoxGeometry(0.22, 2.1, 3.1).translate(s * 2.5, 1.05, 0.05)); for (const y of [1.02, 0.12]) t.push(new THREE.BoxGeometry(5.1, 0.07, 0.32).translate(0, y, 1.5))
  const m = new THREE.Mesh(merge(b), W); m.castShadow = m.receiveShadow = true; g.add(m, new THREE.Mesh(merge(t), mat.gold)); const s = writing([['Jury populaire', 104], ['(très demandé)', 50]], 2.1, 0.62, '#f2cf7c'); (s.material as THREE.MeshStandardMaterial).emissive.set('#5a3a10'); s.position.set(0, 0.55, 1.63); g.add(s)
  for (const [n, x, y, z, k, r] of [['garden_gnome', -1.75, 0.7, 0.55, 1.75, 0.2], ['rubber_duck_toy', 1.75, 0.7, 0.65, 4.6, -0.7], ['alarm_clock_01', 0.35, 0.7, 0.7, 4.2, 0.1], ['Megaphone_01', 1.5, 1.5, -0.6, 2.6, 0.4], ['moon_rock_02', -1.7, 1.45, -0.6, 2.4, 0.6]] as const) void scan(n, n === 'moon_rock_02' ? 1 : 0).then(o => { o.scale.setScalar(k); o.position.set(x, y, z); o.rotation.y = r; g.add(o) }); return g
}
/** Justice, slightly out of true. */
export class Scales {
  group = station(1.0, 8.4); to = 0.12; private v = 0; private a = 0.12; private beam = new THREE.Group(); private pans: THREE.Group[] = []
  constructor() {
    const g = this.group, brass = mat.gold; g.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [1.05, 0], [1.05, 0.14], [0.7, 0.3], [0.24, 0.5], [0.15, 1.2], [0.24, 1.7], [0.12, 2.2], [0.09, 4.2], [0.2, 4.5], [0.1, 4.75], [0, 4.9]].map(p => new THREE.Vector2(p[0], p[1])), 28), brass)); this.beam.position.y = 4.35; g.add(this.beam); this.beam.add(new THREE.Mesh(taperTube([V(-1.85, 0.12, 0), V(-0.9, 0.16, 0), V(0, 0, 0), V(0.9, 0.16, 0), V(1.85, 0.12, 0)], t => 0.05 + 0.05 * Math.sin(t * Math.PI), 30, 8), brass))
    for (const s of [-1, 1]) { const p = new THREE.Group(), chain: THREE.BufferGeometry[] = []; for (let i = 0; i < 3; i++) { const a = i * 2.094; chain.push(taperTube([V(0, 0, 0), V(Math.sin(a) * 0.3, -0.9, Math.cos(a) * 0.3), V(Math.sin(a) * 0.66, -1.9, Math.cos(a) * 0.66)], () => 0.014, 6, 4)) } const dish = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.24], [0.4, -0.18], [0.68, 0], [0.72, 0.02]].map(q => new THREE.Vector2(q[0], q[1])), 26), std({ color: '#c8973c', metalness: 0.9, roughness: 0.32, side: THREE.DoubleSide }, { rim: 0.4 })); dish.position.y = -1.92; p.add(new THREE.Mesh(merge(chain), brass), dish); this.pans.push(p); g.add(p); const tag = writing([[s < 0 ? 'Sage' : 'Turbulent', 128]], 0.95, 0.27, '#f2cf7c'); (tag.material as THREE.MeshStandardMaterial).emissive.set('#6a4614'); tag.position.set(0, -2.36, 0.5); const pl = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.36, 0.04), std({ color: '#3a1a12', roughness: 0.5 }, { rim: 0.5 })); pl.position.set(0, -2.36, 0.47); p.add(pl, tag) }
    void scan('cardboard_box_01', 0).then(m => { m.scale.setScalar(0.9); m.position.y = -2.06; this.pans[0].add(m) }); const R = rng(4), coal = new THREE.Mesh(merge(Array.from({ length: 11 }, () => new THREE.DodecahedronGeometry(0.12 + R() * 0.09, 0).translate((R() - 0.5) * 0.7, -1.98 + R() * 0.16, (R() - 0.5) * 0.7))), std({ color: '#15131a', roughness: 0.35, envMapIntensity: 1.6 }, { rim: 0.7 })); this.pans[1].add(coal)
  }
  update(dt: number, t: number) { this.v += ((this.to - this.a) * 26 - this.v * 2.1) * dt; this.a += this.v * dt; const a = this.a + Math.sin(t * 0.8) * 0.012; this.beam.rotation.z = -a; for (const [i, s] of [-1, 1].entries()) { this.pans[i].position.set(Math.cos(a) * 1.85 * s, 4.47 - Math.sin(a) * 1.85 * s, 0); this.pans[i].rotation.z = this.v * 0.12 } }
}
/** The dock: where the visitor stands, still half wrapped. */
export function dock() {
  const g = new THREE.Group(); g.position.set(0, 0, 0.4); const W = wood(), b: THREE.BufferGeometry[] = [], n = 13; for (let i = 0; i < n; i++) { const a = (i / (n - 1) * 2 - 1) * 1.25; b.push(new THREE.CylinderGeometry(0.05, 0.06, 0.95, 7).translate(Math.sin(a) * 1.7, 0.5, -Math.cos(a) * 1.7)) } g.add(new THREE.Mesh(merge(b), W)); for (const y of [0.98, 0.1]) g.add(new THREE.Mesh(taperTube(Array.from({ length: 18 }, (_, i) => { const a = (i / 17 * 2 - 1) * 1.3; return V(Math.sin(a) * 1.7, y, -Math.cos(a) * 1.7) }), () => 0.075, 40, 7), W))
  const paper = std({ color: '#4a0a14', roughness: 0.6, side: THREE.DoubleSide }, { rim: 0.5 }), R = rng(21), l: THREE.BufferGeometry[] = []; for (let i = 0; i < 9; i++) { const q = new THREE.PlaneGeometry(0.9 + R() * 0.8, 0.8 + R() * 0.7, 5, 5), p = q.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, Math.abs(Math.sin(p.getX(k) * 4 + i) * Math.cos(p.getY(k) * 3.5)) * 0.24); q.computeVertexNormals(); q.rotateX(-Math.PI / 2); q.rotateY(R() * 6); const a = i / 9 * 6.283; q.translate(Math.sin(a) * (1.0 + R() * 0.9), 0.02 + R() * 0.03, Math.cos(a) * (0.9 + R() * 0.8)); l.push(q) } g.add(new THREE.Mesh(merge(l), paper)); return g
}

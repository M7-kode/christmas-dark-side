import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rng } from '../core/shared'
import { std, tex } from './materials'
import { groundY, trailX } from './terrain'

/** Tube with a varying radius, closed at the tip. Used for branches, beards, ribbons. */
export function taperTube(pts: THREE.Vector3[], radius: (t: number) => number, seg = 10, sides = 6) {
  const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, seg, 1, sides, false)
  const p = g.attributes.position as THREE.BufferAttribute, c = new THREE.Vector3(), v = new THREE.Vector3()
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c); const r = radius(i / seg)
    for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, v.x, v.y, v.z) }
  }
  return g
}

/** A cartoon fir: five ragged skirts, one on top of the other. */
export const firGeometry = () => mergeGeometries([0, 1, 2, 3, 4].map(k => {
    const c = new THREE.ConeGeometry(1.15 - k * 0.2, 1.25, 11, 1, true), a = c.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < a.count; i++) if (a.getY(i) < 0) { const j = i % 2 ? 1.12 : 0.62; a.setXYZ(i, a.getX(i) * j, a.getY(i) - (i % 2 ? 0.14 : 0), a.getZ(i) * j) }
    c.translate(Math.sin(k * 3) * 0.05, -1.1 + k * 0.72, 0); return c }))!

/** One bare, wind-bitten tree whose twigs end in curls. */
function crookedTree(seed: number) {
  const R = rng(seed), out: THREE.BufferGeometry[] = []
  const branch = (from: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) => {
    const pts = [from.clone()], d = dir.clone(), p = from.clone(), n = 6
    const curl = (R() - 0.5) * (depth ? 1.5 : 0.5), axis = new THREE.Vector3(R() - 0.5, 0.2, R() - 0.5).normalize()
    for (let i = 1; i <= n; i++) {
      d.applyAxisAngle(axis, curl * (i / n) * (depth > 1 ? 1.5 : 0.6)); if (!depth) d.y += 0.15
      p.addScaledVector(d.normalize(), len / n); pts.push(p.clone())
    }
    out.push(taperTube(pts, t => rad * (1 - t * (depth > 1 ? 0.92 : 0.6)) + (depth ? 0 : 0.25 * rad * Math.exp(-t * 12) * 3), depth > 1 ? 4 : depth ? 5 : 9, depth > 1 ? 3 : depth ? 4 : 7))
    if (depth >= 3) return
    const kids = depth ? 3 : 6
    for (let i = 0; i < kids; i++) {
      const t = depth ? 0.35 + 0.65 * (i + R() * 0.6) / kids : 0.42 + 0.58 * (i + R() * 0.5) / kids, k = Math.min(n, Math.floor(t * n) + 1)
      const a = i * 2.4 + R(), nd = d.clone().multiplyScalar(0.35).add(new THREE.Vector3(Math.cos(a), 0.45 - depth * 0.25 + R() * 0.3, Math.sin(a))).normalize()
      branch(pts[k], nd, len * (0.42 + R() * 0.25), rad * 0.42, depth + 1)
    }
  }
  branch(new THREE.Vector3(0, -0.4, 0), new THREE.Vector3((R() - 0.5) * 0.7, 1, (R() - 0.5) * 0.7), 7 + R() * 3, 0.36, 0)
  return mergeGeometries(out)!
}

export function makeForest(count: number) {
  const g = new THREE.Group(), R = rng(77)
  const bark = std({ color: '#5a5f78', map: tex('pine_bark_col', 2, true), normalMap: tex('pine_bark_nor', 2), roughness: 0.95 }, { snow: 0.95, rim: 0.5 })
  const kinds = 4, per = Math.ceil(count / kinds), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
  for (let k = 0; k < kinds; k++) {
    const inst = new THREE.InstancedMesh(crookedTree(11 + k * 5), bark, per)
    for (let i = 0; i < per; i++) {
      let x = 0, z = 0, ok = false
      for (let t = 0; t < 60 && !ok; t++) {
        const near = R() < 0.62 // hug the trail so the camera brushes past them
        z = near ? 26 + R() * 92 : -55 + R() * 175
        x = near ? trailX(z) + (R() < 0.5 ? -1 : 1) * (4 + R() * 15) : (R() - 0.5) * 150
        ok = Math.hypot(x, z) > 27 && Math.abs(x - trailX(z)) > 3.6 && !(Math.abs(x) < 9 && z < 34 && z > 0)
      }
      const s = 0.65 + R() * 0.95
      q.setFromEuler(e.set((R() - 0.5) * 0.18, R() * 6.28, (R() - 0.5) * 0.22))
      M.compose(new THREE.Vector3(x, groundY(x, z) - 0.2, z), q, new THREE.Vector3(s, s * (0.9 + R() * 0.5), s)); inst.setMatrixAt(i, M)
    }
    inst.computeBoundingSphere(); g.add(inst)
  }
  // Distant ridge of firs: flat silhouettes, already lost in haze.
  const tri = firGeometry(), n = 240
  const ridge = new THREE.InstancedMesh(tri, new THREE.MeshBasicMaterial({ color: '#05090f', fog: true, side: THREE.DoubleSide }), n)
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, r = 58 + R() * 52; let x = Math.sin(a) * r; const z = 30 + Math.cos(a) * r, s = 2 + R() * 3.2; if (z > 0 && Math.abs(x - trailX(z)) < 26) x = trailX(z) + (x < 0 ? -1 : 1) * (26 + R() * 30)
    M.compose(new THREE.Vector3(x, groundY(x, z) + s * 1.25, z), q.setFromEuler(e.set(0, R() * 6, (R() - 0.5) * 0.12)), new THREE.Vector3(s, s * (1 + R() * 0.7), s)); ridge.setMatrixAt(i, M)
  }
  g.add(ridge)
  return g
}

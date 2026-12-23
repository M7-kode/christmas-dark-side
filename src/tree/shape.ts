import * as THREE from 'three'
import { clamp, lerp } from '../core/shared'

/** Everything hung on the tree asks this module where the tree is. */
export const HEIGHT = 28.4
export const spine = new THREE.CatmullRomCurve3([
  [0, 0, 0], [0.35, 5, 0], [-0.55, 11, 0.1], [0.15, 17, 0], [1.1, 22, 0.1], [2.9, 26.2, 0.5], [5.4, 27.9, 1.3], [7.3, 26.7, 2.1],
].map(p => new THREE.Vector3(...(p as [number, number, number]))))
export const TIP = spine.getPoint(1)
export const TIERS = 9

const pts = spine.getPoints(200)
/** Curve parameter for a given height on the upright part of the trunk. */
export function tAtY(y: number) {
  let k = 0; while (k < 199 && pts[k + 1].y < y && pts[k + 1].y > pts[k].y) k++
  const a = pts[k], b = pts[k + 1]; return clamp((k + (y - a.y) / Math.max(1e-4, b.y - a.y)) / 200)
}

/** Skirted silhouette: each tier flares at its hem and tucks in underneath the next. */
export function radius(t: number) {
  const body = 9.2 * Math.pow(1 - clamp(t * 1.02), 1.12) + 0.42
  const f = (t * TIERS) % 1, skirt = 1.06 - 0.36 * Math.pow(f, 0.7)
  return body * lerp(skirt, 1, clamp((t - 0.72) * 4)) * (t < 0.03 ? 0.96 : 1)
}

/** Point on the surface at height parameter t and angle a (a = 0 faces the visitor). */
export function surface(t: number, a: number, k = 1, out = new THREE.Vector3()) {
  const c = spine.getPoint(clamp(t)), T = spine.getTangent(clamp(t))
  // Frame perpendicular to the spine, so the bent top keeps its needles pointing outwards.
  const bx = new THREE.Vector3(1, 0, 0).addScaledVector(T, -T.x).normalize(), bz = new THREE.Vector3().crossVectors(bx, T).normalize()
  const r = radius(t) * k * (1 + 0.06 * Math.sin(a * 3 + t * 20))
  return out.copy(c).addScaledVector(bx, Math.sin(a) * r).addScaledVector(bz, Math.cos(a) * r)
}

export const EYES = [
  { t: tAtY(13.4), a: -0.50, r: 1.22 },
  { t: tAtY(13.9), a: 0.52, r: 1.05 },
]
/** Height and angle of the five inhabited baubles. */
export const GLOBES: [number, number][] = [[6.6, -0.78], [8.8, 0.66], [18.4, 0.42], [10.6, -1.22], [20.4, -0.62]]
export const globeCenter = (i: number) => surface(tAtY(GLOBES[i][0]), GLOBES[i][1], 1.13)
export const MAW = { half: 2.5, top: 5.0 }

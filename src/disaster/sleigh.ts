import * as THREE from 'three'
import { rng } from '../core/shared'
import { haloMaterial, std, tex } from '../world/materials'
import { taperTube } from '../world/forest'
import { makeParcel, scan, writing } from '../world/props'
import { blend, egg, sculpt } from '../characters/sculpt'
import { mat } from '../characters/kit'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), HALF = 1.62
/** Seen from the side, nose towards +z. */
const KEEL = [[-2.55, 3.0], [-2.75, 2.2], [-2.45, 1.2], [-1.4, 0.72], [0, 0.62], [1.5, 0.68], [2.5, 1.0], [3.05, 1.75], [2.95, 2.55], [2.55, 2.5]]
const RIM = [[2.55, 2.5], [2.45, 2.05], [1.9, 1.62], [0.9, 1.42], [-0.3, 1.5], [-1.4, 1.95], [-2.0, 2.65], [-2.55, 3.0]]

/** Two centuries of service, one handbrake, no manual. Faces +z. */
export class Sleigh {
  group = new THREE.Group(); body = new THREE.Group(); ice = new THREE.Group(); lever = new THREE.Group(); reins = new THREE.Group(); seat = V(0, 0.42, -0.55)
  constructor(low: boolean) {
    const lacquer = std({ color: '#7e0f1c', roughness: 0.24, envMapIntensity: 1.5, side: THREE.DoubleSide }, { rim: 0.6, rimColor: '#ff9a86', snow: 0.42 }), wood = std({ map: tex('weathered_brown_planks_col', 0.7, true), color: '#7c5b40', roughness: 0.8, side: THREE.DoubleSide }), plush = std({ color: '#1d4a38', roughness: 0.85, normalMap: tex('velour_velvet_nor', 1.5) }, { rim: 0.7 }), iron = std({ color: '#c08b34', metalness: 0.9, roughness: 0.32, envMapIntensity: 1.8 }, { rim: 0.4, snow: 0.3 })
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, to: THREE.Object3D = this.body) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; to.add(o); return o }
    const curve = (p: number[][]) => new THREE.CatmullRomCurve3(p.map(([z, y]) => V(0, y, z))), keel = curve(KEEL).getPoints(46), rim = curve(RIM).getPoints(34)
    // Flanks, slightly bulging; the shape lives in (z, y) and is stood up afterwards.
    const flank = new THREE.Shape([...keel, ...rim].map(p => new THREE.Vector2(p.z, p.y))), fg = new THREE.ExtrudeGeometry(flank, { depth: 0.09, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 6 }); fg.rotateY(-Math.PI / 2)
    for (const s of [-1, 1]) { add(fg, lacquer, s * HALF + 0.045, 0, 0); for (const [l, r] of [[keel, 0.052], [rim, 0.075]] as const) add(taperTube(l.filter((_, i) => i % 3 === 0 || i === l.length - 1), () => r, low ? 30 : 60, 7), iron, s * (HALF + 0.05))
      // Scrollwork painted by someone who was paid by the curl.
      const curl = (z: number, y: number, k: number, f: number) => add(taperTube(Array.from({ length: 11 }, (_, i) => { const a = i * 0.62, r = k * (1 - i / 13); return V(0, y + Math.sin(a) * r, z + Math.cos(a) * r * f) }), t => 0.032 * (1 - t * 0.6), 26, 5), iron, s * (HALF + 0.1)); curl(1.75, 1.25, 0.36, 1); curl(0.75, 1.02, 0.26, -1); curl(-1.75, 1.75, 0.46, -1); curl(-0.65, 1.15, 0.3, 1)
      const run = taperTube([[-2.9, 0.16], [-1.5, 0.08], [1.6, 0.08], [2.9, 0.22], [3.75, 0.85], [3.75, 1.6], [3.3, 1.72], [3.2, 1.4]].map(([z, y]) => V(0, y, z)), t => 0.085 * (1 - Math.max(0, t - 0.7) * 1.4), 46, 8); add(run, iron, s * 1.28)
      for (const z of [-1.7, 0, 1.7]) add(taperTube([V(s * 1.28, 0.08, z), V(s * 1.36, 0.4, z + 0.1), V(s * 1.18, 0.78, z)], () => 0.055, 8, 6), iron)
      const lamp = new THREE.Group(); lamp.position.set(s * 1.72, 2.45, 2.45); const h = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), haloMaterial('#ff9a3c', 0.5)); h.scale.setScalar(1.15); const fl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 3.2, 0.9) })); lamp.add(h, fl); this.body.add(lamp); void scan('wooden_lantern_01', 0.4).then(l => { l.scale.setScalar(1.35); l.position.y = -0.26; lamp.add(l) }) }
    // The tub: the keel line swept from one flank to the other.
    const pos: number[] = [], ix: number[] = [], uv: number[] = []; keel.forEach((p, i) => { for (const s of [-1, 1]) { pos.push(s * HALF, p.y + 0.02, p.z); uv.push(s, i * 0.12) } if (i) { const a = i * 2; ix.push(a - 2, a, a - 1, a - 1, a, a + 1) } }); const tub = new THREE.BufferGeometry(); tub.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tub.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tub.setIndex(ix); tub.computeVertexNormals(); add(tub, lacquer)
    add(new THREE.BoxGeometry(HALF * 1.96, 0.07, 3.9), wood, 0, 0.8, 0.1); add(new THREE.BoxGeometry(HALF * 1.9, 0.5, 0.75, 1, 1, 1), wood, 0, 1.0, -1.45); const back = add(new THREE.BoxGeometry(HALF * 1.86, 1.25, 0.2, 8, 5, 1), plush, 0, 1.95, -1.95); back.rotation.x = -0.28; const bp = back.geometry.attributes.position; for (let i = 0; i < bp.count; i++) if (bp.getZ(i) > 0) bp.setZ(i, 0.1 + 0.07 * Math.abs(Math.sin(bp.getX(i) * 4.1) * Math.sin(bp.getY(i) * 5))); back.geometry.computeVertexNormals()
    const plate = writing([['N° 1', 150], ['depuis 1822', 74]], 0.95, 0.55, '#ffe2a0'); plate.position.set(HALF + 0.17, 1.2, 1.75); plate.rotation.y = Math.PI / 2; const plate2 = plate.clone(); plate2.position.x *= -1; plate2.rotation.y = -Math.PI / 2; void plate2

    // The sack, and what does not fit in it.
    const sack = add(sculpt((x, y, z) => { const d = blend(egg(0, 0.85, 0, 1.25, 0.95, 0.72)(x, y, z), egg(0.15, 1.75, 0.02, 0.62, 0.45, 0.45)(x, y, z), 0.35); return d + 0.03 * Math.sin(x * 9 + y * 3) * Math.sin(y * 7 + z * 5) }, [-1.4, -0.2, -0.95], [1.4, 2.4, 0.95], low ? 24 : 38), std({ color: '#7a5a3a', roughness: 0.95, normalMap: tex('knitted_fleece_nor', 3) }, { rim: 0.5, snow: 0.35 }), 0, 1.45, -2.55); sack.scale.set(1, 0.9, 1)
    const R = rng(31), papers = [['#a8202e', '#F5C76A'], ['#1d5a43', '#F4F5F8'], ['#28488a', '#F5C76A'], ['#dccfae', '#C62939']].map(([a, b]) => [std({ color: a, roughness: 0.4, envMapIntensity: 1.1 }, { snow: 0.25 }), std({ color: b, roughness: 0.3, metalness: 0.2 })]); for (let i = 0; i < (low ? 4 : 7); i++) { const [a, b] = papers[i % 4], s = 0.45 + R() * 0.3, g = makeParcel(s, s * 0.8, s, a, b), u = (i / (low ? 3 : 6) - 0.5) * 2; g.position.set(u * 1.05, 3.05 - Math.abs(u) * 0.75 + R() * 0.15, -2.55 + (R() - 0.5) * 0.4); g.rotation.set((R() - 0.5) * 0.7, R() * 3, -u * 0.5); this.body.add(g) }

    // The handbrake. Nobody will say who ordered it.
    this.lever.position.set(HALF + 0.22, 1.15, -0.2); add(new THREE.CylinderGeometry(0.035, 0.05, 1.25, 8).translate(0, 0.6, 0), mat.leather, 0, 0, 0, this.lever); add(new THREE.SphereGeometry(0.12, 14, 10), std({ color: '#C62939', roughness: 0.2 }, { rim: 0.5 }), 0, 1.25, 0, this.lever); this.lever.rotation.x = -0.45; this.body.add(this.lever)

    // Frozen solid: shards grown around the runners.
    const iceM = std({ color: '#9fd8f2', roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.72, envMapIntensity: 2.2, emissive: '#1d5f86', emissiveIntensity: 0.35, flatShading: true }, { rim: 1.2, rimColor: '#c9f2ff' }); for (let i = 0; i < (low ? 16 : 26); i++) { const s = i % 2 ? 1 : -1, h = 0.55 + R() * 1.15, z = -2.9 + R() * 6.1, c = new THREE.Mesh(new THREE.ConeGeometry(0.24 + R() * 0.24, h, 5), iceM); c.position.set(s * (1.35 + R() * 0.4), h * 0.4, z); c.rotation.set((R() - 0.5) * 0.7, R() * 6, -s * (0.1 + R() * 0.45)); this.ice.add(c) }
    this.group.add(this.body, this.ice, this.reins)
  }
  /** Reins run from the dash to each collar, given in sleigh space. */
  harness(at: THREE.Vector3[]) {
    this.reins.clear(); const m = mat.leather; for (const p of at) for (const s of [-1, 1]) this.reins.add(new THREE.Mesh(taperTube([V(s * 0.7, 2.35, 2.6), V((s * 0.7 + p.x + s * 0.4) / 2, (2.35 + p.y) / 2 - 0.32, (2.6 + p.z) / 2), V(p.x + s * 0.4, p.y, p.z)], () => 0.028, 14, 5), m))
  }
}

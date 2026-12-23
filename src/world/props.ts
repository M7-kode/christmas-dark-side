import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rng } from '../core/shared'
import { dress, haloMaterial, std, tex } from './materials'
import { groundY, trailX } from './terrain'
import { taperTube } from './forest'

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), cache = new Map<string, Promise<THREE.Group>>()
/** Props nobody can see from the title screen wait for it to be up, so that the first picture comes sooner. */
let open: () => void = () => {}, second: Promise<void> | null = new Promise<void>(r => { open = r })
export function secondWave() { second = null; open() }
/** Loads a scanned model once, dresses its materials, and hands out clones. Missing file = empty group, never a crash. */
export function scan(name: string, snow = 0.75): Promise<THREE.Group> {
  const key = name + snow
  if (!cache.has(key)) cache.set(key, (second && name !== 'wooden_lantern_01' ? second : Promise.resolve()).then(() => gltf.loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`)).then(g => {
    g.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; const src = m.material as THREE.MeshStandardMaterial; m.material = /glass/i.test(src.name) ? new THREE.MeshStandardMaterial({ color: '#ffb765', transparent: true, opacity: 0.16, roughness: 0.1, depthWrite: false }) : dress(src.clone(), { snow, rim: 0.3 }) } })
    return g.scene
  }).catch(e => { console.warn('[noel] modèle indisponible :', name, e); return new THREE.Group() }))
  return cache.get(key)!.then(g => g.clone())
}

export function writing(lines: [string, number][], w: number, h: number, color: string, font = '"Grenze Gotisch Variable"') {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w)
  const x = c.getContext('2d')!; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = color
  const total = lines.reduce((s, l) => s + l[1] * 1.08, 0); let y = (c.height - total) / 2
  for (const [t, s] of lines) { x.font = `600 ${s}px ${font}, serif`; x.fillText(t, 256, y + s * 0.56, 480); y += s * 1.08 }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }))
}

export function makeSign(lines: [string, number][], w = 2.1, h = 1.0) {
  const g = new THREE.Group(), wood = std({ map: tex('weathered_brown_planks_col', 0.6, true), normalMap: tex('weathered_brown_planks_nor', 0.6), roughness: 0.9, color: '#7d6a55' }, { snow: 0.9 })
  const post = new THREE.Mesh(taperTube([[0, -0.5, 0], [0.05, 1, 0], [-0.03, 2.4, 0.02]].map(p => new THREE.Vector3(...(p as [number, number, number]))), t => 0.09 - t * 0.02, 8, 7), wood)
  const board = new THREE.Group(); board.position.set(0, 1.8, 0.1); board.rotation.z = 0.07
  const n = 3; for (let i = 0; i < n; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(w + Math.sin(i * 5) * 0.14, h / n - 0.02, 0.08), wood); b.position.set(Math.sin(i * 3) * 0.05, (i - 1) * h / n, 0); b.rotation.z = Math.sin(i * 7) * 0.015; b.castShadow = true; board.add(b) }
  const t = writing(lines, w * 0.94, h * 0.94, '#f3e6c4'); const tm = t.material as THREE.MeshStandardMaterial; tm.emissiveMap = tm.map; tm.emissive.set('#ffffff'); tm.emissiveIntensity = 0.45; t.position.z = 0.06; board.add(t)
  g.add(post, board); return g
}

/** Leaning candy-cane lamp posts, each carrying a real scanned lantern. */
export function makeLampPosts(n: number) {
  const g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d')!
  x.fillStyle = '#e9e4dc'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#a5121f'; for (let i = -1; i < 2; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64 + 34, 0); x.lineTo(i * 64 + 98, 64); x.lineTo(i * 64 + 64, 64); x.fill() }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 1); t.colorSpace = THREE.SRGBColorSpace
  const cane = std({ map: t, roughness: 0.22, envMapIntensity: 1.4 }, { snow: 0.85 }), geo = taperTube([[0, -0.6, 0], [0.12, 1.2, 0], [-0.05, 2.5, 0], [0.1, 3.3, 0], [0.6, 3.75, 0], [1.15, 3.5, 0], [1.25, 3.0, 0]].map(p => new THREE.Vector3(...(p as [number, number, number]))), () => 0.105, 34, 9)
  const R = rng(8), glow = haloMaterial('#ff9a3c', 0.55)
  for (let i = 0; i < n; i++) {
    const z = 103 - i * (65 / Math.max(1, n - 1)), s = i % 2 ? 1 : -1, px = trailX(z) + s * (2.7 + R() * 0.7), p = new THREE.Group()
    const m = new THREE.Mesh(geo, cane); m.castShadow = true; p.add(m); p.position.set(px, groundY(px, z), z); p.rotation.set((R() - 0.5) * 0.16, s > 0 ? Math.PI + (R() - 0.5) : (R() - 0.5), (R() - 0.5) * 0.2)
    const hang = new THREE.Group(); hang.position.set(1.25, 2.9, 0); const h = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glow); h.scale.setScalar(1.9); h.position.y = -0.6
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 3.2, 0.9) })); flame.scale.y = 1.7; flame.position.y = -0.66; hang.add(h, flame); p.add(hang); g.add(p)
    void scan('wooden_lantern_01', 0.8).then(l => { l.scale.setScalar(1.75); l.position.y = -0.98; hang.add(l) })
  }
  return g
}

/** Wrapped box with real ribbon loops. */
export function makeParcel(w: number, h: number, d: number, a: THREE.Material, b: THREE.Material) {
  const p = new THREE.Group(), bx = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), a); bx.position.y = h / 2; bx.castShadow = true
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(w * 1.012, h * 1.012, d * 0.14), b), r2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.14, h * 1.013, d * 1.012), b); r1.position.y = r2.position.y = h / 2; p.add(bx, r1, r2)
  const bow: THREE.BufferGeometry[] = []; for (let i = 0; i < 5; i++) { const g = new THREE.TorusGeometry(w * 0.15, w * 0.035, 6, 14); g.scale(1, 1, 2).rotateZ(0.7).translate(w * 0.13, h + w * 0.12, 0).rotateY(i * 1.257); bow.push(g) }
  p.add(new THREE.Mesh(mergeGeometries(bow)!, b)); return p
}

/** The clearing: a crime scene of small logistics problems. */
export function makeClearing() {
  const g = new THREE.Group(), R = rng(66)
  const put = (name: string, x: number, z: number, s: number, ry: number, o: { rx?: number; rz?: number; dy?: number; snow?: number } = {}) => scan(name, o.snow ?? 0.8).then(m => {
    m.scale.multiplyScalar(s); m.position.set(x, groundY(x, z) + (o.dy ?? 0), z); m.rotation.set(o.rx ?? 0, ry, o.rz ?? 0); g.add(m); return m })
  void put('vintage_grandfather_clock_01', 6.4, 11.6, 1.75, -0.45, { rz: -0.17, dy: -0.35 })
  void put('garden_gnome', 3.75, 12.9, 1.9, -0.25, { dy: -0.02 })
  void put('tree_stump_01', -8.4, 14.5, 1.5, 0.4); void put('wooden_barrels_01', 11, 10.2, 1.15, 0.5, { dy: -0.1 })
  void put('wooden_ladder', 8.4, 6.6, 2.3, 0.6, { rx: -0.35 })
  void put('wooden_crate_02', 5.4, 13.6, 1.7, 0.9); void put('cardboard_box_01', 7.7, 14.2, 2.1, 0.5, { snow: 0.5 }); void put('cardboard_box_01', 6.9, 13.0, 1.6, -0.7, { snow: 0.5 })
  void put('vintage_suitcase', -7.0, 11.4, 1.0, 0.35, { snow: 0.45 })
  for (let i = 0; i < 9; i++) { const a = R() * 6.28, r = 16 + R() * 13, x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.abs(x) > 3.5) void put('moon_rock_02', x, z, 3 + R() * 6, R() * 6, { dy: -0.2, snow: 1 }) }
  const tag = makeSign([['STAGIAIRE', 110], ['non rémunéré', 64]], 1.05, 0.5); tag.scale.setScalar(0.62); tag.position.set(4.55, groundY(4.5, 13.1), 13.1); tag.rotation.y = -0.25; g.add(tag)
  void put('standing_chalkboard_01', -8.2, 9.4, 1.75, 0.5, { snow: 0.6 }).then(b => {
    const w = writing([['JOURS SANS', 86], ['ACCIDENT', 86], ['0', 190]], 1, 1.15, '#e8ece6'); w.name = 'chalk'; b.add(w); w.position.set(0, 0.95, 0.215); w.rotation.x = -0.2; w.scale.setScalar(0.62) })

  // Parcels: satin paper, real ribbon loops; one of them is trying to leave.
  const papers = [['#8d1420', '#F5C76A'], ['#164B38', '#F4F5F8'], ['#1c3566', '#8DEBFF'], ['#d8c9a8', '#C62939']].map(([a, b]) => [std({ color: a, roughness: 0.42, envMapIntensity: 1.1 }, { snow: 0.7 }), std({ color: b, roughness: 0.28, metalness: 0.25 }, { snow: 0.5 })])
  const parcel = (w: number, h: number, d: number, k: number) => makeParcel(w, h, d, papers[k % 4][0], papers[k % 4][1])
  const spots = [[4.9, 10.2, 1], [6.0, 9.6, 0.8], [5.5, 10.9, 0.62], [-3.4, 9.6, 0.7], [-7.4, 13.2, 0.55], [8.9, 12.6, 0.9], [9.6, 13.7, 0.6]]
  spots.forEach(([x, z, s], i) => { const p = parcel(s * (0.9 + R() * 0.4), s * (0.6 + R() * 0.6), s * (0.9 + R() * 0.3), i); p.position.set(x, groundY(x, z) - 0.06, z); p.rotation.set((R() - 0.5) * 0.15, R() * 3, (R() - 0.5) * 0.15); g.add(p) })
  const runaway = new THREE.Group(), rb = parcel(0.62, 0.5, 0.62, 2); rb.position.y = 0.34; runaway.add(rb)
  const legs = [-1, 1].map(s => { const l = new THREE.Mesh(taperTube([[0, 0.36, 0], [0, 0.18, 0.03], [0, 0.04, 0], [0, 0.03, 0.14]].map(p => new THREE.Vector3(...(p as [number, number, number]))), t => 0.032 + t * 0.022, 8, 6), std({ color: '#1a1414', roughness: 0.5 })); l.position.x = s * 0.16; runaway.add(l); return l })
  g.add(runaway)

  const s1 = makeSign([['PÔLE NORD', 104], ['demi-tour conseillé', 58]]), s2 = makeSign([['LUTINS', 84], ['Démission interdite', 60], ['sur la pelouse', 60]])
  s1.position.set(trailX(92) + 3.6, 0, 92); s1.rotation.y = -0.35; s2.position.set(trailX(62) - 3.7, 0, 62); s2.rotation.y = 0.45
  for (const s of [s1, s2]) { s.position.y = groundY(s.position.x, s.position.z); g.add(s) }
  return { group: g, update(t: number) {
    const c = (t * 0.07) % 1, x = 11.5 - c * 26, z = 17.4 + Math.sin(t * 0.8) * 0.5, go = Math.sin(t * 0.9) > -0.55 ? 1 : 0
    runaway.position.set(x, groundY(x, z) + Math.abs(Math.sin(t * 11)) * 0.07 * go, z); runaway.rotation.set(0, -Math.PI / 2 + Math.sin(t * 1.3) * 0.2, Math.sin(t * 11) * 0.09 * go); legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 11 + i * Math.PI) * 0.7 * go }) } }
}

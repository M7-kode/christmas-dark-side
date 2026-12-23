import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Quality } from '../core/quality'
import { fbm, FOG_GLSL, rng, smooth, U } from '../core/shared'
import { dress, haloMaterial, std, tex } from '../world/materials'
import { scan } from '../world/props'
import { taperTube } from '../world/forest'

export const WALL = 13.2, TOP = 19
/** Places something on the ring around the visitor. az 0 = straight ahead, positive = right. Local +z faces the visitor. */
export function station(az: number, r: number, y = 0) { const g = new THREE.Group(); g.position.set(Math.sin(az) * r, y, -Math.cos(az) * r); g.rotation.y = -az; return g }
export const HOLE = station(0.83, 8.7).position
/** Uniforms of the living interior: heartbeat phase, power of the lamps, hunger of the pit. */
export const W = { beat: { value: 0 }, power: { value: 1 }, pit: { value: 0.5 } }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** Inner radius of the hollow trunk: buttressed at the foot, narrowing to a knot-hole at the top. */
export function wallR(a: number, y: number) {
  const k = y / TOP; return WALL * (1 - 0.70 * smooth(0.42, 1, k)) + Math.sin(a * 9 + Math.sin(y * 0.3) * 0.8) * 0.45 * (1 - k * 0.6) + (fbm(a * 5 + 30, y * 0.35) - 0.5) * 1.8 + 0.9 * Math.exp(-y * 1.3)
}
const HALF = 2.35 // nobody ever sees the wall behind the camera

function shell() {
  const A = 150, Y = 46, pos: number[] = [], uv: number[] = [], col: number[] = [], ix: number[] = []
  for (let j = 0; j <= Y; j++) for (let i = 0; i <= A; i++) {
    const a = (i / A * 2 - 1) * HALF, y = j / Y * TOP, r = wallR(a, y); pos.push(Math.sin(a) * r, y, -Math.cos(a) * r); uv.push(a * 3.2, y * 0.10)
    const groove = smooth(-0.6, 0.9, -(r - WALL * (1 - 0.70 * smooth(0.42, 1, y / TOP)))), s = (0.35 + 0.65 * groove) * (1 - 0.55 * smooth(5, 17, y)) * (0.45 + 0.55 * smooth(0, 2.5, y)); col.push(s, s * 0.93, s * 0.85)
  }
  for (let j = 0; j < Y; j++) for (let i = 0; i < A; i++) { const p = j * (A + 1) + i, q = p + A + 1; ix.push(p, p + 1, q, q, p + 1, q + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals()
  const m = new THREE.Mesh(g, dress(new THREE.MeshStandardMaterial({ map: tex('pine_bark_col', 1, true), normalMap: tex('pine_bark_nor', 1), normalScale: new THREE.Vector2(1.5, 1.5), color: '#c98a5c', roughness: 0.72, vertexColors: true, side: THREE.DoubleSide }), { rim: 0.05 })); m.receiveShadow = true; return m
}

/** Ribs that are beams, or beams that are ribs, and between them the sap, beating. */
function ribs() {
  const R = rng(41), wood: THREE.BufferGeometry[] = [], sap: THREE.BufferGeometry[] = []
  for (let i = 0; i < 15; i++) {
    const a = (i / 14 * 2 - 1) * 2.15 + (R() - 0.5) * 0.06, pts = Array.from({ length: 9 }, (_, k) => { const y = -0.4 + k / 8 * (TOP - 1), aa = a + Math.sin(k * 1.1 + i) * 0.03, r = wallR(aa, Math.max(0, y)) - 0.35 - 0.5 * Math.exp(-k); return V(Math.sin(aa) * r, y, -Math.cos(aa) * r) })
    wood.push(taperTube(pts, t => 0.62 * (1 - t * 0.6) * (1 + 0.14 * Math.sin(t * 34 + i)) + 0.5 * Math.exp(-t * 14), 30, 9))
    for (let k = 0; k < 2; k++) { const b = a + 0.09 + k * 0.10 + R() * 0.02, q = Array.from({ length: 10 }, (_, n) => { const y = n / 9 * (9 + R() * 1.5) , c = b + Math.sin(n * 0.9 + i * 2 + k) * 0.016 + Math.sin(n * 2.7 + i) * 0.006, r = wallR(c, y) - 0.10; return V(Math.sin(c) * r, y, -Math.cos(c) * r) }); sap.push(taperTube(q, t => 0.055 * (1 - t * 0.8) + 0.010, 34, 5)) }
  }
  const wm = new THREE.Mesh(mergeGeometries(wood)!, std({ map: tex('pine_bark_col', 1, true), normalMap: tex('pine_bark_nor', 1), color: '#b9794c', roughness: 0.65 }, { rim: 0.10 })); wm.castShadow = false; wm.receiveShadow = true
  const sm = new THREE.Mesh(mergeGeometries(sap)!, new THREE.ShaderMaterial({ uniforms: { uB: W.beat, uP: W.pit, uFogC: U.fogColor, uFogD: { value: 0 } }, vertexShader: 'varying vec2 vUv; varying float vD; void main(){ vUv = uv; vec4 m = modelViewMatrix*vec4(position,1.); vD = -m.z; gl_Position = projectionMatrix*m; }',
    fragmentShader: `varying vec2 vUv; varying float vD; uniform float uB, uP, uFogD; uniform vec3 uFogC; ${FOG_GLSL}
      float pulse(float x){ x = fract(x) - 0.3; return exp(-x*x*70.0) + 0.55*exp(-(x-0.2)*(x-0.2)*160.0); }
      void main(){ float p = pulse(uB - vUv.x*0.9); vec3 c = mix(vec3(0.20,0.045,0.008), vec3(2.6,0.85,0.12), p) * (1.0 - 0.7*vUv.x) * (0.55 + 0.9*uP); gl_FragColor = vec4(applyFog(c, vD), 1.0); }` }))
  const g = new THREE.Group(); g.add(wm, sm); return g
}

/** Two galleries with lit windows, stacked with stock. */
function galleries(low: boolean) {
  const g = new THREE.Group(), R = rng(12), planks: THREE.BufferGeometry[] = [], rails: THREE.BufferGeometry[] = [], posts: THREE.BufferGeometry[] = []
  const win: THREE.Matrix4[] = [], heaps: THREE.Matrix4[] = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = V(0, 1, 0)
  for (const [y, inner] of [[5.6, 10.9], [9.6, 9.9]]) {
    const n = 58; for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n * 2 - 1) * 2.0, b = new THREE.BoxGeometry(inner * 2 * 2.0 / n * 0.95, 0.12, 2.6); b.translate(0, y + (R() - 0.5) * 0.05, -(inner + 1.3)); b.rotateY(-a); planks.push(b); if (i % 2 === 0) { const p = new THREE.CylinderGeometry(0.035, 0.045, 0.95, 5); p.translate(0, y + 0.5, -(inner + 0.12)); p.rotateY(-a); posts.push(p) } }
    for (const h of [0.55, 0.98]) rails.push(taperTube(Array.from({ length: 26 }, (_, i) => { const a = (i / 25 * 2 - 1) * 2.0; return V(Math.sin(a) * (inner + 0.12), y + h + Math.sin(i * 1.7) * 0.05, -Math.cos(a) * (inner + 0.12)) }), () => 0.05, 90, 5))
    for (let i = 0; i < 11; i++) { const a = (i / 10 * 2 - 1) * 1.75 + (R() - 0.5) * 0.08, r = wallR(a, y + 1.4) - 0.22; win.push(M.compose(V(Math.sin(a) * r, y + 1.45, -Math.cos(a) * r), Q.setFromAxisAngle(Y, -a), V(0.8 + R() * 0.3, 1 + R() * 0.35, 1)).clone()) }
    for (let i = 0; i < (low ? 34 : 54); i++) { const a = (R() * 2 - 1) * 1.85, r = inner + 0.9 + R() * 1.1, s = 0.35 + R() * 0.65; heaps.push(M.compose(V(Math.sin(a) * r, y + 0.06, -Math.cos(a) * r), Q.setFromAxisAngle(Y, -a + (R() - 0.5)), V(s, s * (0.6 + R() * 0.7), s)).clone()) }
  }
  // Mountains of parcels against the wall, on the floor.
  for (let i = 0; i < (low ? 80 : 130); i++) { const c = [-0.70, -0.27, 1.02, 1.62, -1.62, 1.45][i % 6], a = c + (R() - 0.5) * 0.26, l = Math.floor(R() * R() * 5), s = 0.65 + R() * 0.75, r = 12.2 - l * 0.12 - R() * 0.9; heaps.push(M.compose(V(Math.sin(a) * r, l * 0.72, -Math.cos(a) * r), Q.setFromAxisAngle(Y, -a + (R() - 0.5) * 0.7), V(s, s * (0.65 + R() * 0.4), s)).clone()) }
  const wood = std({ map: tex('weathered_brown_planks_col', 0.6, true), color: '#a9714a', roughness: 0.8 }, { rim: 0.12 }), a = new THREE.Mesh(mergeGeometries(planks)!, wood); a.receiveShadow = true
  g.add(a, new THREE.Mesh(mergeGeometries([...rails, ...posts].map(x => { const k = x.toNonIndexed(); return k }))!, std({ color: '#5a3520', roughness: 0.7 }, { rim: 0.2 })))
  // Windows: arched, mullioned, someone always home.
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 96; const x = cv.getContext('2d')!; x.beginPath(); x.moveTo(6, 96); x.lineTo(6, 34); x.arc(32, 34, 26, Math.PI, 0); x.lineTo(58, 96); x.fillStyle = '#fff'; x.fill(); x.globalCompositeOperation = 'destination-out'; x.fillRect(29, 0, 6, 96); x.fillRect(0, 50, 64, 5); x.fillRect(0, 76, 64, 4)
  const wt = new THREE.CanvasTexture(cv), wm = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.8, 1.2), new THREE.MeshBasicMaterial({ map: wt, transparent: true, alphaTest: 0.4, color: new THREE.Color(2.6, 1.25, 0.32) }), win.length), c = new THREE.Color(); win.forEach((m, i) => { wm.setMatrixAt(i, m); wm.setColorAt(i, c.setScalar(R() < 0.2 ? 0.12 : 0.6 + R() * 0.7)) }); g.add(wm)
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0); const rb = mergeGeometries([new THREE.BoxGeometry(1.015, 1.02, 0.14), new THREE.BoxGeometry(0.14, 1.021, 1.015), new THREE.TorusGeometry(0.15, 0.04, 5, 10).rotateZ(0.7).translate(0.13, 0.62, 0), new THREE.TorusGeometry(0.15, 0.04, 5, 10).rotateZ(0.7).translate(0.13, 0.62, 0).rotateY(2.1), new THREE.TorusGeometry(0.15, 0.04, 5, 10).rotateZ(0.7).translate(0.13, 0.62, 0).rotateY(4.2)])!; rb.translate(0, 0.5, 0)
  const H = new THREE.InstancedMesh(box, std({ roughness: 0.45 }, { rim: 0.2 }), heaps.length), HR = new THREE.InstancedMesh(rb, std({ roughness: 0.3, metalness: 0.2 }, { rim: 0.2 }), heaps.length), P = [['#8d1420', '#F5C76A'], ['#164B38', '#F4F5F8'], ['#1c3566', '#8DEBFF'], ['#c9b48a', '#C62939'], ['#5a1530', '#F5C76A']]
  heaps.forEach((m, i) => { const p = P[Math.floor(R() * P.length)]; H.setMatrixAt(i, m); HR.setMatrixAt(i, m); H.setColorAt(i, c.set(p[0])); HR.setColorAt(i, c.set(p[1])) }); H.receiveShadow = true; g.add(H, HR); return g
}

/** The pit at the end of the line: a floor that has lips. */
function pit() {
  const g = new THREE.Group(); g.position.copy(HOLE); const wood = std({ map: tex('pine_bark_col', 1, true), normalMap: tex('pine_bark_nor', 1), color: '#a4623c', roughness: 0.42 }, { rim: 0.2, sss: 0.05 })
  const lip = new THREE.Mesh(taperTube(Array.from({ length: 25 }, (_, i) => { const a = i / 24 * 6.2832; return V(Math.sin(a) * (1.75 + Math.sin(a * 3) * 0.10), 0.12 + Math.sin(a * 5) * 0.06, Math.cos(a) * (1.75 + Math.cos(a * 4) * 0.08)) }), t => 0.40 + 0.07 * Math.sin(t * 44), 64, 12), wood)
  const teeth: THREE.BufferGeometry[] = []; for (let i = 0; i < 17; i++) { const a = i / 17 * 6.2832, c = new THREE.ConeGeometry(0.13, 0.62 + 0.2 * Math.sin(i * 5), 6); c.rotateX(-0.75); c.translate(0, 0.62, 1.52); c.rotateY(a); teeth.push(c) }
  const tm = new THREE.Mesh(mergeGeometries(teeth)!, std({ color: '#e2cfa6', roughness: 0.4 }, { rim: 0.4 })), roots: THREE.BufferGeometry[] = []
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2, L = 2.6 + Math.sin(i * 7) * 0.9; roots.push(taperTube([V(Math.sin(a) * 1.7, 0.25, Math.cos(a) * 1.7), V(Math.sin(a + 0.15) * 2.4, 0.12, Math.cos(a + 0.15) * 2.4), V(Math.sin(a + 0.05) * (1.4 + L * 0.8), 0.0, Math.cos(a + 0.05) * (1.4 + L * 0.8)), V(Math.sin(a + 0.25) * (1.4 + L), -0.15, Math.cos(a + 0.25) * (1.4 + L))], t => 0.26 * (1 - t * 0.85), 14, 7)) }
  const glow = new THREE.Mesh(new THREE.CircleGeometry(1.7, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uTime: U.time, uP: W.pit, uB: W.beat }, vertexShader: 'varying vec2 p; void main(){ p = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 p; uniform float uTime, uP, uB; void main(){ float r = length(p), a = atan(p.y,p.x); float s = 0.5+0.5*sin(a*4.0 + log(r+0.05)*7.0 + uTime*1.6); float d = smoothstep(0.05,1.0,r);
      vec3 c = mix(vec3(0.02,0.003,0.0), vec3(3.2,0.95,0.12)*(0.4+0.6*s), d*d) + vec3(1.6,0.5,0.06)*exp(-fract(uB)*7.0)*d; gl_FragColor = vec4(c*(0.3+1.5*uP), 1.0); }` })); glow.position.y = 0.06
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), haloMaterial('#ff7a22', 0.5, 2.4)); halo.scale.setScalar(3.0); halo.position.y = 2.5
  const jaw = new THREE.Group(); jaw.add(lip, tm); g.add(jaw, new THREE.Mesh(mergeGeometries(roots)!, wood), glow, halo); return { group: g, jaw, halo }
}

/** The thing hanging from the ceiling. Do not pull it. */
function uvula() {
  const pivot = new THREE.Group(); pivot.position.set(0, 13.6, -4.2)
  const m = std({ color: '#c5552c', roughness: 0.16, envMapIntensity: 1.5, emissive: '#7a1f08', emissiveIntensity: 0.5 }, { rim: 0.7, rimColor: '#ffb487', sss: 0.35 })
  const drop = new THREE.Mesh(new THREE.LatheGeometry([[0.55, 0], [0.22, -0.5], [0.13, -1.6], [0.15, -2.6], [0.36, -3.2], [0.46, -3.65], [0.34, -4.05], [0.0, -4.2]].map(p => new THREE.Vector2(p[0], p[1])), 26), m); m.side = THREE.DoubleSide; pivot.add(drop); const veil = new THREE.Mesh(mergeGeometries([[1, 0], [-1, 0], [0.45, -1], [-0.45, -1]].map(([x, z]) => taperTube([V(0, -0.15, 0), V(x * 1.4, 0.35, z * 1.4), V(x * 4.6, 1.0, z * 3.0), V(x * 9, 0.4, z * 6)], t => 0.24 * (1 - t * 0.8), 18, 8)))!, m); pivot.add(veil); return { pivot, drop, at: V(0, 9.9, -4.2) }
}

/** Dust in the moonbeam that falls through the knot-hole. */
function beam(n: number) {
  const g = new THREE.Group(), cone = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 4.6, TOP, 40, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: U.time, uM: U.moon }, vertexShader: 'varying vec3 n, v; varying vec2 vUv; void main(){ vUv = uv; vec4 m = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); v = normalize(-m.xyz); gl_Position = projectionMatrix*m; }',
    fragmentShader: 'varying vec3 n, v; varying vec2 vUv; uniform float uTime, uM; void main(){ float e = pow(abs(dot(normalize(n), normalize(v))), 2.6); float s = 0.75 + 0.25*sin(vUv.x*70.0 + uTime*0.2)*sin(vUv.x*31.0 - uTime*0.13); gl_FragColor = vec4(vec3(0.20,0.36,0.70)*e*s*(0.09+0.42*pow(vUv.y,1.3))*uM, 1.0); }' })); cone.position.set(0, TOP / 2, -2); g.add(cone)
  const R = rng(5), p = new Float32Array(n * 3), k = new Float32Array(n); for (let i = 0; i < n; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * (i % 3 ? 10 : 3.5); p.set([Math.cos(a) * r, R() * 13, Math.sin(a) * r - 2], i * 3); k[i] = R() }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('k', new THREE.BufferAttribute(k, 1)); const px = { value: 700 }
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: U.time, px }, vertexShader: 'attribute float k; uniform float uTime, px; varying float a, w; void main(){ vec3 p = position; p.y = mod(p.y - uTime*(0.10+k*0.22), 13.0); p.x += sin(uTime*0.4 + k*40.0)*0.4; p.z += cos(uTime*0.33 + k*60.0)*0.4; vec4 m = modelViewMatrix*vec4(p,1.); a = smoothstep(1.0,4.0,-m.z)*(0.4+0.6*sin(uTime*(0.6+k)+k*50.0)); w = step(length(p.xz+vec2(0.,2.)), 3.6); gl_PointSize = px*(0.018+0.03*k)/-m.z; gl_Position = projectionMatrix*m; }', fragmentShader: 'varying float a, w; void main(){ float d = length(gl_PointCoord-0.5); vec3 c = mix(vec3(1.0,0.55,0.20), vec3(0.6,0.8,1.2), w); gl_FragColor = vec4(c*max(a,0.0)*smoothstep(0.5,0.0,d)*0.55, 1.0); }' })); pts.frustumCulled = false; g.add(pts)
  return { group: g, px }
}

export function makeRoom(q: Quality) {
  const g = new THREE.Group(), low = q.tier === 'low'; g.add(shell(), ribs(), galleries(low))
  const floor = new THREE.Mesh(new THREE.CircleGeometry(WALL + 1.5, 48).rotateX(-Math.PI / 2), dress(new THREE.MeshStandardMaterial({ map: tex('weathered_brown_planks_col', 9, true), normalMap: tex('weathered_brown_planks_nor', 9), roughnessMap: tex('weathered_brown_planks_rgh', 9), color: '#b58058', roughness: 1.25, envMapIntensity: 1.0 }), { rim: 0.06 })); floor.receiveShadow = true; g.add(floor)
  const p = pit(), u = uvula(), b = beam(low ? 260 : 700); g.add(p.group, u.pivot, b.group)
  // Lanterns on chains: the only honest light in the building.
  const lamps: THREE.Group[] = [], R = rng(77), chain = std({ color: '#2b2019', roughness: 0.6, metalness: 0.5 }), glow = haloMaterial('#ffa040', 0.62)
  for (const [az, r, y] of [[-1.05, 6.2, 5.4], [-0.62, 9.2, 6.6], [-0.22, 6.0, 7.4], [0.24, 8.2, 6.9], [0.62, 6.0, 5.9], [1.02, 8.6, 6.6], [1.5, 6.4, 5.4], [-1.55, 7.0, 6.2]]) {
    const l = new THREE.Group(); l.position.set(Math.sin(az) * r, 13, -Math.cos(az) * r); const L = 13 - y, c = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, L, 4), chain); c.position.y = -L / 2; const f = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 3.2, 0.9) })), h = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glow); f.scale.y = 1.6; f.position.y = -L - 0.72; h.scale.setScalar(2.1); h.position.y = -L - 0.6
    l.add(c, f, h); l.userData.k = R() * 6; void scan('wooden_lantern_01', 0).then(s => { s.scale.setScalar(1.9); s.position.y = -L - 1.06; l.add(s) }); lamps.push(l); g.add(l) }
  return { group: g, pit: p, uvula: u, px: b.px, glow, update(t: number, dt: number) {
    void dt; lamps.forEach(l => { l.rotation.z = Math.sin(t * 0.7 + l.userData.k) * 0.03; l.rotation.x = Math.cos(t * 0.6 + l.userData.k) * 0.025 }); glow.uniforms.k.value = 0.62 * W.power.value * (0.92 + 0.08 * Math.sin(t * 9))
    const b = W.beat.value % 1, k = Math.exp(-b * 8) + 0.5 * Math.exp(-Math.abs(b - 0.18) * 20); p.jaw.scale.set(1 - k * 0.025, 1 + k * 0.05, 1 - k * 0.025); (p.halo.material as THREE.ShaderMaterial).uniforms.k.value = 0.15 + 0.55 * W.pit.value + k * 0.12
    u.pivot.rotation.x = Math.sin(t * 0.8) * 0.02 } }
}

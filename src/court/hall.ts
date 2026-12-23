import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Quality } from '../core/quality'
import { fbm, rng, U } from '../core/shared'
import { dress, std, tex } from '../world/materials'
import { taperTube } from '../world/forest'

/** lamp: the warm light on the bench. alarm: 0 calm, 1 the tree is starving and the archive shakes. */
export const C = { lamp: { value: 1 }, alarm: { value: 0 } }
export const FLOOR = 10.6
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const FOG = /* glsl */`vec3 haze(vec3 c, float d){ float f = 1.0 - exp(-d*d*0.00085); return mix(c, vec3(0.012,0.030,0.075), f); }`

/** The floor is a slice of the trunk: one ring per year, every child of that year written in it. */
function slice() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!, img = x.createImageData(S, S), D = img.data
  // Noise sampled a million times was two seconds of frozen phone: tables give the same wood for a tenth of the price.
  const G = 96, warp = new Float32Array((G + 1) * (G + 1)), T = 128, grain = new Float32Array(T * T), rings = Array.from({ length: 80 }, (_, k) => fbm(k * 3.7, 1, 2))
  for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) warp[j * (G + 1) + i] = fbm((i / G - 0.47) * 6 + 9, (j / G - 0.52) * 6 + 9, 3)
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) grain[j * T + i] = fbm(i * 0.117, j * 0.117, 2)
  const bent = (i: number, j: number) => { const x = i / S * G, y = j / S * G, a = Math.floor(x), b = Math.floor(y), p = x - a, q = y - b, o = b * (G + 1) + a; return (warp[o] * (1 - p) + warp[o + 1] * p) * (1 - q) + (warp[o + G + 1] * (1 - p) + warp[o + G + 2] * p) * q }
  // Mirrored, so that the tile has no seam.
  const speck = (i: number, j: number) => { const a = i % (2 * T), b = j % (2 * T); return grain[(b < T ? b : 2 * T - 1 - b) * T + (a < T ? a : 2 * T - 1 - a)] }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u = (i / S - 0.47) * 2, v = (j / S - 0.52) * 2, a = Math.atan2(v, u), r = Math.hypot(u, v) * (1 + 0.035 * Math.sin(a * 3 + 1) + 0.02 * Math.sin(a * 7)), w = bent(i, j), k = (r + w * 0.05) * 46, f = k - Math.floor(k)
    const ring = Math.pow(f, 5), tone = 0.62 + 0.25 * rings[Math.min(79, Math.floor(k))] + 0.12 * speck(i, j), heart = Math.exp(-r * 2.1), edge = r > 0.93 ? Math.max(0.2, 1 - (r - 0.93) * 9) : 1, m = tone * (1 - 0.55 * ring) * edge * (1 - 0.32 * heart), o = (j * S + i) * 4
    D[o] = 214 * m; D[o + 1] = 156 * m * (1 - heart * 0.18); D[o + 2] = 104 * m * (1 - heart * 0.3); D[o + 3] = 255 }
  x.putImageData(img, 0, 0); x.translate(S * 0.47, S * 0.52)
  // Drying cracks, then the years, burnt in with an iron.
  const R = rng(14); x.strokeStyle = '#2a140a'; for (let i = 0; i < 9; i++) { const a = R() * 6.28, s = 0.1 + R() * 0.4, e = s + 0.15 + R() * 0.35; x.lineWidth = 1 + R() * 3; x.beginPath(); for (let k = 0; k <= 12; k++) { const t = s + (e - s) * k / 12, b = a + (R() - 0.5) * 0.03; x.lineTo(Math.cos(b) * t * S / 2, Math.sin(b) * t * S / 2) } x.stroke() }
  x.fillStyle = '#3a1c0d'; x.textAlign = 'center'; x.font = '600 25px "Grenze Gotisch Variable", serif'
  for (const [y, r, a] of [['1822', 0.19, 1.5], ['1903', 0.36, 1.9], ['1974', 0.55, 1.25], ['1999', 0.68, 1.75], ['aujourd’hui', 0.86, 1.52]] as const) { x.save(); x.rotate(a - Math.PI / 2); x.fillText(y, 0, r * S / 2); x.restore() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  const g = new THREE.Group(), N = 120, top: number[] = [0, 0, 0], uv = [0.5, 0.5], ix: number[] = [], rad = (a: number) => FLOOR * (1 + 0.03 * Math.sin(a * 5) + 0.02 * Math.sin(a * 11 + 2))
  for (let i = 0; i <= N; i++) { const a = i / N * 6.2832, r = rad(a); top.push(Math.sin(a) * r, 0, Math.cos(a) * r); uv.push(0.5 + Math.sin(a) * 0.48, 0.5 - Math.cos(a) * 0.48); if (i < N) ix.push(0, i + 1, i + 2) }
  const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(top, 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); f.setIndex(ix); f.computeVertexNormals()
  const floor = new THREE.Mesh(f, dress(new THREE.MeshStandardMaterial({ map: t, roughness: 0.42, envMapIntensity: 1.1 }), { rim: 0.05 })); floor.receiveShadow = true; g.add(floor)
  const pos: number[] = [], u2: number[] = [], i2: number[] = [], Y = 9
  for (let j = 0; j <= Y; j++) for (let i = 0; i <= N; i++) { const a = i / N * 6.2832, k = j / Y, r = rad(a) * (1 + 0.035 * Math.sin(k * Math.PI)) * (1 - k * k * 0.42) + (fbm(a * 9 + 3, k * 5) - 0.5) * 0.7 * Math.min(1, k * 4); pos.push(Math.sin(a) * r, 0.02 - k * 3.4, Math.cos(a) * r); u2.push(a * 3, k * 1.2); if (j < Y && i < N) { const p = j * (N + 1) + i, q = p + N + 1; i2.push(p, q, p + 1, p + 1, q, q + 1) } }
  const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); s.setAttribute('uv', new THREE.Float32BufferAttribute(u2, 2)); s.setIndex(i2); s.computeVertexNormals()
  g.add(new THREE.Mesh(s, std({ map: tex('pine_bark_col', 1, true), normalMap: tex('pine_bark_nor', 1), color: '#8a7466', roughness: 0.9 }, { rim: 1.1 }))); return g
}

/** One drawer, seen from inside the court: front, brass pull, label, and the box behind it. */
function drawerGeo() {
  const part = (g: THREE.BufferGeometry, k: number) => { const n = g.index ? g.toNonIndexed() : g, a = new Float32Array(n.attributes.position.count).fill(k); n.setAttribute('part', new THREE.BufferAttribute(a, 1)); return n }
  return mergeGeometries([part(new THREE.BoxGeometry(1.42, 0.62, 0.10), 0), part(new THREE.BoxGeometry(0.40, 0.055, 0.09).translate(0, -0.13, 0.10), 1), part(new THREE.PlaneGeometry(0.52, 0.17).translate(0, 0.10, 0.056), 2),
    part(new THREE.PlaneGeometry(1.3, 1.5).rotateX(-Math.PI / 2).translate(0, 0.16, -0.8), 3), part(new THREE.PlaneGeometry(1.5, 0.5).rotateY(Math.PI / 2).translate(0.68, 0, -0.8), 0), part(new THREE.PlaneGeometry(1.5, 0.5).rotateY(-Math.PI / 2).translate(-0.68, 0, -0.8), 0)])!
}
/** Towers of drawers rising out of the dark: the database. Everything moves in the vertex shader, so it costs one draw call. */
function archive(low: boolean) {
  const R = rng(1822), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = V(0, 1, 0), list: THREE.Matrix4[] = [], back: THREE.BufferGeometry[] = [], caps: THREE.BufferGeometry[] = [], towers = low ? 9 : 13
  for (let i = 0; i < towers; i++) {
    const az = (i / (towers - 1) * 2 - 1) * 2.05 + (R() - 0.5) * 0.08, r = 16.5 + (i % 3) * 4.2 + R() * 1.5, cols = 2 + Math.floor(R() * 2.6), base = -13 - R() * 3, top = 5 + R() * 13 + (i % 3) * 2.5, rows = Math.floor((top - base) / 0.7), tw = (R() - 0.5) * 0.4
    for (let c = 0; c < cols; c++) for (let y = 0; y < rows; y++) { const a = -az + tw, lx = (c - (cols - 1) / 2) * 1.5; list.push(M.compose(V(Math.sin(az) * r + Math.cos(a) * lx, base + y * 0.7, -Math.cos(az) * r - Math.sin(a) * lx), Q.setFromAxisAngle(Y, a), V(1, 1, 1)).clone()) }
    const h = rows * 0.7, w = cols * 1.5 + 0.3, b = new THREE.BoxGeometry(w, h + 0.3, 1.5); b.translate(0, base + h / 2 - 0.35, -0.86); b.rotateY(-az + tw); b.translate(Math.sin(az) * r, 0, -Math.cos(az) * r); back.push(b)
    const k = new THREE.BoxGeometry(w + 0.5, 0.28, 2.0); k.translate(0, base + h - 0.1, -0.75); k.rotateY(-az + tw); k.translate(Math.sin(az) * r, 0, -Math.cos(az) * r); caps.push(k)
  }
  const m = new THREE.InstancedMesh(drawerGeo(), new THREE.ShaderMaterial({ uniforms: { uTime: U.time, uA: C.alarm }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`attribute float part; varying float vPart, vD, vOpen, vK; varying vec3 vN, vW; uniform float uTime, uA; float h(float n){ return fract(sin(n)*43758.5453); }
      void main(){ float id = float(gl_InstanceID), k = h(id*1.73), c = fract(uTime*(0.02+0.05*k) + k*7.0); vK = k;
        float o = smoothstep(0.0,0.05,c)*(1.0-smoothstep(0.16,0.20,c))*step(0.62, h(id*3.1)); o = max(o, uA*(0.55+0.45*sin(uTime*(7.0+k*9.0)+k*50.0))); vOpen = o;
        vec3 p = position; p.z += o*1.05; vec4 w = modelMatrix*instanceMatrix*vec4(p,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix*instanceMatrix)*normal); vPart = part; vec4 v = viewMatrix*w; vD = -v.z; gl_Position = projectionMatrix*v; }`,
    fragmentShader: /* glsl */`varying float vPart, vD, vOpen, vK; varying vec3 vN, vW; uniform float uTime, uA; ${FOG}
      void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; vec3 base = vPart < 0.5 ? mix(vec3(0.085,0.052,0.040), vec3(0.15,0.085,0.055), vK) : vPart < 1.5 ? vec3(0.62,0.40,0.14) : vPart < 2.5 ? vec3(0.62,0.56,0.42) : vec3(0.5,0.42,0.3);
        vec3 L = normalize(vec3(0.0,3.0,-2.0)-vW); float d = max(dot(n,L),0.0), dist = length(vW*vec3(1.0,0.8,1.0)); vec3 col = base*(vec3(1.0,0.55,0.25)*d*(210.0/(60.0+dist*dist))*0.9 + vec3(0.13,0.26,0.52)*(0.5+0.5*n.y) + vec3(0.10,0.24,0.42)*max(dot(n,normalize(vec3(-0.5,0.8,0.5))),0.0));
        if(vPart > 2.5) col += vec3(1.6,0.85,0.28)*vOpen*(0.6+0.4*sin(uTime*3.0+vK*20.0)); if(vPart > 1.5 && vPart < 2.5) col += vec3(0.10,0.22,0.27)*step(0.93, fract(vK*17.0))*2.5; col = mix(col, col*vec3(1.6,0.5,0.4), uA*0.6);
        gl_FragColor = vec4(haze(col, vD), 1.0); }` }), list.length)
  list.forEach((t, i) => m.setMatrixAt(i, t)); m.frustumCulled = false; const g = new THREE.Group(); g.add(m)
  const plain = (c: string) => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(c) } }, vertexShader: 'varying float vD; varying vec3 n; void main(){ n = normal; vec4 v = modelViewMatrix*vec4(position,1.); vD = -v.z; gl_Position = projectionMatrix*v; }', fragmentShader: `varying float vD; varying vec3 n; uniform vec3 c; ${FOG} void main(){ gl_FragColor = vec4(haze(c*(0.6+0.5*n.y+0.25*n.z), vD), 1.0); }` })
  g.add(new THREE.Mesh(mergeGeometries(back)!, plain('#1a0f0c')), new THREE.Mesh(mergeGeometries(caps)!, plain('#4a2c1c'))); return g
}

/** Files in flight. Closed, half open, flapping: each one is late for something. */
function flock(n: number) {
  const leaf = (s: number) => { const g = new THREE.PlaneGeometry(0.62, 0.84, 1, 1).translate(0.31, 0, 0), a = new Float32Array(4).fill(s); g.setAttribute('side', new THREE.BufferAttribute(a, 1)); return g }
  const g = new THREE.InstancedBufferGeometry(), b = mergeGeometries([leaf(-1), leaf(1)])!; g.index = b.index; for (const k of ['position', 'uv', 'side']) g.setAttribute(k, b.attributes[k]); const R = rng(8), A = new Float32Array(n * 4), B = new Float32Array(n * 4)
  for (let i = 0; i < n; i++) { const s = i % 3; A.set([[9.5, 13, 18][s] + R() * 2.6, R() * 6.283, (0.05 + R() * 0.05) * (s === 1 ? -1 : 1), [4.6, 8, 3][s] + (R() - 0.5) * [3, 5, 13][s]], i * 4); B.set([R() * 9, 4 + R() * 6, R(), 0.75 + R() * 0.6], i * 4) }
  g.setAttribute('a', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: U.time, uA: C.alarm },
    vertexShader: /* glsl */`attribute float side; attribute vec4 a, b; varying vec2 vUv; varying float vD, vT; varying vec3 vN; uniform float uTime, uA;
      mat2 rot(float t){ float c = cos(t), s = sin(t); return mat2(c,-s,s,c); }
      void main(){ vUv = uv; vT = b.z; float t = uTime + b.x*10.0, f = (0.45+0.40*sin(t*b.y))*side + 0.001; vec3 p = position; p.xz = vec2(p.x*sin(f)*1.0, p.x*cos(f)); vec3 n = vec3(cos(f), 0.0, -sin(f)); p *= b.w; p.yz = rot(1.15 + 0.3*sin(t*0.7))*p.yz; n.yz = rot(1.15)*n.yz;
        float th = a.y + uTime*a.z*(1.0+uA*7.0); p.xz = rot(th + (a.z > 0.0 ? 0.0 : 3.1416))*p.xz; n.xz = rot(th)*n.xz; vec3 w = p + vec3(sin(th)*a.x, a.w + sin(t*0.6)*0.7 - uA*uA*mod(uTime*6.0+b.x*4.0, 16.0)*0.6, -cos(th)*a.x);
        vN = n; vec4 v = viewMatrix*vec4(w,1.0); vD = -v.z; gl_Position = projectionMatrix*v; }`,
    fragmentShader: /* glsl */`varying vec2 vUv; varying float vD, vT; varying vec3 vN; ${FOG}
      void main(){ vec3 n = normalize(vN); vec3 c = gl_FrontFacing ? vec3(0.72,0.50,0.26) : vec3(0.80,0.77,0.68); if(vT > 0.8) c = gl_FrontFacing ? vec3(0.55,0.06,0.09) : c; else if(vT > 0.65) c = gl_FrontFacing ? vec3(0.07,0.24,0.18) : c;
        if(!gl_FrontFacing) c *= 1.0 - 0.45*step(0.5, fract(vUv.y*13.0))*step(0.12,vUv.x)*step(vUv.x,0.85)*step(0.1,vUv.y); vec3 col = c*(vec3(0.16,0.30,0.55)*(0.8+0.5*n.y) + vec3(1.0,0.58,0.28)*0.55*abs(n.z)); gl_FragColor = vec4(haze(col, vD*0.8), 1.0); }` })); m.frustumCulled = false; return m
}

/** What is left when you leave the wood behind: rings of light the size of centuries, and stars that are labels. */
function abyss() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(120, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uTime: U.time, uA: C.alarm }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */`varying vec3 d; uniform float uTime, uA; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){ vec3 v = normalize(d); vec3 c = mix(vec3(0.010,0.022,0.055), vec3(0.030,0.075,0.17), smoothstep(-0.5,0.55,v.y)); vec3 k = normalize(vec3(0.0,0.62,-1.0)); float a = acos(dot(v,k)); vec2 q = v.xy*3.0; float w = n2(q*1.3)*0.12 + n2(q*4.0)*0.02, r = (a+w)*17.0 - uTime*0.03, f = fract(r), l = smoothstep(0.75,0.97,f)*smoothstep(1.0,0.97,f);
        c += vec3(0.07,0.20,0.34)*l*exp(-a*1.7)*(0.5+n2(vec2(floor(r),1.0))) + vec3(0.10,0.24,0.42)*exp(-a*3.4)*0.8; vec2 g = vec2(atan(v.x,v.z)*42.0, v.y*52.0), i = floor(g); float s = step(0.965,h(i))*smoothstep(0.34,0.0,length(fract(g)-0.5)); c += vec3(0.8,0.9,1.0)*s*(0.35+0.35*sin(uTime*(0.5+h(i+3.0)*2.0)+h(i)*60.0));
        c = mix(c, c*vec3(2.0,0.45,0.35)+vec3(0.05,0.004,0.0), uA*0.75); c *= mix(0.42, 1.0, smoothstep(-0.35, 0.8, v.y)); gl_FragColor = vec4(c, 1.0); }` })); m.renderOrder = -10; return m
}

/** Loose roots hang under the disc: the court was sawn off something that is still alive. */
function roots() {
  const R = rng(5), l: THREE.BufferGeometry[] = []; for (let i = 0; i < 22; i++) { const a = R() * 6.283, r = 3 + R() * 5.4, L = 3 + R() * 6; l.push(taperTube([V(Math.sin(a) * r, -2.6, Math.cos(a) * r), V(Math.sin(a + 0.1) * r * 1.05, -3.6 - L * 0.3, Math.cos(a + 0.1) * r * 1.05), V(Math.sin(a - 0.1) * r * 0.9, -3.4 - L * 0.7, Math.cos(a - 0.1) * r * 0.9), V(Math.sin(a + 0.2) * r, -3.4 - L, Math.cos(a + 0.2) * r)], t => 0.34 * (1 - t * 0.9), 12, 6)) }
  return new THREE.Mesh(mergeGeometries(l)!, std({ color: '#5b4438', roughness: 0.9 }, { rim: 1.0 }))
}
export function makeHall(q: Quality) { const g = new THREE.Group(), low = q.light; g.add(abyss(), slice(), roots(), archive(low), flock(low ? 110 : 220)); return g }

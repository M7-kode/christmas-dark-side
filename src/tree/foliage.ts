import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rng } from '../core/shared'
import type { Quality } from '../core/quality'
import { baseUniforms, HEAD, std, tex } from '../world/materials'
import { taperTube } from '../world/forest'
import { EYES, GLOBES, globeCenter, MAW, spine, surface } from './shape'
import type { Bulb } from './garland'

/** A fir frond made of actual needles (one triangle each) plus a ridge of snow on the stem. */
function frondGeometry(twigs: number, needles: number) {
  const W = 0.0105 * Math.max(1, 7 / needles) // fewer needles, but wider: the frond keeps its density
  const R = rng(5), pos: number[] = [], nor: number[] = [], tip: number[] = [], snow: number[] = []
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const stem = (z: number) => V(0, 0.16 * z - 0.42 * z * z + 0.12 * z * z * z, z)
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, n: THREE.Vector3, ta: number, tc: number, s: number) => {
    for (const [p, t] of [[a, ta], [b, ta], [c, tc]] as const) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); tip.push(t); snow.push(s) }
  }
  const brush = (at: (u: number) => THREE.Vector3, dir: THREE.Vector3, n: number, size: number, t0: number) => {
    const side = V(0, 1, 0).cross(dir).normalize()
    for (let i = 0; i < n; i++) {
      const u = (i + 0.4) / n, p = at(u)
      for (const s of [-1, 1]) {
        const lift = 0.16 + R() * 0.38, d = dir.clone().multiplyScalar(0.72 + R() * 0.3).addScaledVector(side, s * (0.8 + R() * 0.25)).add(V(0, lift, 0)).normalize()
        const L = size * (0.8 + R() * 0.45) * (1 - u * 0.35), w = dir.clone().multiplyScalar(W)
        tri(p.clone().sub(w), p.clone().add(w), p.clone().addScaledVector(d, L), V(s * 0.35, 1, 0.2).normalize(), t0 + u * 0.25, t0 + u * 0.25 + 0.5, 0)
      }
    }
    tri(at(0.9), at(0.94), at(1).addScaledVector(dir, size * 0.8), V(0, 1, 0.3), t0 + 0.3, 1, 0)
  }
  const ridge = (at: (u: number) => THREE.Vector3, w: number, n: number, cross: THREE.Vector3) => {
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n, r = (u: number) => w * Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.07)) * (0.75 + 0.5 * Math.abs(Math.sin(u * 17)))
      const a = at(u0), b = at(u1), l0 = a.clone().addScaledVector(cross, -r(u0)), r0 = a.clone().addScaledVector(cross, r(u0)), l1 = b.clone().addScaledVector(cross, -r(u1)), r1 = b.clone().addScaledVector(cross, r(u1))
      const t0 = a.clone().add(V(0, r(u0) * 0.8 + 0.012, 0)), t1 = b.clone().add(V(0, r(u1) * 0.8 + 0.012, 0)), nl = cross.clone().multiplyScalar(-0.7).add(V(0, 0.7, 0)), nr = cross.clone().multiplyScalar(0.7).add(V(0, 0.7, 0))
      tri(l0, t0, l1, nl, 1, 1, 1); tri(t0, t1, l1, nl, 1, 1, 1); tri(t0, r0, t1, nr, 1, 1, 1); tri(r0, r1, t1, nr, 1, 1, 1)
    }
  }
  brush(stem, V(0, -0.1, 1).normalize(), needles * 2, 0.17, 0.05)
  ridge(u => stem(u * 0.92), 0.021, 4, V(1, 0, 0))
  for (let j = 0; j < twigs; j++) for (const s of [-1, 1]) {
    const z = 0.06 + 0.8 * (j + (s > 0 ? 0.35 : 0)) / twigs, L = 0.46 * Math.pow(1 - z, 0.75) + 0.1, d = V(s * 0.8, -0.13, 0.62).normalize(), o = stem(z)
    const at = (u: number) => o.clone().addScaledVector(d, L * u).add(V(0, -0.1 * u * u * L, 0))
    brush(at, d, needles, 0.155, 0.15 + z * 0.3)
    if (j % 3 === 0) ridge(u => at(u * 0.8), 0.014, 2, V(0.62, 0, -s * 0.8))
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1)); g.setAttribute('aSnow', new THREE.Float32BufferAttribute(snow, 1))
  return g
}

export function makeFoliage(q: Quality, bulbs: Bulb[]) {
  const R = rng(1225), geo = frondGeometry(q.twigs, q.needles)
  interface F { m: THREE.Matrix4; lit: THREE.Vector4; data: THREE.Vector4 }
  const list: F[] = [], P = new THREE.Vector3(), up = new THREE.Vector3(), eyeP = EYES.map(e => ({ p: surface(e.t, e.a, 1), r: e.r })), globes = GLOBES.map((_, i) => globeCenter(i)), seg = new THREE.Line3(), hit = new THREE.Vector3()
  let guard = 0
  while (list.length < q.fronds && guard++ < q.fronds * 12) {
    const i = list.length
    // More fronds where there is more surface (low), via a square-root law.
    const t = i < q.fronds * 0.13 ? 0.72 + 0.28 * R() : i < q.fronds * 0.34 ? 0.42 + 0.34 * R() : 0.8 * (1 - Math.sqrt(1 - R() * 0.985)) + 0.005
    const a = R() * Math.PI * 2 - Math.PI
    if (Math.abs(a) > 2.2 && (R() < 0.45 || q.tier === 'mini')) continue // the back is rarely seen
    const layer = R(), k = 0.62 + 0.33 * layer
    surface(t, a, k, P)
    const c = spine.getPoint(t), out = P.clone().sub(c).normalize(), size = (t > 0.72 ? 1.35 + 0.6 * R() : 1.95 + R() * 1.0) * (1 - t * 0.25)
    const mid = P.clone().addScaledVector(out, size * 0.5)
    if (eyeP.some(e => mid.distanceTo(e.p) < e.r * 1.25 && mid.z > 0)) continue
    const front = P.z > 0 && Math.abs(P.x) < MAW.half + 0.9 && P.y < MAW.top + 0.6
    if (front && P.y < MAW.top - 1.1) continue // the curtain hangs from the upper lip only
    const f = (t * 9) % 1, droop = t > 0.72 ? 0.25 : 0.32 + 0.5 * (1 - f) + R() * 0.25
    const dir = out.clone().multiplyScalar(Math.cos(droop)).add(new THREE.Vector3(0, -Math.sin(droop), 0)).normalize()
    up.set(0, 1, 0).addScaledVector(dir, -dir.y).normalize()
    if (up.lengthSq() < 0.1) up.set(0, 0, 1)
    seg.set(P, P.clone().addScaledVector(dir, size * 1.05)); if (globes.some(c2 => seg.closestPointToPoint(c2, true, hit).distanceTo(c2) < 1.35 + size * 0.36)) continue
    const side = up.clone().cross(dir)
    side.applyAxisAngle(dir, (R() - 0.5) * 0.7); up.copy(dir).cross(side)
    const m = new THREE.Matrix4().makeBasis(side.multiplyScalar(size * (0.95 + R() * 0.35)), up.multiplyScalar(size), dir.multiplyScalar(size)).setPosition(P)
    // Nearest bulbs actually light this frond: colour + blink phase are baked per instance.
    let best = 1e9, ph = 0, w = 0; const col = new THREE.Color(0, 0, 0)
    for (const b of bulbs) { const d2 = b.p.distanceToSquared(mid), k2 = Math.exp(-d2 / 1.5); w += k2; col.add(b.c.clone().multiplyScalar(k2)); if (d2 < best) { best = d2; ph = b.phase } }
    if (w > 0) col.multiplyScalar(Math.min(1.35, w) / w)
    const mawF = front ? Math.max(0, 1 - Math.abs(P.x) / (MAW.half + 1.2)) : 0
    list.push({ m, lit: new THREE.Vector4(col.r, col.g, col.b, ph), data: new THREE.Vector4(R(), mawF, 0.45 + 0.55 * layer, t) })
  }
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: baseUniforms(),
    vertexShader: /* glsl */`
      attribute float aTip, aSnow; attribute vec4 iLit, iData;
      varying vec3 vN, vW, vLit; varying float vTip, vSnow, vOcc, vMaw; ${HEAD}
      vec3 rotX(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(p.x, c*p.y - s*p.z, s*p.y + c*p.z); }
      void main(){
        vec3 p = position, n = normal; float tipz = p.z;
        // Wind + shaking bend the frond around its base; the mouth lifts its own fronds like a lip.
        float sway = sin(uTime*(0.9+iData.x*0.7) + iData.x*40.0)*0.03*(0.6+uWind) + sin(uTime*21.0 + iData.x*60.0)*0.16*uShake + uGust*0.03;
        float lift = -iData.y*uMaw*1.45; p = rotX(p, sway*tipz + lift); n = rotX(n, sway + lift);
        vec4 w = modelMatrix*instanceMatrix*vec4(p, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*mat3(instanceMatrix)*n);
        float wave = 0.5 + 0.5*sin(uPulse - w.y*0.55 + 1.0), own = 0.62 + 0.38*sin(uTime*1.7 + iLit.w*6.283);
        vLit = iLit.rgb*uGlow*lit(w.xyz)*mix(own, 0.25+1.5*wave*wave, uSync);
        vTip = aTip; vSnow = aSnow*step(0.35, iData.x); vOcc = iData.z; vMaw = iData.y;
        gl_Position = projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vN, vW, vLit; varying float vTip, vSnow, vOcc, vMaw; ${HEAD}
      void main(){
        vec3 V = normalize(cameraPosition - vW), N = normalize(vN); if (dot(N, V) < 0.0 && vSnow < 0.5) N = -N;
        vec3 dark = vec3(0.004,0.017,0.016), green = vec3(0.030,0.105,0.070), pale = vec3(0.075,0.185,0.125);
        vec3 alb = mix(mix(dark, green, smoothstep(0.0,0.55,vTip)), pale, smoothstep(0.6,1.0,vTip)*0.7);
        alb = mix(alb, vec3(0.42,0.50,0.64), max(vSnow, smoothstep(0.88,1.0,vTip)*0.22));
        float occ = vOcc*(0.35 + 0.65*vTip);
        float wrap = clamp((dot(N, uMoonDir)+0.45)/1.45, 0.0, 1.0);
        vec3 c = alb*vec3(0.42,0.60,1.05)*(0.30 + 0.32*N.y)*occ*1.25;                    // sky fill
        c += alb*vec3(0.75,0.92,1.35)*wrap*uMoonK*occ*1.15;                                // moon
        c += alb*vLit*(3.1*occ)*(1.0-0.62*vSnow) + vLit*0.012*vTip;                                        // garland
        float back = pow(clamp(dot(-V, uMoonDir), 0.0, 1.0), 2.0);
        c += vec3(0.16,0.27,0.42)*back*smoothstep(0.4,1.0,vTip)*uMoonK*0.55;               // translucent tips
        c += alb*vec3(1.0,0.46,0.14)*vMaw*(0.6 + 6.0*uMaw)*(1.0-0.4*vOcc);                // mouth glow from below
        c += alb*vec3(1.0,0.56,0.24)*exp(-vW.y*0.42)*0.55*uGlow;
        gl_FragColor = vec4(applyFog(c, distance(cameraPosition, vW)), 1.0);
      }`,
  }), list.length)
  const lit = new Float32Array(list.length * 4), data = new Float32Array(list.length * 4)
  list.forEach((f, i) => { mesh.setMatrixAt(i, f.m); f.lit.toArray(lit, i * 4); f.data.toArray(data, i * 4) })
  geo.setAttribute('iLit', new THREE.InstancedBufferAttribute(lit, 4)); geo.setAttribute('iData', new THREE.InstancedBufferAttribute(data, 4))
  mesh.frustumCulled = false

  // Dark core so no sky shows between fronds, with a throat carved for the mouth.
  const rows = 60, cols = 40, core = new THREE.BufferGeometry(), cp: number[] = [], ix: number[] = []
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { surface(0.02 + 0.97 * i / rows, j / cols * Math.PI * 2, 0.66, P); cp.push(P.x, P.y, P.z) }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const a = i * (cols + 1) + j, b = a + cols + 1, x = cp[a * 3], y = cp[a * 3 + 1], z = cp[a * 3 + 2]
    if (z > 0 && Math.abs(x) < MAW.half + 0.3 && y < MAW.top - 0.4) continue
    ix.push(a, a + 1, b, b, a + 1, b + 1)
  }
  core.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); core.setIndex(ix)
  const coreMesh = new THREE.Mesh(core, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: baseUniforms(),
    vertexShader: 'varying vec3 w; void main(){ w = (modelMatrix*vec4(position,1.0)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(w,1.0); }',
    fragmentShader: `varying vec3 w; ${HEAD} void main(){ gl_FragColor = vec4(applyFog(vec3(0.004,0.010,0.013) + vec3(0.02,0.008,0.002)*uGlow*exp(-w.y*0.2), distance(cameraPosition,w)),1.0); }` }))

  // Visible wood: the trunk, plus the bare crook that carries the lure.
  const wood: THREE.BufferGeometry[] = [taperTube(spine.getPoints(40).filter(p => p.y > 5.6), t => Math.max(0.1, 1.0 * (1 - t * 0.92)), 60, 10)]
  const trunk = new THREE.Mesh(mergeGeometries(wood)!, std({ color: '#6b5a4c', map: tex('pine_bark_col', 3, true), normalMap: tex('pine_bark_nor', 3), roughness: 0.95 }, { snow: 0.9 }))
  const g = new THREE.Group(); g.add(coreMesh, mesh, trunk)
  return g
}

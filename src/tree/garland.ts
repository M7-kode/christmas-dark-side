import * as THREE from 'three'
import { rng, PALETTE } from '../core/shared'
import { baseUniforms, HEAD } from '../world/materials'
import { taperTube } from '../world/forest'
import { EYES, GLOBES, globeCenter, MAW, spine, surface } from './shape'

export interface Bulb { p: THREE.Vector3; c: THREE.Color; phase: number }

export function layGarland(count: number): Bulb[] {
  const R = rng(9), out: Bulb[] = [], eyes = EYES.map(e => ({ p: surface(e.t, e.a), r: e.r })), globes = GLOBES.map((_, i) => globeCenter(i))
  const gold = new THREE.Color('#ffb648'), red = new THREE.Color('#ff2b36'), cyan = new THREE.Color(PALETTE.cyan)
  const turns = 9.5
  for (let i = 0; i < count; i++) {
    // Equal arc length: turns are wider at the bottom, so step more slowly there.
    const u = i / count, t = 0.035 + 0.93 * (1 - Math.sqrt(1 - u * 0.985)), a = t * turns * Math.PI * 2 * 0.98
    const p = surface(t, a, 1.03); p.y -= 0.18 + 0.28 * Math.abs(Math.sin(u * count * 0.35))
    const r = R(), c = r < 0.74 ? gold : r < 0.9 ? red : cyan
    if (p.z > 0 && Math.abs(p.x) < MAW.half && p.y < MAW.top - 0.2) continue
    if (eyes.some(e => p.distanceTo(e.p) < e.r * 1.35)) continue
    if (globes.some(g => p.distanceTo(g) < 1.75)) continue
    out.push({ p, c, phase: R() })
  }
  return out
}

export function makeGarland(bulbs: Bulb[]) {
  const g = new THREE.Group(), geo = new THREE.IcosahedronGeometry(0.105, 2); geo.scale(1, 1.35, 1)
  const mat = new THREE.ShaderMaterial({
    uniforms: baseUniforms(),
    vertexShader: /* glsl */`attribute vec4 iCol; varying vec3 vC, vN; varying float vD, vL; ${HEAD}
      void main(){ vec4 w = modelMatrix*instanceMatrix*vec4(position,1.0); w.x += sin(uTime*21.0+iCol.w*60.0)*0.1*uShake;
        float wave = 0.5+0.5*sin(uPulse - w.y*0.55 + 1.0), own = 0.62+0.38*sin(uTime*1.7+iCol.w*6.283);
        vL = uGlow*lit(w.xyz); vC = iCol.rgb*(0.05 + vL*mix(own, 0.15+1.9*wave*wave, uSync)*5.5); vN = normalize(mat3(viewMatrix)*mat3(instanceMatrix)*normal); vec4 mv = viewMatrix*w; vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`varying vec3 vC, vN; varying float vD, vL; ${HEAD} void main(){ float f = clamp(vN.z,0.0,1.0); vec3 c = vC*(0.35+0.9*f*f) + vec3(min(vL,1.0))*pow(f,8.0)*0.9; gl_FragColor = vec4(applyFog(c, vD*0.6), 1.0); }`,
  })
  const m = new THREE.InstancedMesh(geo, mat, bulbs.length), M = new THREE.Matrix4(), col = new Float32Array(bulbs.length * 4)
  bulbs.forEach((b, i) => { m.setMatrixAt(i, M.makeRotationZ((b.phase - 0.5) * 1.2).setPosition(b.p)); b.c.toArray(col, i * 4); col[i * 4 + 3] = b.phase })
  geo.setAttribute('iCol', new THREE.InstancedBufferAttribute(col, 4)); m.frustumCulled = false
  g.add(m)
  // Cable, broken wherever two bulbs are not neighbours (eyes, mouth).
  let run: THREE.Vector3[] = []; const wire = new THREE.MeshBasicMaterial({ color: '#05080a' })
  const flush = () => { if (run.length > 3) g.add(new THREE.Mesh(taperTube(run, () => 0.022, run.length * 2, 3), wire)); run = [] }
  bulbs.forEach((b, i) => { if (i && b.p.distanceTo(bulbs[i - 1].p) > 2.3) flush(); run.push(b.p.clone().add(new THREE.Vector3(0, 0.13, 0))) }); flush()
  return g
}

/** The lure: a star on a chain, swinging from the crook. */
export function makeStar() {
  const g = new THREE.Group(); g.position.copy(spine.getPoint(1))
  const shape = new THREE.Shape(), n = 5
  for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.52 : 1.28; shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r) }
  // Faceted star: rim points at z=0, two apexes front and back.
  const pts = shape.getPoints(), pos: number[] = []
  for (let i = 0; i < n * 2; i++) { const a = pts[i], b = pts[i + 1]; pos.push(a.x, a.y, 0, b.x, b.y, 0, 0, 0, 0.42, b.x, b.y, 0, a.x, a.y, 0, 0, 0, -0.42) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals()
  const mat = new THREE.ShaderMaterial({ uniforms: { ...baseUniforms(), uHot: { value: 0 } },
    vertexShader: 'varying vec3 vN, vP; void main(){ vN = normalize(normalMatrix*normal); vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec3 vN, vP; ${HEAD} uniform float uHot; void main(){ float l = length(vP.xy); float f = 0.25 + 0.95*abs(dot(vN, normalize(vec3(0.4,0.5,0.8))));
      vec3 c = mix(vec3(1.0,0.93,0.72), vec3(1.0,0.60,0.18), smoothstep(0.0,1.2,l)); float on = min(uGlow,2.0);
      gl_FragColor = vec4(c*f*(0.06 + on*(1.05 + 0.18*sin(uTime*2.3)) + uHot*0.9*on), 1.0); }` })
  const swing = new THREE.Group(), body = new THREE.Mesh(geo, mat); body.position.y = -3.0
  const metal = new THREE.MeshStandardMaterial({ color: '#8d6a34', metalness: 0.9, roughness: 0.4 })
  for (let i = 0; i < 9; i++) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.024, 5, 10), metal); l.position.y = -0.1 - i * 0.185; l.rotation.y = i % 2 * Math.PI / 2; l.scale.y = 1.35; swing.add(l) }
  swing.add(body); g.add(swing)
  return { group: g, swing, body, hot: mat.uniforms.uHot }
}

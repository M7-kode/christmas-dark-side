import * as THREE from 'three'
import { rng, U } from '../core/shared'
import { baseUniforms, haloMaterial, HEAD, std } from '../world/materials'
import { DIORAMAS, type Diorama } from './dioramas'
import { EYES, GLOBES, MAW, spine, surface, tAtY } from './shape'

export interface World { d: Diorama; group: THREE.Group; swing: THREE.Group; center: THREE.Vector3; out: THREE.Vector3; hover: { value: number }; found: boolean; vel: number; ang: number }
export const GLOBE_R = 1.16

export function makeWorlds() {
  const g = new THREE.Group(), worlds: World[] = []
  const light = new THREE.PointLight('#ffc27a', 0, 7, 1.6); g.add(light)
  DIORAMAS.forEach((make, i) => {
    const d = make(), [y, a] = GLOBES[i], t = tAtY(y), p = surface(t, a, 1.13), out = p.clone().sub(spine.getPoint(t)).setY(0).normalize(), hover = { value: 0 }
    const group = new THREE.Group(), swing = new THREE.Group(); group.position.copy(p).add(new THREE.Vector3(0, 1.75, 0)); group.rotation.y = Math.atan2(out.x, out.z)
    const inner = new THREE.Group(); inner.position.y = -1.75; swing.add(inner); group.add(swing)
    const uni = { ...baseUniforms(), uHover: hover, uTint: { value: new THREE.Color(d.light) } }
    const back = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_R * 0.985, 36, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: uni,
      vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `varying vec3 p; ${HEAD} uniform vec3 uTint; uniform float uHover; void main(){ float d = length(p - vec3(0.0,0.05,-1.1)); vec3 c = uTint*uTint*(0.85*exp(-d*1.7)+0.03); c += vec3(0.02,0.04,0.09)*smoothstep(-0.2,1.0,p.y);
        gl_FragColor = vec4(c*(0.55+0.9*uHover)*(0.15+0.85*min(uGlow,1.2)), 1.0); }` }))
    const glass = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_R, 48, 32), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: uni,
      vertexShader: 'varying vec3 n, v, w; void main(){ vec4 m = modelViewMatrix*vec4(position,1.0); n = normalize(normalMatrix*normal); v = normalize(-m.xyz); w = position; gl_Position = projectionMatrix*m; }',
      fragmentShader: /* glsl */`varying vec3 n, v, w; ${HEAD} uniform vec3 uTint; uniform float uHover;
        void main(){ vec3 N = normalize(n); float f = pow(1.0 - max(dot(N, normalize(v)), 0.0), 2.6);
          vec3 r = reflect(-normalize(v), N); vec2 wq = abs(r.xy - vec2(-0.62,0.66)); float win = smoothstep(0.10,0.085,max(wq.x, wq.y))*smoothstep(0.008,0.016,min(wq.x,wq.y))*step(0.0, r.z); float soft = pow(max(dot(r, normalize(vec3(0.6,0.35,0.6))),0.0), 18.0);
          vec3 irid = 0.5+0.5*cos(6.283*(f*1.1 + vec3(0.0,0.33,0.60)) + w.y*1.5);
          vec3 c = mix(vec3(0.28,0.45,0.75), uTint, 0.45)*f*(0.75+1.3*uHover) + irid*f*0.16 + vec3(0.95,0.98,1.0)*win*0.55 + vec3(1.0,0.75,0.45)*soft*0.35*min(uGlow,1.0);
          gl_FragColor = vec4(c, clamp(f*0.75 + win*0.45 + soft*0.2, 0.0, 1.0)); }` })); glass.renderOrder = 4
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.22, 20), std({ color: '#d9a441', metalness: 0.95, roughness: 0.28, envMapIntensity: 2 })); cap.position.y = GLOBE_R + 0.06
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 20), cap.material); ring.position.y = GLOBE_R + 0.26
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 5), new THREE.MeshBasicMaterial({ color: '#7c1220' })); cord.position.y = GLOBE_R + 0.6
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), haloMaterial(d.light, 0.32, 2.6)); halo.scale.setScalar(2.7); halo.position.z = -1.35
    d.group.scale.setScalar(1.1); d.group.position.y = -0.03; inner.add(back, d.group, glass, cap, ring, cord, halo); g.add(group)
    worlds.push({ d, group, swing, center: p.clone(), out, hover, found: false, vel: 0, ang: 0 })
  })
  return { group: g, worlds, light }
}

/** Ordinary glass balls: still ring, swing and glitter when touched. */
export function makeBaubles(count = 96) {
  const R = rng(2), geo = new THREE.SphereGeometry(1, 22, 16), mat = std({ color: '#ffffff', metalness: 0.92, roughness: 0.13, envMapIntensity: 2.1 }, { rim: 0.8 }), pts: { p: THREE.Vector3; /** Where it really is, adrift or not. */ at: THREE.Vector3; r: number; c: THREE.Color; push: number }[] = []
  const cols = ['#b01024', '#b01024', '#e0a63c', '#e0a63c', '#0f5a3c', '#c8d6ea', '#274f9c'].map(c => new THREE.Color(c)), keep = [...EYES.map(e => ({ p: surface(e.t, e.a), r: e.r * 1.7 })), ...GLOBES.map(([y, a]) => ({ p: surface(tAtY(y), a, 1.1), r: 2.1 }))]
  let guard = 0; while (pts.length < count && guard++ < 2000) {
    const t = 0.05 + 0.75 * (1 - Math.sqrt(1 - R() * 0.96)), a = (R() - 0.5) * 4.4, r = 0.17 + R() * 0.2, p = surface(t, a, 1.02); p.y -= 0.45 + r
    if (keep.some(k => k.p.distanceTo(p) < k.r) || (Math.abs(p.x) < MAW.half + 0.6 && p.y < MAW.top + 0.4 && p.z > 0) || p.y < 1.1 || pts.some(q => q.p.distanceTo(p) < q.r + r + 0.5)) continue
    pts.push({ p, at: p.clone(), r, c: cols[Math.floor(R() * cols.length)], push: 0 })
  }
  const m = new THREE.InstancedMesh(geo, mat, pts.length), capM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.28, 0.26, 10), std({ color: '#d9a441', metalness: 0.95, roughness: 0.3, envMapIntensity: 2 }), pts.length), M = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), s = new THREE.Vector3(), o = new THREE.Vector3()
  pts.forEach((b, i) => m.setColorAt(i, b.c)); m.frustumCulled = capM.frustumCulled = false
  const g = new THREE.Group(); g.add(m, capM); let hot = -1; const hc = new THREE.Color(), drift = { lift: 0, spin: 0 }
  return { group: g, pts, /** Weightlessness: how far they float from the tree, and how far around it they have gone. */ drift, setHot(i: number) { if (i === hot) return; if (hot >= 0) m.setColorAt(hot, pts[hot].c); hot = i; if (i >= 0) m.setColorAt(i, hc.copy(pts[i].c).multiplyScalar(2.4).addScalar(0.12)); m.instanceColor!.needsUpdate = true },
    update(t: number, dt: number) { pts.forEach((b, i) => { b.push *= Math.exp(-dt * 1.7); const w = Math.sin(t * 1.1 + i) * 0.035 + Math.sin(t * 7.5) * b.push * 0.7 + Math.sin(t * 19 + i) * 0.22 * U.shake.value; q.setFromEuler(e.set(w * 0.6, 0, w)); o.set(0, -(b.r + 0.35), 0).applyQuaternion(q); o.add(b.p); o.y += b.r + 0.35; if (drift.lift > 0) { const k = drift.lift, a = Math.atan2(b.p.x, b.p.z) + k * (drift.spin + Math.sin(t * 0.31 + i * 1.7) * 0.16), R = Math.hypot(b.p.x, b.p.z) + k * (1.5 + (i % 5) * 0.55 + Math.sin(t * 0.5 + i) * 0.4), y = o.y + k * Math.sin(t * 0.6 + i * 2.3) * 0.75; o.set(o.x - b.p.x + Math.sin(a) * R, y, o.z - b.p.z + Math.cos(a) * R) } b.at.copy(o); m.setMatrixAt(i, M.compose(o, q, s.setScalar(b.r))); o.y += b.r * 1.03; capM.setMatrixAt(i, M.compose(o, q, s)) }); m.instanceMatrix.needsUpdate = capM.instanceMatrix.needsUpdate = true } }
}

/** One particle pool for every burst: glitter, dislodged snow, sparks. */
export class Bursts {
  points: THREE.Points; private n = 420; private i = 0; private pos = new Float32Array(this.n * 3); private col = new Float32Array(this.n * 4); private vel = new Float32Array(this.n * 3); private life = new Float32Array(this.n); private grav = new Float32Array(this.n); private size = new Float32Array(this.n); readonly px = { value: 1 }
  constructor() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('s', new THREE.BufferAttribute(this.size, 1)); this.pos.fill(-999)
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uPx: this.px },
      vertexShader: 'attribute vec4 c; attribute float s; varying vec4 vc; uniform float uPx; void main(){ vc = c; vec4 m = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*m; gl_PointSize = clamp(s*uPx/-m.z, 1.0, 60.0); }',
      fragmentShader: 'varying vec4 vc; void main(){ float d = length(gl_PointCoord-0.5)*2.0; gl_FragColor = vec4(vc.rgb, vc.a*smoothstep(1.0,0.1,d)); }' })); this.points.frustumCulled = false; this.points.renderOrder = 6
  }
  emit(p: THREE.Vector3, n: number, color: THREE.Color, o: { speed?: number; grav?: number; size?: number; spread?: number; life?: number } = {}) {
    for (let k = 0; k < n; k++) { const i = this.i = (this.i + 1) % this.n, a = Math.random() * 6.283, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z), s = (o.speed ?? 2) * (0.3 + Math.random()), sp = o.spread ?? 0.1
      this.pos.set([p.x + (Math.random() - 0.5) * sp, p.y + (Math.random() - 0.5) * sp, p.z + (Math.random() - 0.5) * sp], i * 3); this.vel.set([Math.cos(a) * r * s, z * s + 0.6, Math.sin(a) * r * s], i * 3); this.col.set([color.r, color.g, color.b, 1], i * 4); this.life[i] = (o.life ?? 1.3) * (0.6 + Math.random() * 0.7); this.grav[i] = o.grav ?? 1.5; this.size[i] = (o.size ?? 0.07) * (0.5 + Math.random()) }
  }
  private asleep = false
  update(dt: number) {
    const busy = this.life.some(l => l > 0); if (!busy && this.asleep) return; this.asleep = !busy; this.points.visible = busy // one last upload, then silence
    for (let i = 0; i < this.n; i++) { if (this.life[i] <= 0) { if (this.pos[i * 3 + 1] > -900) this.pos[i * 3 + 1] = -999; continue } this.life[i] -= dt; const j = i * 3; this.vel[j + 1] -= this.grav[i] * dt; const f = Math.exp(-dt * 1.4); this.vel[j] *= f; this.vel[j + 2] *= f; for (let k = 0; k < 3; k++) this.pos[j + k] += this.vel[j + k] * dt; this.col[i * 4 + 3] = Math.min(1, this.life[i] * 2) }
    for (const a of ['position', 'c', 's']) this.points.geometry.attributes[a].needsUpdate = true
  }
}

import * as THREE from 'three'
import { rng, U } from '../core/shared'
import { baseUniforms, haloMaterial, HEAD, std, tex } from '../world/materials'
import { EYES, GLOBES, globeCenter, MAW, radius, spine, surface, TIERS } from './shape'

/** The two eyes, the mouth, and the icicles that turn out to be teeth. */
export function makeFace() {
  const g = new THREE.Group()
  const look = { value: new THREE.Vector2() }, slit = { value: 0.2 }
  EYES.forEach((e, i) => {
    const p = surface(e.t, e.a, 0.9), out = p.clone().sub(spine.getPoint(e.t)).setY(0).normalize()
    const geo = new THREE.SphereGeometry(e.r, 40, 28); geo.scale(1.12, 1, 0.55)
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { ...baseUniforms(), uOpen: U.eyes, uSmile: U.smile, uLook: look, uSlit: slit, uR: { value: e.r }, uSide: { value: i ? 1 : -1 } },
      vertexShader: 'varying vec3 vP, vN, vW; void main(){ vP = position; vN = normalize(normalMatrix*normal); vW = (modelMatrix*vec4(position,1.0)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.0); }',
      fragmentShader: /* glsl */`varying vec3 vP, vN, vW; ${HEAD} uniform float uOpen, uSmile, uSlit, uR, uSide; uniform vec2 uLook;
        float h(float n){ return fract(sin(n)*43758.5453); }
        void main(){
          vec2 p = vP.xy/uR; if (vP.z < 0.0) discard;
          float x = p.x/1.12, tilt = p.y - x*uSide*0.20*(1.0-uSmile);
          float lid = (0.80*sqrt(max(1.0-x*x, 0.0)))*uOpen;           // almond, slanted inwards: not friendly
          float upper = lid*0.80 - tilt, lower = tilt + lid*mix(0.95, -0.10, uSmile);
          if (min(upper, lower) < 0.0) discard;
          vec2 q = p - uLook*0.34; float r = length(q), a = atan(q.y, q.x);
          float fib = 0.55 + 0.45*sin(a*46.0 + sin(r*22.0)*1.4 + h(floor(a*9.0))*3.0);
          vec3 iris = mix(vec3(1.0,0.72,0.18), vec3(0.85,0.13,0.03), smoothstep(0.12,0.66,r))*(0.55+0.65*fib);
          iris *= smoothstep(0.76,0.62,r); vec3 white = vec3(0.10,0.05,0.02);
          vec3 c = mix(iris*2.7, white, smoothstep(0.64,0.76,r));
          float w = uSlit*(1.0 - pow(abs(q.y)/0.60, 2.0)); c *= smoothstep(0.0, 0.045, abs(q.x) - max(w, 0.0));
          c *= 0.25 + 0.75*smoothstep(0.0, 0.22, min(upper, lower));   // lid shadow
          vec3 rr = reflect(normalize(vW-cameraPosition), normalize(mat3(1.0)*vN)); 
          c += vec3(0.8,0.9,1.0)*smoothstep(0.10,0.05,length(p-vec2(-0.26,0.30)))*1.6 + vec3(0.2,0.3,0.5)*pow(1.0-abs(vN.z),3.0) + 0.0*rr;
          gl_FragColor = vec4(applyFog(c, distance(cameraPosition, vW)*0.55), 1.0); }`,
    }))
    m.position.copy(p).addScaledVector(out, 0.15); m.lookAt(m.position.clone().addScaledVector(out, 5).add(new THREE.Vector3(0, -1.4, 0.8))); g.add(m)
  })

  // Throat: a corridor of lamplight that recedes into the tree.
  const arch = new THREE.Shape(); const w = MAW.half, top = MAW.top - 0.35
  arch.moveTo(-w, 0); arch.quadraticCurveTo(-w, top * 0.86, 0, top); arch.quadraticCurveTo(w, top * 0.86, w, 0); arch.lineTo(-w, 0)
  const pts = arch.getPoints(16), pos: number[] = [], dep: number[] = [], idx: number[] = [], N = 10
  for (let k = 0; k <= N; k++) { const z = 7.0 - k * 1.35, s = 1 - k * 0.055; for (const p of pts) { pos.push(p.x * s, p.y * s + 0.55 + 0.07 * k, z); dep.push(k / N) } }
  for (let k = 0; k < N; k++) for (let i = 0; i < pts.length - 1; i++) { const a = k * pts.length + i, b = a + pts.length; idx.push(a, b, a + 1, b, b + 1, a + 1) }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('aD', new THREE.Float32BufferAttribute(dep, 1)); tg.setIndex(idx); tg.computeVertexNormals()
  const throatMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: baseUniforms(),
    vertexShader: 'attribute float aD; varying float vD; varying vec3 vW; void main(){ vD = aD; vW = (modelMatrix*vec4(position,1.0)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.0); }',
    fragmentShader: /* glsl */`varying float vD; varying vec3 vW; ${HEAD}
      float n(vec2 p){ return fract(sin(dot(floor(p), vec2(12.9,78.2)))*43758.5); }
      void main(){ float ribs = 0.45 + 0.55*pow(abs(sin(vD*10.0*3.1416)), 0.6);
        float grain = 0.75 + 0.25*n(vec2(atan(vW.y-2.0, vW.x)*18.0, vD*4.0));
        float flick = 0.9 + 0.1*sin(uTime*7.3)*sin(uTime*3.1);
        vec3 c = mix(vec3(0.20,0.055,0.012), vec3(1.0,0.46,0.12), pow(vD, 1.1))*ribs*grain*flick; gl_FragColor = vec4(c*(0.30 + 2.3*uMaw)*(0.25+0.75*min(uGlow,1.0)), 1.0); }` })
  g.add(new THREE.Mesh(tg, throatMat))
  const end = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5), new THREE.ShaderMaterial({ uniforms: baseUniforms(), vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec2 u; ${HEAD} void main(){ float d = length((u-vec2(0.5,0.42))*vec2(1.0,1.1)); gl_FragColor = vec4(mix(vec3(1.0,0.78,0.42), vec3(0.8,0.28,0.06), smoothstep(0.0,0.6,d))*(0.5+4.5*uMaw)*(0.2+0.8*min(uGlow,1.0)), 1.0); }` }))
  end.position.set(0, 3.1, -6.3); g.add(end)
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), haloMaterial('#ff8a30', 0.45)); halo.position.set(0, 2.6, 8.6); halo.scale.set(6.5, 5, 1); g.add(halo)

  // Icicles: small along every hem, large around the mouth.
  const ice = std({ color: '#d3e9ff', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.68, envMapIntensity: 2.2, emissive: '#16324e', emissiveIntensity: 0.5 }, { rim: 1.1 })
  const cone = new THREE.ConeGeometry(0.09, 1, 6, 3); cone.translate(0, -0.5, 0)
  const cp = cone.attributes.position as THREE.BufferAttribute; for (let i = 0; i < cp.count; i++) { const y = cp.getY(i); cp.setX(i, cp.getX(i) + Math.sin(y * 9) * 0.012) }
  const R = rng(31), spots: [THREE.Vector3, number, number][] = []
  for (let k = 1; k < TIERS - 2; k++) { const t = k / TIERS + 0.004, n = Math.round(radius(t) * 3.4); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R() * 0.3; if (Math.cos(a) < -0.4) continue; const p = surface(t, a, 1.0); p.y -= 0.35; if (GLOBES.some((_, j) => { const c = globeCenter(j); return Math.hypot(p.x - c.x, p.z - c.z) < 1.5 && p.y > c.y - 1.3 && p.y < c.y + 2.6 })) continue; spots.push([p, 0.35 + R() * 0.6, 0.6 + R() * 0.4]) } }
  const teeth = new THREE.Group(); g.add(teeth)
  for (let i = 0; i < 15; i++) {
    const u = i / 14, p = arch.getPoint(0.17 + u * 0.57), m = new THREE.Mesh(cone, ice), L = 0.7 + 1.25 * Math.sin(u * Math.PI) * (i % 2 ? 0.62 : 1)
    m.position.set(p.x * 1.04, p.y + 0.85, 8.15 + Math.sin(u * Math.PI) * 0.5); m.scale.set(1.9, L, 1.9); m.rotation.z = (u - 0.5) * -0.25; teeth.add(m)
  }
  const inst = new THREE.InstancedMesh(cone, ice, spots.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion()
  spots.forEach(([p, L, w2], i) => inst.setMatrixAt(i, M.compose(p, Q, new THREE.Vector3(w2, L, w2)))); inst.frustumCulled = false; g.add(inst)

  // Threshold planks: someone has to deliver the parcels.
  const plank = std({ map: tex('weathered_brown_planks_col', 1, true), normalMap: tex('weathered_brown_planks_nor', 1), roughness: 0.9, color: '#b99a7a' })
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.2, 5), plank); deck.position.set(0, 0.46, 7.4); deck.rotation.x = 0.05; deck.receiveShadow = true; g.add(deck)

  return { group: g, look: look.value, slit, teeth }
}

/** Small residents: pairs of eyes blinking in the dark of the branches, always turned to the visitor. */
export function makeWatchers(count = 22) {
  const R = rng(404), geo = new THREE.PlaneGeometry(1, 0.5), inst = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: baseUniforms(),
    vertexShader: /* glsl */`attribute vec3 iD; varying vec2 u; varying vec3 vI; varying float vDist; ${HEAD}
      void main(){ u = uv; vI = iD; vec4 mv = modelViewMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0); vDist = -mv.z; mv.xy += position.xy*iD.y; mv.z += 0.35; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`varying vec2 u; varying vec3 vI; varying float vDist; ${HEAD}
      void main(){ float cyc = fract(uTime*(0.05+vI.x*0.05)+vI.x*7.0); float awake = smoothstep(0.30,0.33,cyc)*smoothstep(0.98,0.95,cyc);
        float bl = 1.0 - smoothstep(0.03,0.0,abs(fract(cyc*5.0+vI.x)-0.5)); float open = awake*bl; open = max(open, step(0.05, uShake)); if (open < 0.04) discard;
        vec2 p = (u-0.5)*vec2(4.0,2.0); p.x = abs(p.x) - 1.0; p.y /= open; float r = length(p);
        float e = smoothstep(0.62,0.50,r); float pu = smoothstep(0.16,0.24, length((p - vec2(0.0,0.05))*vec2(1.6,0.75)));
        vec3 c = mix(vec3(1.0,0.72,0.25), vec3(0.45,0.92,1.0), step(0.6, vI.z)); gl_FragColor = vec4(c*pu*1.5, e*smoothstep(80.0,40.0,vDist)); }`,
  }), count), d = new Float32Array(count * 3), M = new THREE.Matrix4()
  for (let i = 0; i < count; i++) { const t = 0.06 + 0.66 * R(), a = (R() - 0.5) * 3.6, p = surface(t, a, 0.93); inst.setMatrixAt(i, M.makeTranslation(p.x, p.y, p.z)); d.set([R(), 0.34 + R() * 0.3, R()], i * 3) }
  geo.setAttribute('iD', new THREE.InstancedBufferAttribute(d, 3)); inst.frustumCulled = false; inst.renderOrder = 2
  return inst
}

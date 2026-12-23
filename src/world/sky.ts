import * as THREE from 'three'
import { U } from '../core/shared'
import { baseUniforms, HEAD, haloMaterial } from './materials'

export const MOON_POS = new THREE.Vector3(-34, 46, -92)

export function makeSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: baseUniforms(),
    vertexShader: /* glsl */`varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`varying vec3 d; ${HEAD}
      float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float n(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ return n(p)*.5+n(p*2.1+3.)*.25+n(p*4.3+7.)*.125; }
      void main(){
        vec3 v = normalize(d); float y = max(v.y, 0.0);
        vec3 c = mix(uFogC, vec3(0.013,0.022,0.055), smoothstep(0.0, 0.55, y));
        c = mix(c, vec3(0.005,0.007,0.016), smoothstep(0.45, 1.0, y));
        // stars
        vec2 g = vec2(atan(v.x, v.z)*70.0, v.y*90.0); vec2 id = floor(g); float r = h(id);
        float st = smoothstep(0.16, 0.0, length(fract(g)-0.5-(vec2(h(id+3.),h(id+9.))-0.5)*0.6))*step(0.955, r);
        c += st*vec3(0.8,0.9,1.0)*(0.5+0.5*sin(uTime*(1.0+r*3.0)+r*90.0))*smoothstep(0.08,0.4,y)*1.3;
        // aurora: thin curtains, kept low so it never competes with the tree
        float a = atan(v.x, -v.z);
        float w = fb(vec2(a*2.2 + uTime*0.012, uTime*0.02));
        float base = 0.20 + w*0.32, hgt = (y-base);
        float cur = smoothstep(0.0,0.02,hgt)*exp(-max(hgt,0.0)*7.5)*(0.35+0.65*n(vec2(a*42.0+w*14.0, uTime*0.25)));
        c += cur*mix(vec3(0.03,0.30,0.20), vec3(0.08,0.32,0.42), y*2.0)*smoothstep(0.25,0.7,fb(vec2(a*1.4-uTime*0.01, 4.0)))*0.42;
        // clouds lit by the moon
        vec3 md = normalize(vec3(-34.0,46.0,-92.0)); float mo = max(dot(v, md), 0.0);
        float cl = smoothstep(0.35,0.75,fb(v.xz/(v.y+0.25)*2.2 + uTime*0.008));
        c += cl*pow(mo, 9.0)*vec3(0.16,0.21,0.32)*uMoonK; c += pow(mo, 60.0)*vec3(0.12,0.15,0.22)*uMoonK;
        gl_FragColor = vec4(c, 1.0);
      }`,
  })
  const s = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), m); s.frustumCulled = false; s.renderOrder = -10
  return s
}

const MOON_FRAG = (cardboard: boolean) => /* glsl */`varying vec3 vN; varying vec3 vP; uniform float uMoonK, uTime;
  float h(vec3 p){ p = fract(p*0.3183+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
  void main(){ ${cardboard
    ? `float e = n(vP*3.0)*0.08 + step(0.94, fract(vP.y*1.6))*0.10; vec3 c = vec3(0.50,0.33,0.17)*(0.85-e);`
    : `float m = n(vP*0.55)*0.6+n(vP*1.4)*0.3+n(vP*3.7)*0.15; vec3 c = mix(vec3(0.50,0.60,0.80), vec3(1.0,0.98,0.90), smoothstep(0.30,0.72,m))*(0.55+0.45*vN.z)*1.55*uMoonK;`}
    gl_FragColor = vec4(c, 1.0); }`

/** The moon hangs from a thread. That is a clue. */
export function makeMoon() {
  const group = new THREE.Group(); group.position.copy(MOON_POS)
  const vs = /* glsl */`varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix*normal); vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`
  const real = new THREE.Mesh(new THREE.SphereGeometry(7, 40, 28), new THREE.ShaderMaterial({ uniforms: { uMoonK: U.moon, uTime: U.time }, vertexShader: vs, fragmentShader: MOON_FRAG(false) }))
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), haloMaterial('#7f9fd8', 0.9, 3)); halo.scale.setScalar(26); halo.position.z = -8
  const threadMat = new THREE.MeshBasicMaterial({ color: '#5b6c92', fog: false, transparent: true, opacity: 0.55 })
  const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 90, 4), threadMat); thread.position.y = 52
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.14, 8, 20), threadMat); ring.position.y = 7.5
  const pivot = new THREE.Group(); pivot.add(real, halo, ring)
  group.add(pivot, thread)

  // Its understudy, cut out by an elf with somewhere else to be.
  const shape = new THREE.Shape()
  for (let i = 0; i <= 26; i++) { const a = i / 26 * Math.PI * 2, r = 6.4 + Math.sin(i * 7.3) * 0.28; shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r) }
  const card = new THREE.Group(); card.visible = false
  const cm = new THREE.ShaderMaterial({ uniforms: { uMoonK: U.moon, uTime: U.time }, vertexShader: vs, fragmentShader: MOON_FRAG(true) })
  const c = document.createElement('canvas'); c.width = c.height = 256
  const x = c.getContext('2d')!; x.font = '700 84px "Grenze Gotisch Variable", serif'; x.textAlign = 'center'; x.fillStyle = '#1a120a'; x.fillText('LUNE', 128, 150)
  const label = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, fog: false })); label.position.z = 0.35
  const string2 = thread.clone(); card.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false }), cm), label, string2)
  group.add(card)
  return { group, pivot, thread, card, hit: real }
}

/** Falling snow in a box that follows the camera; wrapping happens in the vertex shader (zero CPU). */
export function makeSnow(count: number) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(count * 3), s = new Float32Array(count)
  for (let i = 0; i < count; i++) { p.set([Math.random(), Math.random(), Math.random()], i * 3); s[i] = Math.random() }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1))
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...baseUniforms(), uPx: { value: 1 } },
    vertexShader: /* glsl */`attribute float s; varying float vA; varying vec3 vC; ${HEAD} uniform float uPx;
      void main(){
        vec3 B = vec3(44.0, 26.0, 44.0); vec3 q = position*B;
        q.y -= uTime*(0.7 + s*0.9); q.x += uTime*uWind*(1.0+s) + sin(uTime*0.6 + s*40.0)*0.7; q.z += cos(uTime*0.5 + s*70.0)*0.6;
        q.x += uGust*3.0*(0.4+s);
        vec3 w = mod(q - cameraPosition + B*0.5, B) - B*0.5 + cameraPosition;
        vec4 mv = viewMatrix*vec4(w, 1.0); float d = -mv.z;
        gl_Position = projectionMatrix*mv; gl_PointSize = clamp((0.05+0.09*s*s)*uPx/d, 1.0, 34.0);
        vA = smoothstep(0.4, 2.0, d)*smoothstep(24.0, 12.0, d)*mix(0.85, 0.28, smoothstep(5.0, 1.0, d));
        float r = length(w.xz); vC = mix(vec3(0.42,0.55,0.82)*(0.35+0.65*uMoonK), vec3(1.0,0.72,0.40), exp(-r*r/170.0)*min(uGlow, 1.4)*0.75);
      }`,
    fragmentShader: /* glsl */`varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord-0.5)*2.0; gl_FragColor = vec4(vC, vA*smoothstep(1.0, 0.25, d)); }`,
  })
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5
  return pts
}

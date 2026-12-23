import * as THREE from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import type { Quality } from './quality'

export const MAX_GLASS = 6
const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`

/**
 * One HDR render + one blur pyramid, used three ways: bloom, depth haze, and the frosted
 * refraction behind the glass UI. The interface bends the actual 3D image, in every browser.
 */
export class Post {
  private rt: THREE.WebGLRenderTarget
  private mips: THREE.WebGLRenderTarget[] = []
  private down: THREE.ShaderMaterial
  private up: THREE.ShaderMaterial
  readonly final: THREE.ShaderMaterial
  private quad = new FullScreenQuad()

  constructor(private renderer: THREE.WebGLRenderer, q: Quality) {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q.msaa })
    for (let i = 0; i < 5; i++) this.mips.push(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }))
    const base = { vertexShader: VERT, depthTest: false, depthWrite: false }
    this.down = new THREE.ShaderMaterial({ ...base,
      uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } },
      fragmentShader: /* glsl */`
        varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
        vec3 s(vec2 o){ vec3 c = texture2D(t, vUv + o*px).rgb; return first > 0.5 ? min(c, vec3(14.0)) : c; }
        void main(){ vec3 c = s(vec2(0.0))*4.0 + s(vec2(-1.0)) + s(vec2(1.0)) + s(vec2(1.0,-1.0)) + s(vec2(-1.0,1.0)); gl_FragColor = vec4(c/8.0, 1.0); }` })
    this.up = new THREE.ShaderMaterial({ ...base, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, transparent: true,
      uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } },
      fragmentShader: /* glsl */`
        varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
        vec3 s(float x, float y){ return texture2D(t, vUv + vec2(x,y)*px).rgb; }
        void main(){ vec3 c = (s(-2.,0.)+s(2.,0.)+s(0.,2.)+s(0.,-2.) + 2.0*(s(-1.,1.)+s(1.,1.)+s(1.,-1.)+s(-1.,-1.)))/12.0; gl_FragColor = vec4(c, 0.55); }` })
    this.final = new THREE.ShaderMaterial({ ...base, defines: q.msaa ? {} : { FXAA: 1 },
      uniforms: {
        t: { value: null }, b: { value: null }, f: { value: null }, res: { value: new THREE.Vector2() }, time: { value: 0 },
        bloom: { value: 0.2 }, fade: { value: 1 }, flash: { value: 0 }, tint: { value: new THREE.Vector3(1, 0.86, 0.6) }, bars: { value: 0 }, aberration: { value: 0 },
        light: { value: new THREE.Vector2(0, 1) },
        rect: { value: Array.from({ length: MAX_GLASS }, () => new THREE.Vector4()) },
        prop: { value: Array.from({ length: MAX_GLASS }, () => new THREE.Vector4()) }, // radius, opacity, hover, tint
      },
      fragmentShader: /* glsl */`
        varying vec2 vUv; uniform sampler2D t, b, f; uniform vec2 res, light; uniform vec3 tint; uniform float time, bloom, fade, flash, bars, aberration;
        uniform vec4 rect[${MAX_GLASS}]; uniform vec4 prop[${MAX_GLASS}];
        float box(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
        vec3 film(vec3 x){ x *= 0.92; return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
        float hash(vec2 p){ p = fract(p*vec2(443.897, 441.423)); p += dot(p, p.yx+19.19); return fract((p.x+p.y)*p.x); }
        float lm(vec3 c){ return dot(min(c, vec3(1.0)), vec3(0.3,0.59,0.11)); }
        vec3 scene(vec2 uv){
          #ifdef FXAA
            vec2 px = 1.0/vec2(textureSize(t, 0)); vec3 m = texture2D(t, uv).rgb;
            float a = lm(texture2D(t, uv+vec2(-1.,-1.)*px).rgb), b2 = lm(texture2D(t, uv+vec2(1.,-1.)*px).rgb), c2 = lm(texture2D(t, uv+vec2(-1.,1.)*px).rgb), d = lm(texture2D(t, uv+vec2(1.,1.)*px).rgb), e = lm(m);
            float lo = min(e, min(min(a,b2),min(c2,d))), hi = max(e, max(max(a,b2),max(c2,d))); if (hi - lo < max(0.03, hi*0.12)) return m;
            vec2 dir = vec2(-((a+b2)-(c2+d)), (a+c2)-(b2+d)); float k = 1.0/(min(abs(dir.x),abs(dir.y)) + max((a+b2+c2+d)*0.03125, 0.0078)); dir = clamp(dir*k, -6.0, 6.0)*px;
            vec3 A = 0.5*(texture2D(t, uv-dir*0.1667).rgb + texture2D(t, uv+dir*0.1667).rgb), B = A*0.5 + 0.25*(texture2D(t, uv-dir*0.5).rgb + texture2D(t, uv+dir*0.5).rgb); float lb = lm(B); return (lb < lo || lb > hi) ? A : B;
          #else
            return texture2D(t, uv).rgb;
          #endif
        }
        void main(){
          vec2 p = vUv*res; vec3 c; float rim = 0.0, inside = 0.0;
          vec2 q = vUv - 0.5; float r2 = dot(q, q);
          vec2 ab = q*r2*(0.006 + aberration);
          c = scene(vUv); if (r2 > 0.08 || aberration > 0.0) { c.r = texture2D(t, vUv+ab).r; c.b = texture2D(t, vUv-ab).b; }
          c = mix(c, texture2D(b, vUv).rgb, bloom);
          for (int i = 0; i < ${MAX_GLASS}; i++){
            vec4 R = rect[i], P = prop[i]; if (P.y < 0.01) continue;
            vec2 d = p - R.xy; float sd = box(d, R.zw, P.x);
            if (sd > 1.5) { c *= 1.0 - 0.28*P.y*exp(-max(sd,0.0)*0.09); continue; }
            // Surface slope of a rounded slab: flat in the middle, steep at the rim.
            float e = min(P.x*0.95, 24.0), k = clamp(1.0 + sd/e, 0.0, 1.0);
            vec2 n = normalize(vec2(box(d+vec2(1.,0.), R.zw, P.x)-box(d-vec2(1.,0.), R.zw, P.x), box(d+vec2(0.,1.), R.zw, P.x)-box(d-vec2(0.,1.), R.zw, P.x)) + 1e-5);
            float bend = k*k*k; vec2 off = -n*bend*(34.0 + 14.0*P.z)/res;
            vec3 g = vec3(texture2D(f, vUv+off*1.10).r, texture2D(f, vUv+off).g, texture2D(f, vUv+off*0.90).b);
            vec3 sharp = texture2D(t, vUv+off).rgb; g = mix(g, min(sharp, vec3(3.0)), 0.18);
            g = g*(0.62 + 0.25*P.z) + vec3(0.018,0.026,0.045)*(1.0 + P.z);
            float edge = smoothstep(2.2, 0.0, abs(sd + 1.0));
            float li = pow(abs(dot(n, normalize(light))), 3.0);
            g += edge*(0.10 + 0.85*li)*vec3(0.85,0.95,1.0);
            g += bend*0.10*max(dot(n, normalize(light)), 0.0);
            g += P.w*vec3(0.30,0.17,0.05);
            float a = smoothstep(1.0, -0.5, sd)*P.y; c = mix(c, g, a);
          }
          c *= 1.0 - 1.05*r2;                                        // vignette
          c += flash*tint;
          c = film(c);
          float l = dot(c, vec3(0.3,0.59,0.11));
          c = mix(c, c*vec3(0.90,0.98,1.14), (1.0-l)*0.55);           // cold shadows
          c = pow(c, vec3(1.0/2.2));
          c += (hash(p + fract(time)*91.7) - 0.5)*0.028;              // grain, also hides banding
          c *= fade;
          c *= step(bars, vUv.y)*step(bars, 1.0 - vUv.y);
          gl_FragColor = vec4(c, 1.0);
        }` })
  }

  resize(w: number, h: number, cssW: number, cssH: number) {
    this.rt.setSize(w, h)
    let mw = w, mh = h
    for (const m of this.mips) { mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1); m.setSize(mw, mh) }
    this.final.uniforms.res.value.set(cssW, cssH)
  }

  render(scene: THREE.Scene, camera: THREE.Camera) {
    const r = this.renderer
    r.setRenderTarget(this.rt); r.render(scene, camera)
    const auto = r.autoClear; r.autoClear = false
    let src = this.rt.texture
    this.quad.material = this.down
    this.mips.forEach((m, i) => {
      this.down.uniforms.t.value = src; this.down.uniforms.first.value = i === 0 ? 1 : 0
      const w = i ? this.mips[i - 1] : this.rt
      this.down.uniforms.px.value.set(1 / w.width, 1 / w.height)
      r.setRenderTarget(m); this.quad.render(r); src = m.texture
    })
    this.quad.material = this.up
    for (let i = this.mips.length - 1; i > 0; i--) {
      const s = this.mips[i]
      this.up.uniforms.t.value = s.texture; this.up.uniforms.px.value.set(0.5 / s.width, 0.5 / s.height)
      r.setRenderTarget(this.mips[i - 1]); this.quad.render(r)
    }
    const u = this.final.uniforms
    u.t.value = this.rt.texture; u.b.value = this.mips[0].texture; u.f.value = this.mips[1].texture
    this.quad.material = this.final
    r.setRenderTarget(null); this.quad.render(r)
    r.autoClear = auto
  }
}

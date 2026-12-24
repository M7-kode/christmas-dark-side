import * as THREE from 'three'
import { U, FOG_GLSL } from '../core/shared'

const loader = new THREE.TextureLoader()
const sheets = new Map<string, { first: THREE.Texture; copies: THREE.Texture[] }>()
/** One image, one upload: every use shares the same source and only differs by its repeat. */
export function tex(name: string, repeat = 1, srgb = false) {
  const key = name + srgb; let s = sheets.get(key)
  if (!s) { const copies: THREE.Texture[] = []; s = { copies, first: loader.load(`${import.meta.env.BASE_URL}tex/${name}.webp`, () => copies.forEach(c => { c.needsUpdate = true })) }; sheets.set(key, s) }
  const t = s.first.clone(); if (s.first.image) t.needsUpdate = true; s.copies.push(t)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 4
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}

export interface DressOptions { snow?: number; rim?: number; rimColor?: string; sss?: number }

/**
 * Patches a standard material with the two things that tie the picture together:
 * snow settling on whatever faces the sky, and a cold moonlit rim.
 */
export function dress<T extends THREE.MeshStandardMaterial>(m: T, o: DressOptions = {}): T {
  const snow = o.snow ?? 0, rim = o.rim ?? 0.35, sss = o.sss ?? 0
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uMoonK: U.moon, uRimC: { value: new THREE.Color(o.rimColor ?? '#86b6ff') } })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWN; varying vec3 vWP2;')
      .replace('#include <project_vertex>', /* glsl */`#include <project_vertex>
        vec4 wpD = vec4(transformed, 1.0); vec3 nD = objectNormal;
        #ifdef USE_INSTANCING
          wpD = instanceMatrix * wpD; nD = mat3(instanceMatrix) * nD;
        #endif
        vWP2 = (modelMatrix * wpD).xyz; vWN = normalize(mat3(modelMatrix) * nD);`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
        varying vec3 vWN; varying vec3 vWP2; uniform float uMoonK; uniform vec3 uRimC; float gSnow;
        float h3(vec3 p){ p = fract(p*0.3183+0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        gSnow = ${snow > 0 ? `smoothstep(0.32, 0.62, normalize(vWN).y*${snow.toFixed(2)} + (n3(vWP2*3.1)-0.5)*0.5)` : '0.0'};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80,0.86,0.95), gSnow);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.85, gSnow);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1.0 - gSnow;')
      .replace('#include <opaque_fragment>', /* glsl */`
        float frD = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
        outgoingLight += uRimC * frD * ${rim.toFixed(2)} * uMoonK * (0.35 + 0.65*clamp(normalize(vWN).y*0.5+0.6, 0.0, 1.0));
        ${sss > 0 ? `outgoingLight += diffuseColor.rgb * vec3(1.0,0.32,0.18) * ${sss.toFixed(2)} * (0.25 + frD);` : ''}
        #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => `dress${snow}|${rim}|${sss}`
  return m
}

export const std = (p: THREE.MeshStandardMaterialParameters, o?: DressOptions) => dress(new THREE.MeshStandardMaterial(p), o)

/** Common uniform block for hand-written shaders. */
export const baseUniforms = () => ({
  uTime: U.time, uWind: U.wind, uGust: U.gust, uShake: U.shake, uGlow: U.glow, uSync: U.sync, uMaw: U.maw,
  uPulse: U.pulse, uMask: U.mask, uLift: U.lift, uMoonK: U.moon, uMoonDir: U.moonDir, uFogC: U.fogColor, uFogD: U.fogDensity,
})
export const HEAD = /* glsl */`
  uniform float uTime, uWind, uGust, uShake, uGlow, uSync, uPulse, uLift, uMaw, uMoonK, uFogD; uniform vec3 uMoonDir, uFogC; uniform sampler2D uMask;
  float lit(vec3 w){ return texture2D(uMask, vec2(w.x/26.0+0.5, w.y/30.0)).r*uLift; }
  ${FOG_GLSL}`

/** Additive soft light card: lantern halos, god rays, dust. */
export function haloMaterial(color: string, power = 1, falloff = 2.2) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(color) }, k: { value: power } },
    vertexShader: /* glsl */`varying vec2 vUv; varying float vD; void main(){ vUv = uv*2.0-1.0;
      vec4 mv = modelViewMatrix*vec4(0.0,0.0,0.0,1.0); vec2 s = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
      mv.xy += position.xy*s; vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */`varying vec2 vUv; varying float vD; uniform vec3 c; uniform float k;
      void main(){ float d = clamp(1.0-length(vUv), 0.0, 1.0); gl_FragColor = vec4(c*k*pow(d, ${falloff.toFixed(1)})*smoothstep(0.5, 4.0, vD)*exp(-vD*0.012), 1.0); }`,
  })
}

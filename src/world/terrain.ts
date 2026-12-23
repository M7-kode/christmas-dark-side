import * as THREE from 'three'
import { U, fbm, smooth, lerp } from '../core/shared'
import { tex } from './materials'

/** Centre line of the trail. The camera, lanterns and terrain all read the same curve. */
export const trailX = (z: number) => Math.sin(z * 0.075) * 7 * smooth(14, 48, z) + Math.sin(z * 0.031 + 1.2) * 5 * smooth(30, 80, z)

export function groundY(x: number, z: number) {
  const off = Math.abs(x - trailX(z)), trail = z > 8 ? 1 - smooth(1.2, 9, off) : 0
  const r = Math.hypot(x, z), clearing = 1 - smooth(17, 34, r)
  const hills = (fbm(x * 0.028 + 5, z * 0.028 + 3) - 0.42) * 13 + fbm(x * 0.11, z * 0.11, 3) * 1.5
  const far = smooth(60, 130, Math.hypot(x, z - 40)) * 12
  const flat = Math.max(trail * 0.94, clearing * 0.97)
  const mound = 0.35 * Math.exp(-(r * r) / 90)
  return lerp(hills + far, fbm(x * 0.2, z * 0.2, 2) * 0.35 - trail * 0.12, flat) + mound
}

export function makeTerrain(shadows: boolean, seg = 170) {
  const size = 280
  const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2); g.translate(0, 0, 40)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) p.setY(i, groundY(p.getX(i), p.getZ(i)))
  g.computeVertexNormals()
  const m = new THREE.MeshStandardMaterial({
    color: '#93a6cc', map: tex('snow_02_col', 60, true), normalMap: tex('snow_02_nor', 60), roughness: 0.82, metalness: 0,
    normalScale: new THREE.Vector2(1.3, 1.3), envMapIntensity: 0.35,
  })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uGlow: U.glow, uMaw: U.maw, uTime: U.time, uMoonK: U.moon })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix*vec4(transformed,1.0)).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
        varying vec3 vW; uniform float uGlow, uMaw, uTime, uMoonK;
        float hs(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float r = length(vW.xz);
        float under = smoothstep(4.0, 9.5, r); diffuseColor.rgb *= mix(0.22, 1.0, under);
        float sh = smoothstep(5.5, 0.0, abs(vW.x - vW.z*0.46)) * smoothstep(2.0, 9.0, vW.z) * smoothstep(46.0, 16.0, vW.z);
        diffuseColor.rgb *= 1.0 - 0.45*sh*uMoonK;`)
      .replace('#include <opaque_fragment>', /* glsl */`
        // The garland light pooling on the snow, and the spill from the mouth.
        float pool = exp(-r*r/210.0); vec3 warm = vec3(1.0,0.60,0.24);
        outgoingLight += diffuseColor.rgb*warm*pool*uGlow*0.8*under;
        float spill = smoothstep(0.62, 0.0, abs(vW.x)/max(vW.z*0.55+1.5, 0.1)) * smoothstep(34.0, 7.0, vW.z) * smoothstep(3.0, 8.0, vW.z);
        outgoingLight += diffuseColor.rgb*vec3(1.0,0.50,0.16)*spill*(0.10 + 1.6*uMaw)*(0.92+0.08*sin(uTime*7.0));
        // Ice crystals: only a few face the eye at any moment.
        vec2 cell = floor(vW.xz*70.0); float rnd = hs(cell);
        float tw = pow(max(0.0, sin(rnd*80.0 + dot(normalize(vViewPosition), vec3(31.0,17.0,23.0))*3.0)), 40.0);
        outgoingLight += step(0.965, rnd)*tw*vec3(0.75,0.9,1.0)*1.5*smoothstep(15.0, 2.0, length(vViewPosition));
        #include <opaque_fragment>`)
  }
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = shadows
  return mesh
}

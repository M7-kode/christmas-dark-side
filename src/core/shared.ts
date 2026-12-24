import * as THREE from 'three'

/** One white texel: everything lit. */
function fullMask() { const t = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat); t.needsUpdate = true; return t as THREE.DataTexture }

/** Uniforms shared by reference between every custom shader: change once, everything follows. */
export const U = {
  time: { value: 0 },
  wind: { value: 0.35 },
  /** Cursor-driven gust, -1..1. */
  gust: { value: 0 },
  /** Tree shaking amount, 0..1, decays. */
  shake: { value: 0 },
  /** Garland power. 0 = blackout, 1 = normal, 2 = star finale. */
  glow: { value: 0.6 },
  /** 0 = bulbs blink on their own, 1 = one synchronised wave climbing the tree. */
  sync: { value: 0 },
  /** The mouth at the foot of the tree, 0 closed .. 1 open. */
  maw: { value: 0 },
  /** Eyelids of the tree. */
  eyes: { value: 0 },
  /** Phase of the synchronised wave, in radians: free-running, or locked to the music in act V. */
  pulse: { value: 0 },
  /** Where the garland is lit (front view of the tree) and how much of the garland power those places get. */
  mask: { value: fullMask() }, lift: { value: 1 },
  /** 0 = the tree wants to eat you, 1 = the tree is happy. */
  smile: { value: 0 },
  moon: { value: 1 },
  moonDir: { value: new THREE.Vector3(-0.42, 0.42, -0.8).normalize() },
  fogColor: { value: new THREE.Color('#13213f') },
  fogDensity: { value: 0.0125 },
}

export const PALETTE = {
  black: '#090B12', night: '#101B35', red: '#C62939', pine: '#164B38',
  gold: '#F5C76A', snow: '#F4F5F8', cyan: '#8DEBFF',
}

/** Seeded random (mulberry32): the scenery is identical on every visit, so bugs are reproducible. */
export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
/** Frame-rate independent smoothing: same feel at 30 and 120 fps. */
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt))

function hash(x: number, y: number) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
export function noise2(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), u), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), u), v)
}
export function fbm(x: number, y: number, oct = 4) {
  let s = 0, a = 0.5
  for (let i = 0; i < oct; i++) { s += a * noise2(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= 0.5 }
  return s
}

export const FOG_GLSL = /* glsl */`
  vec3 applyFog(vec3 c, float d){ float f = 1.0 - exp(-uFogD*uFogD*d*d); return mix(c, uFogC, f); }`

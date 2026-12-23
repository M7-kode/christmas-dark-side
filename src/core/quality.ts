export type Tier = 'mini' | 'low' | 'medium' | 'high'

export interface Quality {
  tier: Tier; /** Weak machine: fewer extras everywhere. */ light: boolean; maxScale: number; minScale: number; msaa: number
  fronds: number; twigs: number; needles: number; bulbs: number
  snow: number; forest: number; shadows: boolean; shadowSize: number; fur: number; sculpt: number
}

const PRESETS: Record<Tier, Quality> = {
  mini:   { tier: 'mini', light: true, maxScale: 1, minScale: 0.6, msaa: 0, fronds: 400, twigs: 7, needles: 4, bulbs: 150, snow: 420,  forest: 24,  shadows: false, shadowSize: 512,  fur: 0.42, sculpt: 0.62 },
  low:    { tier: 'low', light: true,    maxScale: 1,   minScale: 0.5, msaa: 0, fronds: 820, twigs: 8, needles: 7, bulbs: 200, snow: 900,  forest: 56,  shadows: false, shadowSize: 512,  fur: 0.75, sculpt: 0.9 },
  medium: { tier: 'medium', light: false, maxScale: 1.25, minScale: 0.6, msaa: 2, fronds: 1000, twigs: 8, needles: 9, bulbs: 280, snow: 2000, forest: 100, shadows: true,  shadowSize: 1024, fur: 0.8,  sculpt: 1 },
  high:   { tier: 'high', light: false, maxScale: 2,   minScale: 0.75, msaa: 4, fronds: 1300, twigs: 9, needles: 11, bulbs: 360, snow: 4200, forest: 150, shadows: true,  shadowSize: 2048, fur: 1,    sculpt: 1.15 },
}

/** A tab killed by a phone short of memory comes back with its session intact but never said goodbye: next time, travel light. */
let verdict: boolean | null = null
export function crashed() {
  if (verdict !== null) return verdict
  try { verdict = sessionStorage.getItem('noel.alive') === '1' || sessionStorage.getItem('noel.light') === '1'; if (verdict) sessionStorage.setItem('noel.light', '1'); sessionStorage.setItem('noel.alive', '1'); addEventListener('pagehide', () => sessionStorage.removeItem('noel.alive')) } catch { verdict = false }
  return verdict
}

/** Pure so it can be unit-tested. */
export function guessTier(gpu: string, cores: number, memory: number, mobile: boolean): Tier {
  const g = gpu.toLowerCase()
  if (/swiftshader|llvmpipe|software/.test(g)) return 'low'
  if (mobile) return /apple gpu|adreno \(tm\) (7[3-9]|8)|immortalis/.test(g) ? 'medium' : /adreno \(tm\) (6[5-9]|7)\d|mali-g(7[7-9]|[67]1\d)|xclipse/.test(g) ? 'low' : 'mini'
  if (/rtx|radeon rx|apple m\d|geforce gtx 1[06]/.test(g)) return 'high'
  if (/intel|hd graphics|uhd|haswell|mali|powervr/.test(g)) return /iris|xe|arc/.test(g) ? 'medium' : 'low'
  return cores >= 8 && memory >= 8 ? 'medium' : 'low'
}

export function readQuality(gl: WebGL2RenderingContext | WebGLRenderingContext): { q: Quality; auto: boolean; gpu: string } {
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  const wanted = new URLSearchParams(location.search).get('qualite') ?? localStorage.getItem('noel.quality')
  const names: Record<string, Tier> = { mini: 'mini', legere: 'low', moyenne: 'medium', haute: 'high', low: 'low', medium: 'medium', high: 'high' }
  if (crashed()) return { q: PRESETS.mini, auto: true, gpu }
  if (wanted && names[wanted]) return { q: PRESETS[names[wanted]], auto: false, gpu }
  const mobile = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 1100
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 4
  return { q: PRESETS[guessTier(gpu, navigator.hardwareConcurrency ?? 4, mem, mobile)], auto: true, gpu }
}

/** Lowers or raises render resolution so the frame rate, not the pixel count, stays constant. */
export class Governor {
  scale: number
  private acc = 0; private n = 0
  /** Fewer pixels only help a machine short of pixels. If lowering changed nothing, the wait is elsewhere: give the sharpness back. */
  private before = 0; private from = 0; private useless = 0
  constructor(private min: number, private max: number, start = max) { this.scale = start }
  /** Returns true when the scale changed. */
  tick(dt: number) {
    if (dt > 0.25) return false // tab was hidden, or a one-off hitch
    this.acc += dt; this.n++
    if (this.acc < 1.2) return false
    const ms = (this.acc / this.n) * 1000
    this.acc = 0; this.n = 0
    const old = this.scale
    if (this.before) { const gained = 1 - ms / this.before; this.before = 0; if (gained < 0.05 && ++this.useless >= 2) { this.min = this.scale = this.from; return true } if (gained >= 0.05) this.useless = 0 }
    if (ms > 27) { if (!this.useless) this.from = this.scale; this.scale = Math.max(this.min, this.scale * (ms > 45 ? 0.78 : 0.88)); if (this.scale < old) this.before = ms }
    else if (ms < 22) this.scale = Math.min(this.max, this.scale * 1.06)
    return Math.abs(old - this.scale) > 0.01
  }
}

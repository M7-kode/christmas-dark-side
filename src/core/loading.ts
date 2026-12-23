import { DefaultLoadingManager as M } from 'three'

/** Textures and scans download on their own, long after the scene is "built". Nobody should see the set before it is painted. */
let done = 0, total = 0; const waiting = new Set<() => void>(), poke = () => waiting.forEach(f => f())
M.onStart = (_u, l, t) => { done = l; total = t }; M.onProgress = (_u, l, t) => { done = l; total = t; poke() }; M.onLoad = () => { done = total; poke() }

/** Resolves once nothing has been downloading for a moment, or after `max` ms: a dead file must never hold the story hostage. */
export function settled(max: number, progress?: (k: number) => void) {
  return new Promise<void>(res => {
    let quiet = 0; const first = done, end = () => { clearTimeout(quiet); clearTimeout(cap); waiting.delete(tick); res() }, cap = setTimeout(end, max)
    const tick = () => { clearTimeout(quiet); if (total > first) progress?.((done - first) / (total - first)); if (done >= total) quiet = window.setTimeout(end, 150) }; waiting.add(tick); tick()
  })
}

import * as THREE from 'three'
import { Governor, readQuality } from './core/quality'
import { Post } from './core/post'
import { settled } from './core/loading'
import { clamp, damp, U } from './core/shared'
import { Stage } from './world/stage'
import { secondWave } from './world/props'
import { CameraRig } from './story/camera'
import { Director } from './story/director'
import type { Act } from './story/act'
import { Mixer } from './audio/mixer'
import { UI } from './ui/ui'
import { DIORAMAS } from './tree/dioramas'

const canvas = document.getElementById('scene') as HTMLCanvasElement
const mixer = new Mixer(), motion = matchMedia('(prefers-reduced-motion: reduce)')
const ORBS = ['#ffc27a', '#ff7a6a', '#ffd9a8', '#8debff', '#f5c76a'].slice(0, DIORAMAS.length)
const ui = new UI(mixer, motion.matches, ORBS)

async function boot() {
  let renderer: THREE.WebGLRenderer
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }) }
  catch { ui.fatal('Le sapin refuse de pousser.', 'Ton navigateur n’a pas réussi à démarrer la 3D (WebGL 2). Essaie une version récente de Chrome, Firefox ou Safari, ou active l’accélération matérielle.'); return }
  const { q, gpu, auto } = readQuality(renderer.getContext())
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.shadowMap.enabled = q.shadows; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false; renderer.debug.checkShaderErrors = import.meta.env.DEV // asking for errors makes the browser wait for each shader in turn
  const post = new Post(renderer, q), cam = new THREE.PerspectiveCamera(45, 1, 0.1, 420), stage = new Stage(q, post, renderer), rig = new CameraRig(cam)
  await Promise.race([document.fonts.load('600 40px "Grenze Gotisch Variable"'), new Promise(r => setTimeout(r, 2500))])
  await stage.build(); await settled(30000, k => ui.loading(`On réveille le sapin… ${Math.round(k * 100)} %`))
  const forest = new Director(stage, rig, mixer, ui); let dir: Act = forest, reduced = motion.matches; forest.setReduced(reduced)

  // --- acts: each one is a separate download, fetched and built while the visitor reads the interlude
  let going = false; const dev = (o: object) => { if (import.meta.env.DEV) Object.assign((window as unknown as { noel: object }).noel, o) }, built = new Map<number, Promise<Act & { start(sound?: boolean): void }>>()
  const LATER: Record<number, { wait: string; fail: string; build(ready: () => Promise<void>): Promise<Act & { start(sound?: boolean): void }> }> = {
    2: { wait: 'Digestion en cours…', fail: 'L’atelier refuse de s’ouvrir.', async build(ready) { const [{ Workshop }, { WorkshopDirector }] = await Promise.all([import('./workshop/workshop'), import('./workshop/director')]), w = new Workshop(q, renderer, stage); await w.build(); await ready(); const d = new WorkshopDirector(w, post, rig, mixer, ui); dev({ w, shop: d }); return d } },
    3: { wait: 'Le jury cherche ses chaises…', fail: 'Le tribunal est introuvable.', async build(ready) { const [{ Court }, { CourtDirector }] = await Promise.all([import('./court/court'), import('./court/director')]), c = new Court(q, renderer, stage); await c.build(); await ready(); const d = new CourtDirector(c, post, rig, mixer, ui); dev({ c, court: d }); return d } },
    4: { wait: 'Dégivrage du traîneau…', fail: 'La piste est fermée.', async build(ready) { const [{ Disaster }, { DisasterDirector }] = await Promise.all([import('./disaster/disaster'), import('./disaster/director')]), z = new Disaster(q, renderer, stage); await z.build(cam); await ready(); const d = new DisasterDirector(z, post, rig, mixer, ui); dev({ z, sky: d }); return d } },
    5: { wait: 'Quelque chose remue sous l’écorce…', fail: 'Le sapin ne répond plus.', async build(ready) { const [{ Magic }, { MagicDirector }] = await Promise.all([import('./magic/magic'), import('./magic/director')]), g = new Magic(q, renderer, stage); await g.build(cam); await ready(); const d = new MagicDirector(g, post, rig, mixer, ui, photo); dev({ g, magic: d }); return d } },
  }
  /** One frame at a chosen size, copied before the browser throws it away. */
  const photo = (w: number, h: number) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; canvas.width = w; canvas.height = h; renderer.setViewport(0, 0, w, h); post.resize(w, h, w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); ui.clearGlass(post); renderer.info.reset(); post.render(dir.scene, cam); c.getContext('2d')!.drawImage(canvas, 0, 0); resize(); return c
  }
  const prepare = (n: number) => { const x = LATER[n]; if (!built.has(n)) built.set(n, x.build(() => settled(25000, k => { if (going) ui.loading(`${x.wait} ${Math.round(k * 100)} %`) })).then(async d => { await renderer.compileAsync(d.scene, cam).catch(() => {}); return d }).catch(e => { built.delete(n); throw e })); return built.get(n)! }
  const enterAct = async (n: number, sound: boolean) => {
    if (going) return; going = true; ui.loading(LATER[n].wait)
    try { const d = await prepare(n); dir.leave(); dir = d; d.setReduced(reduced); resize(); try { localStorage.setItem('noel.act', String(Math.max(n, +(localStorage.getItem('noel.act') ?? 1)))) } catch { /* private mode */ } d.start(sound) }
    catch (e) { console.error('[noel]', e); ui.loading(null); ui.notice(`${LATER[n].fail} Vérifie ta connexion et réessaie.`) } finally { going = false }
  }
  /** The film starts at once if the props are there, or waits a little: a clearing that fills up on camera looks broken. */
  let begun = false; const begin = async (s: boolean) => { if (begun) return; begun = true; ui.loading('Le Père Noël finit son café…'); await settled(9000); ui.loading(null); begun = false; forest.start(s) }
  const enterForest = () => { if (dir !== forest) { dir.leave(); mixer.setPlace('forest') } dir = forest; ui.setTokens('orb', ORBS.map((color, i) => ({ name: `Boule ${i + 1}`, color }))); ui.setInvite('Entrer dans l’aventure'); forest.setReduced(reduced); forest.again() }
  const number = () => { for (const [n, p] of built) if (acts.get(p) === dir) return n; return 1 }, acts = new Map<Promise<Act>, Act>()
  const next = async () => { for (const p of built.values()) acts.set(p, await p.catch(() => forest)); const n = number() + 1; if (LATER[n]) void enterAct(n, !mixer.muted); else enterForest() }
  Object.assign(ui.on, { start: (s: boolean, act: number) => { mixer.unlock(!s); if (act > 1) void enterAct(act, s); else void begin(s) }, choose: (i: number) => dir.choose(i), enter: () => dir.enter(), skip: () => dir.skip(), back: () => dir.back(), orb: (i: number) => dir.token(i), again: () => dir.again(), next: () => void next(), motion: (v: boolean) => { reduced = v; dir.setReduced(v) } })
  addEventListener('noel:interlude', e => void prepare((e as CustomEvent<number>).detail).catch(() => {}))
  let reached = 1; try { reached = +(localStorage.getItem('noel.act') ?? 1) } catch { /* private mode */ } ui.unlock(Math.max(reached, +(new URLSearchParams(location.search).get('acte') ?? 1)))

  const cap = Math.min(q.maxScale, devicePixelRatio), known = +(sessionStorage.getItem('noel.scale') ?? 0), gov = new Governor(Math.min(q.minScale, cap), cap, known ? Math.min(cap, known) : q.light ? Math.min(cap, q.tier === 'mini' ? 0.62 : 0.8) : cap) // start where this machine is known to be comfortable
  const resize = () => { const w = innerWidth, h = innerHeight, s = gov.scale; renderer.setSize(w, h, false); renderer.setPixelRatio(1); canvas.width = Math.round(w * cap); canvas.height = Math.round(h * cap); renderer.setViewport(0, 0, canvas.width, canvas.height); post.resize(Math.round(w * s), Math.round(h * s), w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); const px = h * s / (2 * Math.tan(25 * Math.PI / 180)); dir.resize(px) }
  addEventListener('resize', resize); resize()

  // --- pointer: hover, click, orbit, and the "are you shaking my tree?" detector
  const ndc = new THREE.Vector2(9, 9), mouse = new THREE.Vector2(), ray = new THREE.Raycaster(); let drag: { x: number; y: number; moved: number } | null = null, lastX = 0, lastDir = 0, flips: number[] = [], gust = 0
  const pick = () => { ray.setFromCamera(ndc, cam); return dir.pick(ray.ray) }
  const at = (e: PointerEvent) => { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); mouse.copy(ndc) }
  canvas.addEventListener('pointerdown', e => { at(e); drag = { x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId) })
  addEventListener('pointermove', e => {
    at(e); const dx = e.clientX - lastX; lastX = e.clientX; gust = clamp(gust + dx * 0.0015, -1, 1)
    if (Math.abs(dx) > 14) { const d = Math.sign(dx), now = performance.now(); if (d !== lastDir) { lastDir = d; flips.push(now); flips = flips.filter(f => now - f < 900); if (flips.length >= 5) { flips = []; dir.shaken() } } }
    if (drag && (dir.state === 'explore' || dir.state === 'focus')) { const mx = e.clientX - drag.x, my = e.clientY - drag.y; drag.moved += Math.abs(mx) + Math.abs(my); drag.x = e.clientX; drag.y = e.clientY; if (dir.state === 'explore') rig.turn(-mx * 0.0042, my * 0.03) }
  })
  addEventListener('pointerup', e => { if (drag && drag.moved < 9 && e.target === canvas) { at(e); dir.click(pick()) } drag = null; if (e.pointerType !== 'mouse') ndc.set(9, 9) }); addEventListener('pointercancel', () => { drag = null })
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (dir.state === 'explore') rig.turn(0, clamp(-e.deltaY, -120, 120) * 0.016); else if (dir.state === 'focus' && Math.abs(e.deltaY) > 20) dir.back() }, { passive: false })
  addEventListener('keydown', e => { if (dir.state !== 'explore' || (e.target as HTMLElement).matches('input,select')) return; const k: Record<string, [number, number]> = { ArrowLeft: [-0.14, 0], ArrowRight: [0.14, 0], ArrowUp: [0, 1.4], ArrowDown: [0, -1.4] }; const v = k[e.key]; if (v) { e.preventDefault(); rig.turn(...v) } })
  addEventListener('deviceorientation', e => { if (e.gamma !== null && e.beta !== null && matchMedia('(pointer: coarse)').matches) mouse.set(clamp(e.gamma / 30, -1, 1), clamp((e.beta - 45) / 40, -1, 1) * -0.6) })
  motion.addEventListener('change', e => { reduced = e.matches; dir.setReduced(reduced) })
  document.addEventListener('visibilitychange', () => { mixer.suspend(document.hidden); last = performance.now() })
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); try { if (sessionStorage.getItem('noel.light') !== '1') { sessionStorage.setItem('noel.light', '1'); location.reload(); return } } catch { /* private mode */ } ui.fatal('Le fusible a sauté. Le vrai, cette fois.', 'La carte graphique a coupé la scène. Recharge la page pour relancer l’histoire, au besoin en qualité légère.') })

  let last = performance.now()
  const frame = (dt: number) => {
    U.time.value += dt; U.pulse.value = U.time.value * 2.6; gust = damp(gust, 0, 1.6, dt); U.gust.value = damp(U.gust.value, gust, 5, dt); rig.mouse.copy(mouse)
    rig.update(dt); cam.updateMatrixWorld(); dir.tick(dt, cam, mouse); if (!drag || drag.moved < 9) dir.hover(ndc.x > 1 ? null : pick())
    post.final.uniforms.time.value = U.time.value; ui.syncGlass(post, dt, mouse.x, mouse.y); renderer.info.reset(); post.render(dir.scene, cam)
  }
  await renderer.compileAsync(stage.scene, cam).catch(() => {}); frame(0.016); ui.set('threshold'); secondWave()
  renderer.setAnimationLoop(now => { const dt = Math.min(0.1, (now - last) / 1000); if (!document.hidden && gov.tick((now - last) / 1000)) { resize(); sessionStorage.setItem('noel.scale', gov.scale.toFixed(2)) }; last = now; if (document.body.dataset.state !== 'end' || document.body.classList.contains('live')) frame(dt) })
  if (import.meta.env.DEV) Object.assign(window, { noel: { stage, rig, get dir() { return dir }, enterAct, cam, U, gov, q, gpu, auto, renderer, mixer, frame, THREE } })
}
void boot().catch(e => { console.error(e); ui.fatal('Un lutin a débranché quelque chose.', 'La scène n’a pas pu se charger. Recharge la page.') })

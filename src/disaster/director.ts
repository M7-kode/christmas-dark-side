import gsap from 'gsap'
import * as THREE from 'three'
import type { LineId, Mixer } from '../audio/mixer'
import type { UI } from '../ui/ui'
import type { Post } from '../core/post'
import type { Performer } from '../characters/kit'
import dialogues from '../story/dialogues.json'
import voices from '../story/voices.gen.json'
import { damp, U } from '../core/shared'
import { Act, type Who } from '../story/act'
import { type CameraRig, shot, type Shot } from '../story/camera'
import { record } from '../story/dossier'
import type { Disaster } from './disaster'
import { type Leg, LEGS } from './flight'
import { PAD, RAMP, snowY, WAY } from './runway'

const tall = () => innerWidth < innerHeight * 0.8, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const NAMES = ['Burnout', 'Syndic', 'Vertigo'], TEMPS = [0.62, 0.76, 0.88, 0.97]
const TOKENS = [{ name: 'Burnout, le renne épuisé', color: '#ffb25a' }, { name: 'Syndic, le renne en grève', color: '#ff5a5a' }, { name: 'Vertigo, le renne qui a peur', color: '#8debff' }]
/** Seconds needed to speak these lines, gaps included: the sleigh flies exactly as long as they talk. */
const spoken = (...ids: LineId[]) => ids.reduce((s, i) => s + ((voices as Record<string, { d: number }>)[i]?.d ?? 2.5) + dialogues.lines[i].gap + 0.12, 0)
type View = 'none' | 'chase' | 'front' | 'side'

/** Act IV: wake three reindeer, survive one boss, miss one landing. */
export class DisasterDirector extends Act {
  private held = -1; private done = [false, false, false]; private busy = true; private answer: ((i: number) => void) | null = null; private offers = 0; private pulls = 0; private pokes = 0; private flips = 0; private secret = false; private view: View = 'none'; private keys = new Set<string>(); private aim = new THREE.Vector2(); private pointer = false; private air = false; private wobble = 0
  constructor(private z: Disaster, private post: Post, rig: CameraRig, mix: Mixer, ui: UI) {
    super(rig, mix, ui); z.flight.onCatch = n => { mix.play('pop', { gain: 0.6 }); mix.play('chime', { rate: 0.85 + n * 0.06, gain: 0.8 }); z.bursts.emit(z.flight.gifts[0].g.localToWorld(V(0, 0, 0)).copy(z.train.position).add(V(0, 2.5, 0)), 16, new THREE.Color(2.4, 1.7, 0.8), { speed: 4, size: 0.2, life: 0.8 }); this.count() }; z.flight.onMiss = () => { mix.play('whoosh', { rate: 1.5, gain: 0.35 }); this.count() }
    addEventListener('keydown', e => { if (this.air && e.key.startsWith('Arrow')) { e.preventDefault(); this.keys.add(e.key) } }); addEventListener('keyup', e => this.keys.delete(e.key)); addEventListener('pointermove', () => { this.pointer = true })
  }
  get scene() { return this.z.aloft ? this.z.act1.scene : this.z.scene }
  protected actor(who: Who): Performer | null { const z = this.z; return ({ santa: z.santa, pignon: z.pignon, vinaigrette: z.vinaigrette, ressort: z.ressort, ours: z.bear, burnout: z.deer[0], syndic: z.deer[1], vertigo: z.deer[2] } as Partial<Record<Who, Performer>>)[who] ?? null }
  pick(ray: THREE.Ray) { return this.z.pick(ray) }
  override resize(px: number) { this.z.bursts.px.value = px; for (const s of [this.z.snow, this.z.act1.snow]) (s.material as THREE.ShaderMaterial).uniforms.uPx.value = px; this.z.act1.bursts.px.value = px }

  start(sound = !this.mix.muted) { this.ui.setTokens('deer', TOKENS); this.mix.unlock(!sound); this.mix.setPlace('runway'); this.mix.machines(1, 0.1); this.fresh(); void this.guard(() => this.film()) }
  private fresh() {
    gsap.killTweensOf([this.z, this.z.flight, this.rig, this.rig.goal, this.z.train.position, this.z.train.scale, U.maw, U.glow]); this.z.attach(); this.z.reset(); this.view = 'none'; this.air = false; this.held = -1; this.done = [false, false, false]; this.offers = this.pulls = this.pokes = this.flips = 0; this.secret = this.finished = false; this.busy = true; this.answer = null; this.ui.choices(null)
    const f = this.post.final.uniforms; gsap.killTweensOf([f.flash, f.aberration]); f.flash.value = f.aberration.value = 0; f.tint.value.set(0.92, 0.97, 1.08); this.fade.v = 1; this.ui.unmark() }
  leave() { super.leave(); this.rig.reach = 1; this.view = 'none'; this.air = false; this.answer = null; this.ui.choices(null); this.post.final.uniforms.flash.value = 0; this.post.final.uniforms.tint.value.set(1, 0.86, 0.6); this.z.detach() }
  again() { this.start() }
  enter() {}

  // ---- Shots ------------------------------------------------------------------------------
  private async go(s: Shot, speed = 1.7) { if (this.reduced) await this.cut(() => this.rig.to(s)); else { this.rig.to(s, speed); await this.wait(0.55) } }
  private face(o: THREE.Object3D, y: number, dist: number, side = 0.6, fov = 34) { o.updateWorldMatrix(true, false); const h = o.localToWorld(V(0, y, 0)), p = o.localToWorld(V(side, y + 0.15, dist)); p.y = Math.max(p.y, snowY(p.x, p.z) + 0.6); return shot(p.toArray(), [h.x, h.y - 0.08, h.z], fov) }
  private get boss() { return this.face(this.z.santa.group, 2.95, 4.6, 0.9, 36) }
  private deerShot(i: number) { const o = this.z.deer[i].group.position, y = [1.0, 1.65, 1.05][i], c = V(-o.x * 0.18, 0, 1.4), d = c.sub(o).setY(0).normalize(), side = tall() ? 0 : 0.75, k = tall() ? 5.6 : 5.0, down = tall() ? -0.55 : 0; return shot([o.x + d.x * k, o.y + y + 0.75, o.z + d.z * k], [o.x - d.z * side, o.y + y + down, o.z + d.x * side], 40) }
  private wide() { return shot([-1.5, 4.4, 9.5], [0.2, 2.9, -7], 52) }

  // ---- The film ---------------------------------------------------------------------------
  private async film() {
    const { z, rig, mix } = this; this.state = 'film'; this.ui.set('film'); mix.preload(['voice/z_land', 'whump', 'voice/z_state', 'voice/z_delay', 'voice/z_calm', 'voice/z_go', 'ice'], true); mix.script('zb_1', 'zf_board'); mix.preload(['bray', 'slurp', 'steam', 'glass', 'avalanche', 'takeoff', 'snore', 'boing'])
    rig.to(this.reduced ? this.wide() : shot([-1.5, 21, 15], [0.4, 1, -7], 60)); rig.snap(); this.fade.v = 0; const f = this.post.final.uniforms; void this.tween(this.fade, { v: 1, duration: 0.7 }).catch(() => {})
    // The visitor arrives the way the tree delivers everything: from above, without signing.
    if (!this.reduced) { rig.to(shot([-1.2, 1.0, 6.2], [0.2, 2.4, -7], 56), 2.6); await this.wait(1.0); mix.play('whump'); rig.shake = 0.9; f.flash.value = 0.55; gsap.to(f.flash, { value: 0, duration: 0.8 }); z.bursts.emit(V(-1.2, 0.5, 4.2), 60, new THREE.Color(0.8, 0.9, 1.1), { speed: 5, size: 0.3, spread: 1.6, life: 1.2 }) } else await this.wait(0.8)
    await this.wait(0.7); rig.to(this.wide(), 1.1); await this.wait(1.4); await this.go(this.boss, 1.6); await this.wait(0.3); await this.say('z_land'); z.pignon.flail = 0.6; await this.go(this.face(z.pignon.group, 1.25, 3.4, 0.7), 1.8); await this.say('z_state'); z.pignon.flail = 0
    await this.go(this.face(z.vinaigrette.group, 1.3, 4.0, -0.8, 40), 1.6); await this.say('z_delay'); await this.go(this.boss, 1.7); await this.say('z_calm'); const t = z.runway.thermo.group; await this.go(this.face(t, 3.4, 8.5, 1.4, 46), 1.8); z.runway.thermo.set(0.68); mix.play('steam', { gain: 0.5 }); await this.wait(1.3); await this.go(this.boss, 1.7); await this.say('z_go'); await this.explore(true)
  }
  skip() {
    if (this.state !== 'film') return; if (this.finished) { void this.guard(async () => { this.air = false; this.view = 'none'; this.ui.set('cinema'); await this.tween(this.fade, { v: 0, duration: 0.4 }); this.report() }); return }
    void this.guard(async () => { this.z.pignon.flail = 0; this.fade.v = 1; this.post.final.uniforms.flash.value = 0; await this.explore(true) })
  }
  private async explore(first = false) {
    this.state = 'explore'; this.ui.clearSub(); this.held = -1; this.busy = false; this.answer = null; this.ui.choices(null); this.ui.side(false); this.ui.set('explore'); this.z.pace = true; this.z.pignon.mood = 'panic'; this.rig.mode = 'room'; this.rig.reach = 0.66; this.rig.speed = 2; if (first) { this.rig.aim(0.42, 2.6); this.ui.hint('Trois rennes à remettre debout. Clique sur l’un d’eux.', 9) }
  }

  // ---- Three patients ---------------------------------------------------------------------
  private ask(o: string[]) { const id = this.run; this.busy = false; this.ui.choices(o); return new Promise<number>(r => { this.answer = r }).then(i => { this.check(id); this.busy = true; return i }) }
  override choose(i: number) { const f = this.answer; if (!f) return; this.answer = null; this.ui.choices(null); this.mix.play('snap', { gain: 0.4 }); f(i) }
  private async visit(i: number) {
    this.state = 'focus'; this.held = i; this.busy = true; this.z.pace = false; this.z.pignon.run = 0; this.ui.hint(''); this.ui.setCaption('', 'Le laisser tranquille'); this.ui.set('focus'); await this.go(this.deerShot(i), 2.2); if (!this.reduced) await this.wait(0.35)
    if (this.done[i]) { await this.say((['zb_3', 'zs_done', 'zv_4'] as const)[i]); this.ui.clearSub(); await this.explore(); return } await [() => this.burnout(), () => this.syndic(), () => this.vertigo()][i](); await this.cured(i)
  }
  private async burnout() {
    const { z, mix } = this, d = z.deer[0]; mix.play('snore', { rate: 1.1, gain: 0.5 }); await this.say('zb_1'); d.mood = 'sleep'; const a = await this.ask(['Le secouer', 'Un café'])
    if (a === 0) { mix.play('boing', { rate: 0.7 }); gsap.fromTo(d.group.rotation, { z: 0.16 }, { z: 0, duration: 1.1, ease: 'elastic.out(1.2, 0.25)' }); gsap.to(z.mask.position, { y: 0.17, duration: 0.3 }); await this.wait(0.5); await this.say('zb_2'); gsap.to(z.mask.position, { y: 0.075, duration: 0.5 }); d.mood = 'sleep'; await this.ask(['Un café', 'Un très grand café']) }
    // A litre, taken in one breath, straight through the snout.
    this.ui.clearSub(); const m = z.mug, h = d.skull.localToWorld(V(0, -0.35, 0.82)); h.y = Math.max(h.y, snowY(h.x, h.z) + 0.42); m.visible = true; m.position.copy(h).add(V(0, 3, 0)); m.rotation.set(0, d.group.rotation.y - 0.4, 0); mix.play('whoosh', { gain: 0.5 }); await this.tween(m.position, { y: h.y, duration: 0.6, ease: 'bounce.out' }); d.mouth = 0.5; mix.play('slurp'); gsap.to(m.rotation, { x: -0.5, duration: 0.9 }); await this.wait(1.7); d.mouth = 0
    gsap.to(z.mask.position, { y: 0.3, z: -0.03, duration: 0.18, ease: 'back.out(4)' }); gsap.to(z.mask.rotation, { x: -0.75, duration: 0.18 }); d.mood = 'wired'; d.stance = 'stand'; mix.play('sting', { rate: 1.3, gain: 0.7 }); this.rig.shake = 0.3; gsap.to(m.position, { y: h.y + 7, x: h.x + 2, duration: 1.1, ease: 'power2.out' }); gsap.to(m.rotation, { x: 9, z: 5, duration: 1.1 }); const p = d.group.position; this.rig.to({ ...this.deerShot(0), look: V(p.x, p.y + 1.9, p.z) }, 3); void this.hop(d.group, 3); await this.say('zb_3'); m.visible = false
  }
  private async syndic() {
    const { z, mix } = this, d = z.deer[1]; await this.say('zs_1'); const offers = ['Des carottes', 'Une prime', 'Un merci'], replies = ['zs_carrot', 'zs_bonus'] as const
    for (;;) { const i = await this.ask(offers); if (i === 2) break; this.offers++; mix.play('stamp', { gain: 0.6, rate: 0.9 }); gsap.fromTo(z.picket.rotation, { z: 0.1 }, { z: -0.13, duration: 0.9, ease: 'elastic.out(1.1, 0.3)' }); await this.say(replies[i]) }
    // The only silence of the act.
    this.ui.clearSub(); mix.machines(0.12, 1.2); const w = U.wind.value; d.mood = 'tired'; await this.wait(1.2); if (!this.reduced) { const s = this.deerShot(1); this.rig.to({ pos: s.pos.lerp(s.look, 0.3), look: s.look, fov: 34 }, 0.8) } await this.say('zs_thanks'); mix.play('sparkle', { gain: 0.6 }); await this.wait(0.4); d.mood = 'warm'; mix.play('crash', { rate: 1.4, gain: 0.5 }); gsap.to(z.picket.rotation, { x: -1.5, duration: 0.7, ease: 'bounce.out' }); d.stance = 'stand'; this.rig.to(this.deerShot(1), 1.6); await this.say('zs_done'); await this.go(this.boss, 1.7); await this.say('zs_santa'); mix.machines(1, 1.5); void w
  }
  private async vertigo() {
    const { z, mix, rig } = this, d = z.deer[2]; await this.say('zv_1'); await this.say('zv_2'); await this.say('zv_3'); this.ui.clearSub(); this.pulls = 0
    for (;;) {
      for (const label of ['Tirer', 'Tirer plus fort', 'Tirer très fort']) { await this.ask([label]); this.pulls++; mix.play('squeak', { rate: 0.7 + this.pulls * 0.1 }); const p = d.group.position, b = p.clone(); rig.shake = 0.15 * this.pulls; const back = V(0, 0, -0.28).applyQuaternion(d.group.quaternion); gsap.fromTo(p, { x: b.x + back.x, z: b.z + back.z }, { x: b.x, z: b.z, duration: 0.7, ease: 'elastic.out(1.2, 0.25)' }); z.bursts.emit(this.pit(), 12, new THREE.Color(0.8, 0.9, 1.1), { speed: 2.5, size: 0.16, spread: 0.7 }); await this.wait(0.6) }
      mix.play('pop', { rate: 0.6 }); mix.play('bray'); d.stance = 'stand'; d.mood = 'panic'; z.bursts.emit(this.pit(), 50, new THREE.Color(0.8, 0.9, 1.1), { speed: 4.5, size: 0.22, spread: 0.8 }); gsap.to(z.mound.scale, { y: 0.4, duration: 0.3 }); rig.shake = 0.4; const p = d.group.position, s = this.deerShot(2); rig.to({ ...s, look: V(p.x, p.y + 1.6, p.z) }, 3); await this.wait(0.9)
      if (await this.ask(['Une écharpe', 'Lui montrer le vide']) === 0) break
      mix.play('gasp'); d.mouth = 0.8; await this.wait(0.5); d.mouth = 0; d.stance = 'bury'; mix.play('whump', { gain: 0.6 }); await this.wait(0.35); z.bursts.emit(this.pit(), 40, new THREE.Color(0.8, 0.9, 1.1), { speed: 3.5, size: 0.2, spread: 0.8 }); this.pulls = 0; rig.to(this.deerShot(2), 3); await this.say('zv_3'); this.ui.clearSub()
    }
    z.scarf.visible = true; mix.play('flap'); gsap.fromTo(z.scarf.scale, { x: 1.9, y: 0.4, z: 1.9 }, { x: 1, y: 1, z: 1, duration: 0.5, ease: 'back.out(2)' }); d.mood = 'warm'; await this.wait(0.5); await this.say('zv_4')
  }
  private pit() { return V(0, 0.3, 1.6).applyMatrix4(this.z.deer[2].group.matrixWorld) }
  private async hop(o: THREE.Object3D, n: number) { const y = o.position.y; for (let i = 0; i < n; i++) await new Promise<void>(r => { gsap.to(o.position, { y: y + 0.45, duration: 0.15, yoyo: true, repeat: 1, ease: 'power1.out', onComplete: () => r(), onInterrupt: () => r() }) }); o.position.y = y }
  /** One more on its feet, and one more notch on the thermometer. */
  private async cured(i: number) {
    const { z, mix } = this; this.done[i] = true; this.ui.mark(i, NAMES[i]); this.ui.clearSub(); this.ui.hideBack(); const n = this.done.filter(Boolean).length; z.runway.thermo.set(TEMPS[n]); mix.play('steam', { gain: 0.35 + n * 0.15 })
    if (n === 1) { await this.go(this.boss, 1.7); await this.say('zr_1') } else if (n === 2) { const l = z.sleigh.lever; gsap.fromTo(l.rotation, { x: 0.5 }, { x: -0.45, duration: 1.2, ease: 'elastic.out(1.1, 0.25)' }); mix.play('lever'); await this.go(this.boss, 1.7); await this.say('zr_2') } if (n === 3) { await this.boom(); return }
    await this.explore(); this.ui.hint(n === 1 ? 'Encore deux rennes. Le patron respire fort.' : 'Encore un. Surveille le thermomètre.', 7)
  }
  back() { if (this.state !== 'focus' || this.finished || this.busy) return; const i = this.held; void this.guard(async () => { this.busy = true; if (!this.done[i]) this.sulk(i); await this.explore() }) }
  private sulk(i: number) { const z = this.z, d = z.deer[i]; gsap.killTweensOf([z.mask.position, z.mask.rotation, z.mug.position]); z.mug.visible = false; if (i === 0) { d.stance = 'lie'; d.mood = 'sleep'; z.mask.position.set(0, 0.075, 0); z.mask.rotation.set(0, 0, 0) } if (i === 1) { d.stance = 'sit'; d.mood = 'flat' } if (i === 2) { d.stance = 'bury'; d.mood = 'panic' } this.mix.machines(1, 1) }
  token(i: number) { if (this.state === 'explore') void this.guard(() => this.visit(i)) }

  // ---- A calm man ---------------------------------------------------------------------------
  private async boom() {
    const { z, mix, rig, ui } = this, S = z.santa, P = z.pignon, f = this.post.final.uniforms, T = z.runway.thermo; this.finished = true; this.busy = true; this.state = 'dive'; ui.set('cinema'); z.pace = false; mix.script('zl_1', 'zd_3'); mix.preload(['flight', 'chomp', 'burp', 'maw', 'growl', 'glass', 'avalanche', 'takeoff'], true)
    P.run = 0; P.group.rotation.y = -0.9; await this.go(this.face(P.group, 1.25, 3.4, 0.6), 1.8); await this.say('zf_1'); await this.go(this.boss, 1.8); mix.machines(0, 1.5); await this.say('zf_2'); await this.go(this.face(P.group, 1.25, 2.7, 0.3, 32), 2); await this.say('zf_3'); ui.clearSub()
    T.set(1.06); z.steaming = 0.5; S.mood = 'dark'; mix.play('steam'); await this.go(this.face(T.group, 4.6, 6.4, 1, 44), 2.2); await this.wait(1.0); const b = this.boss; await this.go(b, 2.4); if (!this.reduced) rig.to({ pos: b.pos.clone().lerp(b.look, 0.42), look: b.look.clone().add(V(0, 0.12, 0)), fov: 30 }, 0.9); mix.play('growl', { rate: 1.5, gain: 0.35 }); await this.wait(1.6)
    // The glass goes first, then the snow, then what was left of the schedule.
    if (!this.reduced) { rig.to(this.face(T.group, 4.9, 7.2, 1.2, 46)); rig.snap(); await this.wait(0.35) } T.set(1.06, true); mix.play('glass'); mix.play('sting', { rate: 0.7 }); const at = T.group.localToWorld(V(0.05, 5, 0.4)); z.bursts.emit(at, 80, new THREE.Color(2.4, 0.15, 0.12), { speed: 7, size: 0.2, grav: 7, life: 1.8 }); z.bursts.emit(at, 40, new THREE.Color(1.4, 1.8, 2.2), { speed: 8, size: 0.12, grav: 8, life: 1.6 }); z.steaming = 3; rig.shake = this.reduced ? 0.1 : 1.1; if (!this.reduced) { f.aberration.value = 1; gsap.to(f.aberration, { value: 0, duration: 1.4 }); await this.wait(0.85); rig.to({ pos: b.pos.clone().lerp(b.look, 0.36), look: b.look.clone().add(V(0, 0.12, 0)), fov: 32 }); rig.snap(); rig.shake = 0.6 } S.quick = 14; S.gesture = 1.4; for (const p of [P, z.ressort]) { p.flail = 1; p.mood = 'panic' }
    await this.say('zf_boom'); ui.clearSub(); mix.play('avalanche'); rig.shake = this.reduced ? 0.1 : 0.8; if (!this.reduced) { rig.to(shot([-0.5, 3.4, 9.5], [0.3, 5.5, -14], 58), 2.4); gsap.fromTo(z, { slide: 0.3 }, { slide: 1.05, duration: 2.9, ease: 'power1.in' }); await this.wait(1.0); for (let i = 0; i < 5; i++) { rig.shake = 0.6 + i * 0.12; await this.wait(0.32) } gsap.to(f.flash, { value: 1, duration: 0.55, ease: 'power2.in' }); await this.wait(0.65) } else { gsap.to(f.flash, { value: 1, duration: 0.8 }); await this.wait(0.9) }
    gsap.killTweensOf(z); z.slide = 0; z.rocks.visible = false; z.sleigh.ice.visible = false; z.steaming = 1; z.embark(); z.runway.board.set(['00:41', 'PARTOUT', 'DÉPART'], ['00:41', 'PARTOUT', 'DÉPART'], ['1822', 'UN MERCI', 'ARRIVÉ']); P.flail = z.ressort.flail = 0; z.ressort.mood = 'warm'; z.vinaigrette.mood = 'shifty'; mix.play('ice'); const o = z.train.position; const front = shot([o.x + 4.6, 3.5, o.z + 5.6], [o.x + 0.2, 2.8, o.z], 46); rig.to(front); rig.snap(); await this.wait(0.35); await this.tween(f.flash, { value: 0, duration: 0.9 })
    await this.say('zf_more'); { const q = (x: number, y: number, w: number) => V(x, y, w).applyMatrix4(z.train.matrixWorld).toArray(); await this.go(shot(q(-5.4, 2.7, 2.5), q(-1.0, 2.15, 0.9), 36), 2.2) } await this.say('zf_after'); S.gesture = 0; S.quick = 4; z.steaming = 0.25; await this.go(this.face(S.group, 3.05, 4.4, 1.4, 36), 1.8); await this.say('zf_board'); ui.clearSub(); await this.launch()
  }

  // ---- The flight -----------------------------------------------------------------------------
  private async launch() {
    const { z, mix, rig, ui } = this, f = this.post.final.uniforms, d = { v: 0 }, P = (k: number, side: number, y: number) => [PAD.x + WAY.x * k - WAY.z * side, y, PAD.z + WAY.z * k + WAY.x * side]; mix.preload(['voice/zl_1', 'voice/zl_2', 'voice/zl_3'], true)
    if (!this.reduced) {
      rig.to(shot(P(-7.5, 1.8, 4.6), P(12, 0, 2.6), 52), 1.7); rig.snap(); await this.wait(0.7); mix.play('jingle'); mix.play('takeoff'); void this.say('zl_1').catch(() => {}); z.deer.forEach(x => { gsap.to(x, { gallop: 1, duration: 0.9 }) })
      gsap.to(d, { v: RAMP - 2, duration: 3.3, ease: 'power2.in', onUpdate: () => { z.roll(d.v); if (Math.random() < 0.7) z.bursts.emit(V(0, 0.2, -2.6).applyMatrix4(z.train.matrixWorld), 4, new THREE.Color(0.8, 0.9, 1.1), { speed: 2.5, size: 0.28, spread: 1.6, life: 0.9 }) } }); await this.wait(1.7); rig.to(shot(P(23, 7, 4.2), P(17, 0, 4), 50), 2.6); await this.wait(1.35); rig.shake = 0.7; gsap.to(f.flash, { value: 1, duration: 0.3 }); await this.wait(0.36)
    } else { await this.say('zl_1'); gsap.to(f.flash, { value: 1, duration: 0.4 }); await this.wait(0.45) }
    z.takeoff(); mix.setPlace('flight'); this.state = 'film'; ui.set('film'); mix.preload(['voice/zl_moon', 'voice/zl_4', 'voice/zl_5', 'voice/zl_6', 'voice/zl_7', 'voice/zl_8', 'voice/zl_9'])
    if (this.reduced) { await this.still(); return }
    const F = z.flight; this.aim.set(0, 0); this.view = 'front'; this.track(1); rig.snap(); gsap.to(f.flash, { value: 0, duration: 0.8 }); const run = this.ride('run', 34, 1); await this.wait(0.5); await this.say('zl_2'); this.view = 'chase'; rig.speed = 2.6; await this.wait(0.5); this.air = true; ui.hint(matchMedia('(pointer: coarse)').matches ? 'Glisse le doigt pour piloter. Attrape les cadeaux.' : 'Pilote à la souris ou aux flèches. Attrape les cadeaux.', 6); await this.say('zl_3'); ui.clearSub(); await run; this.air = false; ui.hint('')
    // The one picture everybody expects, for once without an incident. The moon came closer on purpose.
    await this.tween(this.fade, { v: 0, duration: 0.3 }); const m = z.act1.moon.group; m.scale.setScalar(4.2); this.view = 'none'; F.pool.visible = false; const mid = LEGS.moon.getPointAt(0.52), dir = mid.clone().sub(m.position).normalize(), eye = mid.clone().addScaledVector(dir, 62); rig.to({ pos: eye, look: mid.clone().add(V(0, 1.6, 0)), fov: tall() ? 27 : 19 }); rig.snap(); F.go('moon'); const cross = this.ride('moon', spoken('zl_moon') + 2.6, 1); await this.tween(this.fade, { v: 1, duration: 0.4 }); await this.wait(0.7); await this.say('zl_moon'); ui.clearSub(); await cross; await this.tween(this.fade, { v: 0, duration: 0.25 }); m.scale.setScalar(1)
    // Then the scarf.
    F.go('fall'); this.view = 'front'; this.track(1); rig.snap(); const s1 = spoken('zl_4', 'zl_5', 'zl_6') + 1.2, s2 = spoken('zl_7', 'zl_8', 'zl_9') + 0.6, fall = this.ride('fall', s1, 0.4); void this.tween(this.fade, { v: 1, duration: 0.3 }).catch(() => {}); await this.wait(0.35); mix.play('flap'); void this.lose(); await this.say('zl_4'); await this.say('zl_5'); mix.play('bray'); await this.say('zl_6'); await fall
    this.view = 'chase'; rig.speed = 3.2; gsap.to(U.maw, { value: 1, duration: 1.6, ease: 'back.out(1.5)' }); mix.play('maw'); const dive = this.ride('fall', s2, 0.74); await this.say('zl_7'); mix.play('growl', { rate: 0.8 }); rig.shake = 0.5; await this.say('zl_8'); await this.say('zl_9'); ui.clearSub(); await dive; await this.swallow()
  }
  private ride(leg: Leg, sec: number, to: number) { const F = this.z.flight; F.leg = leg; return this.tween(F, { u: to, duration: sec, ease: 'none' }) }
  private async lose() { const s = this.z.scarf, keep = s.parent!, c = this.z.act1.scene; await this.wait(0.6); c.attach(s); const p = s.position; gsap.to(s.rotation, { x: 4, y: 7, duration: 2.6 }); await this.tween(p, { x: p.x - this.z.flight.dir.x * 14, y: p.y + 7, z: p.z - this.z.flight.dir.z * 14, duration: 2.4, ease: 'power1.in' }).catch(() => {}); s.visible = false; keep.add(s); s.position.set(0, 0, 0); s.rotation.set(0, 0, 0); s.scale.setScalar(1) }
  /** Everything goes in. Nothing is signed for. */
  private async swallow() {
    const { z, mix, rig } = this, f = this.post.final.uniforms; this.view = 'none'; rig.to(shot([5.5, 3.0, 30], [0, 6.5, 0], 58), 3.4); const sc = z.train.scale; gsap.to(sc, { x: 0.5, y: 0.5, z: 0.5, duration: 1.4, ease: 'power1.in' }); mix.play('whoosh'); await this.ride('fall', 1.5, 1); z.train.visible = false; mix.play('chomp'); rig.shake = 1.1; U.shake.value = 1; z.act1.dropSnow(80); f.aberration.value = 0.6; gsap.to(f.aberration, { value: 0, duration: 0.9 }); gsap.to(U.eyes, { value: 0.35, duration: 0.5 }); await this.tween(U.maw, { value: 0, duration: 0.22, ease: 'power3.in' }); gsap.to(U.glow, { value: 1.5, duration: 0.8 }); await this.wait(1.5); mix.play('burp'); await this.wait(0.9); await this.dark()
  }
  /** The same story in four still pictures, for those who prefer the ground. */
  private async still() {
    const { z, rig, ui, mix } = this, F = z.flight, f = this.post.final.uniforms, m = z.act1.moon.group; F.pool.visible = false; F.go('moon'); F.u = 0.52; m.scale.setScalar(4.2); const mid = LEGS.moon.getPointAt(0.52), dir = mid.clone().sub(m.position).normalize(); rig.to({ pos: mid.clone().addScaledVector(dir, 62), look: mid.clone().add(V(0, 1.6, 0)), fov: tall() ? 27 : 19 }); rig.snap(); await this.tween(f.flash, { value: 0, duration: 0.8 }); await this.say('zl_2'); await this.say('zl_moon')
    await this.cut(() => { m.scale.setScalar(1); F.go('fall'); F.u = 0.3; z.scarf.visible = false; F.update(0.016, 0); this.view = 'front'; this.track(1); this.view = 'none' }); await this.say('zl_6'); U.maw.value = 1; await this.cut(() => { F.u = 0.87; F.update(1, 0); rig.to(shot([5.5, 3.0, 34], [0, 6.5, 0], 58)) }); await this.say('zl_7'); await this.say('zl_8'); await this.say('zl_9'); ui.clearSub(); mix.play('chomp'); await this.dark()
  }
  private async dark() { const { mix, ui } = this; mix.machines(0, 1); await this.tween(this.fade, { v: 0, duration: 0.7 }); this.z.train.visible = false; mix.play('gulp'); await this.wait(1.2); await this.say('zd_1'); await this.say('zd_2'); await this.say('zd_3'); ui.clearSub(); await this.wait(0.5); this.report() }
  private report() {
    const F = this.z.flight, n = F.caught, all = F.gifts.length, L: string[] = []; this.air = false; this.view = 'none'; this.z.train.visible = true; record({ act4: { gifts: n, thanks: true } })
    L.push(this.reduced ? 'Vol effectué en mode calme. Le seul de la soirée.' : n === all ? `Cadeaux rattrapés : ${n} sur ${all}. Le Père Noël a failli sourire.` : n ? `Cadeaux rattrapés : ${n} sur ${all}. Les autres sont livrés, quelque part.` : `Cadeaux rattrapés : aucun sur ${all}. La forêt te remercie.`); L.push(this.offers ? `Il t’a fallu ${this.offers + 1} offres pour penser à dire merci.` : 'Tu as dit merci du premier coup. Ça ne s’était jamais vu.'); L.push(this.secret ? 'Tu as lu le vol 1822. Il est enfin arrivé.' : 'Le tableau des départs cache un très vieux vol.'); if (this.pokes > 3) L.push('Le patron a été touché plusieurs fois. Pas ému.')
    this.state = 'end'; this.mix.machines(0.35, 2); this.ui.report({ title: 'Fin du quatrième acte', text: 'Le traîneau, les rennes et tous les cadeaux du monde sont dans l’estomac du sapin. Il ne reste plus qu’à lui parler.', lines: L, next: 'Revenir au sapin' }); this.ui.set('end'); dispatchEvent(new CustomEvent('noel:interlude', { detail: 5 })); this.fade.v = 1; this.post.final.uniforms.flash.value = 0
  }
  private count() { const F = this.z.flight; this.ui.hint(`Rattrapés : ${F.caught} sur ${F.gifts.length}`, 3) }

  // ---- Curiosity --------------------------------------------------------------------------
  hover(id: string | null) { if (id === this.hot) return; this.hot = id; document.getElementById('scene')!.style.cursor = id && this.state === 'explore' ? 'pointer' : '' }
  click(id: string | null) {
    if (!id) return; if (this.state === 'focus' && id === `deer${this.held}` && this.held !== 1 && this.answer) { this.choose(0); return } if (this.state !== 'explore') return; const z = this.z
    if (id.startsWith('deer')) { void this.guard(() => this.visit(+id.slice(4))); return }
    const poke = (o: THREE.Object3D, rate: number, l: LineId) => { this.mix.play('boing', { rate, gain: 0.5 }); const s = o.scale.x; gsap.killTweensOf(o.scale); gsap.fromTo(o.scale, { y: s * 0.88 }, { y: s, duration: 0.9, ease: 'elastic.out(1.2, 0.3)' }); this.quip(l) }
    if (id === 'santa') { this.pokes++; z.runway.thermo.set(Math.min(0.98, z.runway.thermo.level + 0.02)); this.mix.play('steam', { gain: 0.4 }); poke(z.santa.group, 1, 'zk_santa') } else if (id === 'pignon') poke(z.pignon.group, 1.5, 'zk_pignon'); else if (id === 'vin') poke(z.vinaigrette.group, 1.3, 'zk_vin'); else if (id === 'ressort') poke(z.ressort.group, 1.7, 'zk_ressort'); else if (id === 'bear') { this.mix.play('bearsqueak', { gain: 0.6 }); this.quip('zk_bear') } else if (id === 'temp') { this.mix.play('chime', { rate: 1.6, gain: 0.5 }); this.quip('zk_temp') }
    else if (id === 'sleigh') { this.mix.play('ice', { gain: 0.8 }); this.wobble = 1; this.quip('zr_push', 'zk_sleigh') } else if (id === 'board') this.departures()
  }
  /** Third flap from the bottom, for people who read departure boards to the end. */
  private departures() {
    this.flips++; const b = this.z.runway.board; for (let i = 0; i < 3; i++) this.mix.play('snap', { rate: 1.6 + i * 0.2, gain: 0.4 }); if (this.flips < 3) { b.set(['23:40', 'PARTOUT', 'ANNULÉ'], ['00:00', 'PARTOUT', this.flips === 1 ? 'BIENTÔT' : 'PEUT-ÊTRE'], ['1822', 'UN MERCI', this.flips === 1 ? 'JAMAIS' : 'JAMAIS.']); return }
    this.secret = true; b.set(['1822', 'UN MERCI', 'JAMAIS'], ['1822', 'UN MERCI', 'JAMAIS'], ['1822', 'UN MERCI', 'JAMAIS']); this.mix.play('sparkle', { gain: 0.5 }); this.quip('zx_board'); this.flips = 0
  }

  private track(k: number) {
    const F = this.z.flight, T = F.train.position, d = F.dir, side = V(d.z, 0, -d.x).normalize(), g = this.rig.goal; if (this.view === 'chase') { const far = tall() ? 19 : 15.5; g.pos.copy(T).addScaledVector(d, -far).addScaledVector(V(0, 1, 0), 7.4); g.look.copy(T).addScaledVector(d, 9).add(V(0, 1.2, 0)); g.fov = 52 }
    else if (this.view === 'front') { g.pos.copy(T).addScaledVector(d, tall() ? 23 : 17).addScaledVector(side, tall() ? 4 : 5.5).add(V(0, 3.4, 0)); g.look.copy(T).addScaledVector(d, 4).add(V(0, 2.1, 0)); g.fov = 44 } void k
  }
  tick(dt: number, cam: THREE.Camera, mouse: THREE.Vector2) {
    this.lips(dt); this.post.final.uniforms.fade.value = this.fade.v; const z = this.z
    if (z.aloft) {
      const K = this.keys, kx = +K.has('ArrowRight') - +K.has('ArrowLeft'), ky = +K.has('ArrowUp') - +K.has('ArrowDown'); if (K.size) { this.pointer = false; this.aim.x = damp(this.aim.x, kx, 5, dt); this.aim.y = damp(this.aim.y, ky, 5, dt) } else if (this.pointer) this.aim.set(THREE.MathUtils.clamp(mouse.x * 1.5, -1, 1), THREE.MathUtils.clamp(mouse.y * 1.6, -1, 1)); else this.aim.multiplyScalar(Math.exp(-dt * 1.5)); z.flight.steer.copy(this.air ? this.aim : this.aim.set(0, 0))
      z.flight.update(dt, U.time.value); if (this.view !== 'none') { this.track(dt); this.rig.mode = 'shot'; if (this.view === 'front') this.rig.speed = 7 } const L = z.act1.face.look, p = z.train.position; L.set(THREE.MathUtils.clamp(p.x / 26, -0.9, 0.9), THREE.MathUtils.clamp((p.y - 15) / 24, -0.7, 0.7))
    } else if (this.wobble > 0) { this.wobble = Math.max(0, this.wobble - dt * 1.2); z.train.rotation.z = Math.sin(this.wobble * 40) * 0.03 * this.wobble }
    z.update(dt, cam as THREE.PerspectiveCamera, mouse)
  }
}

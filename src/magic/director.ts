import gsap from 'gsap'
import * as THREE from 'three'
import type { LineId, Mixer } from '../audio/mixer'
import type { Performer } from '../characters/kit'
import type { Post } from '../core/post'
import { clamp, damp, smooth, U } from '../core/shared'
import { download } from '../court/certificate'
import { Act, type Who } from '../story/act'
import { type CameraRig, shot, type Shot } from '../story/camera'
import { cleanName, readDossier } from '../story/dossier'
import type { UI } from '../ui/ui'
import type { Magic } from './magic'
import { postcard } from './postcard'
import { STOREYS, touchTree, TUNE } from './veil'

const tall = () => innerWidth < innerHeight * 0.8, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), FULL = 0.86, /** Mouth shut and embers out. */ OUT = -0.11
const TOKENS = [{ name: 'Les branches basses', color: '#ffb25a' }, { name: 'Autour des yeux', color: '#ff7a6a' }, { name: 'Les hautes branches', color: '#8debff' }, { name: 'La pointe', color: '#ffe3a0' }]
type Part = 'open' | 'light' | 'ask' | 'finale' | 'after'

/** Act V: nobody ever thanked the tree. */
export class MagicDirector extends Act {
  private part: Part = 'open'; private answer: ((i: number) => void) | null = null; private stage = 0; private hand: { x: number; y: number } | null = null; private ray = new THREE.Raycaster(); private ndc = new THREE.Vector2(9, 9); private moved = false; private cam: THREE.Camera | null = null; private woken = 0; private note = 0; private wrong = 0; private secret = false; private flight = -1; private flightLen = 25; private power = { v: 1 }; private staring = false; private eyeLook = new THREE.Vector2(); private lastChime = 0; private strokes = new Set<number>(); private byHand = 0; private moon = 1
  constructor(private g: Magic, private post: Post, rig: CameraRig, mix: Mixer, ui: UI, private photo: (w: number, h: number) => HTMLCanvasElement) {
    super(rig, mix, ui); const move = (e: PointerEvent) => { this.ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); this.moved = true }
    addEventListener('pointermove', move); addEventListener('pointerdown', e => { this.hand = null; move(e) }); addEventListener('pointerup', () => { this.hand = null; this.moved = false })
  }
  get scene() { return this.g.stage.scene }
  private get s() { return this.g.stage }
  private get name() { return cleanName(readDossier().name) }
  protected actor(w: Who): Performer | null { const { s, g } = this; return ({ santa: s.santa, pignon: s.pignon, vinaigrette: s.vinaigrette, ours: g.bear, burnout: g.deer[0], syndic: g.deer[1], vertigo: g.deer[2] } as Partial<Record<Who, Performer>>)[w] ?? null }
  pick(ray: THREE.Ray) { return this.g.pick(ray) ?? this.s.pick(ray) }
  override resize(px: number) { (this.s.snow.material as THREE.ShaderMaterial).uniforms.uPx.value = px; this.s.bursts.px.value = px }

  start(sound = !this.mix.muted) { this.ui.setTokens('lamp', TOKENS); this.mix.unlock(!sound); this.mix.setPlace('dawn'); this.mix.machines(0, 0.1); this.fresh(); void this.guard(() => this.film()) }
  private fresh() { this.g.attach(); this.moon = U.moon.value; U.maw.value = OUT; document.body.classList.remove('live'); this.part = 'open'; this.stage = this.woken = this.note = this.wrong = this.byHand = 0; this.secret = this.staring = this.finished = false; this.flight = -1; this.answer = null; this.strokes.clear(); this.ui.choices(null); this.ui.banner(null); this.ui.unmark(); this.power.v = 1; const f = this.post.final.uniforms; gsap.killTweensOf([f.flash, f.aberration, this.power, this.rig, this.rig.goal]); f.flash.value = f.aberration.value = 0; this.fade.v = 1 }
  leave() { super.leave(); this.answer = null; this.flight = -1; this.staring = false; this.ui.choices(null); this.ui.banner(null); document.body.classList.remove('live'); this.g.detach() }
  again() { this.start() }
  back() {}

  // ---- Shots ------------------------------------------------------------------------------
  private async go(s: Shot, speed = 1.7) { if (this.reduced) await this.cut(() => this.rig.to(s)); else { const far = s.pos.distanceTo(this.rig.goal.pos) > 7 && speed > 1.5; this.rig.to(s, speed); if (far) { this.rig.goal.pos.addScaledVector(s.pos.clone().sub(s.look).normalize(), 0.5); this.rig.snap(); this.rig.goal.pos.copy(s.pos) } await this.wait(far ? 0.3 : 0.5) } }
  private face(o: THREE.Object3D, y: number, dist: number, side = 0.6, fov = 34) { o.updateWorldMatrix(true, false); const h = o.localToWorld(V(0, y, 0)), p = o.localToWorld(V(side, y + 0.12, dist)); return shot(p.toArray(), [h.x, h.y - 0.08, h.z], fov) }
  /** The tree from root to star, the cast at its feet. */
  private get wide() { return shot([1.2, 5.4, tall() ? 31 : 30], [0.6, 12.4, 0], 56) }
  private get boss() { const S = this.s.santa.group.position; return shot([S.x + 1.7, S.y + 2.9, S.z + 5.4], [S.x + (tall() ? 0 : 0.75), S.y + 2.75, S.z], 34) }
  private get desk() { const v = this.s.vinaigrette.group, a = 0.86, o = V(Math.sin(a), 0, Math.cos(a)), p = v.position; return shot([p.x + o.x * 4.3, p.y + 1.5, p.z + o.z * 4.3], [p.x, p.y + 0.95, p.z], 36) }

  // ---- Returned to sender -----------------------------------------------------------------
  private async film() {
    const { g, s, rig, mix } = this; this.state = 'film'; this.ui.set('film'); this.fade.v = 0; s.vinaigrette.mood = 'flat'; mix.preload(['rumble', 'burp', 'maw', 'voice/ma_1'], true); mix.script('ma_1', 'mb_1')
    rig.to(shot([4.5, 2.6, 24], [0, 5.6, 0], 52)); rig.snap(); void this.tween(this.fade, { v: 1, duration: 1.6 }).catch(() => {}); if (!this.reduced) rig.to(shot([2.2, 2.4, 21.5], [0, 4.6, 0], 50), 0.6)
    await this.wait(1.5); mix.play('hiccup'); U.shake.value = 0.5; await this.wait(0.9); mix.play('rumble'); rig.shake = 0.4; gsap.to(U.maw, { value: 0.35, duration: 1.4 }); await this.wait(1.5)
    if (this.reduced) { mix.play('burp'); await this.cut(() => { g.settle(); rig.to(this.wide) }) } else {
      mix.play('burp', { rate: 0.8 }); gsap.to(U.maw, { value: 1, duration: 0.18 }); rig.shake = 0.9; U.shake.value = 1; s.dropSnow(60); rig.to(shot([1.5, 4.2, 29], [0.8, 4.6, 8], 50), 2.6)
      const out = async (i: number, turns: number, sec = 1.05) => { const { p, ry } = g.spot(i); mix.play('pop', { rate: 0.8 + i * 0.1, gain: 0.7 }); await g.spit(g.cast[i].group, p, ry, g.size(i), sec, turns).then(() => { mix.play('whump', { rate: 0.9 + i * 0.12, gain: 0.8 }); rig.shake = Math.max(rig.shake, 0.4) }) }
      s.pignon.mood = 'panic'; s.pignon.flail = 1; const all: Promise<void>[] = []; for (const [i, turns] of [[1, 2], [3, 1], [2, 1], [4, 2], [0, 1]] as const) { all.push(out(i, turns, i ? 1.05 : 1.35)); await this.wait(0.42) } await Promise.all(all); this.check(this.run); mix.play('gulp')
    }
    gsap.to(U.maw, { value: OUT, duration: 1.6 }); await this.wait(0.5); s.santa.mood = 'flat'; s.pignon.flail = 0.6
    await this.go(this.face(s.pignon.group, 1.25, 3.4, 1.9, 38)); await this.say('ma_1'); s.pignon.flail = 0
    await this.go(this.boss); await this.say('ma_2'); s.peek(true); await this.go(this.desk); await this.say('ma_3')
    await this.go(this.face(g.deer[1].group, 1.6, 4.4, 0.6, 38)); await this.say('ma_4'); s.santa.target = V(0, 14, 0); await this.go(this.boss); await this.say('ma_5'); s.santa.target = s.eyeTarget; s.peek(true); await this.go(this.desk); await this.say('ma_6')
    await this.go(this.boss); s.santa.gesture = 1; await this.say('ma_7'); s.santa.gesture = 0; await this.relight()
  }
  skip() {
    if (this.state !== 'film') return
    if (this.part === 'open') void this.guard(async () => { gsap.killTweensOf([this.fade, U.maw]); this.fade.v = 1; await this.cut(() => { this.g.reset(); this.g.settle(); this.rig.to(this.wide) }); await this.relight() })
    else if (this.part === 'finale') void this.guard(async () => { this.flight = -1; this.staring = false; this.ui.banner(null); await this.cut(() => { this.blaze(); this.rig.mode = 'orbit' }); this.free() })
  }

  // ---- A hand on the branches -------------------------------------------------------------
  private async relight() {
    const { ui, rig, s } = this; this.part = 'light'; ui.clearSub(); if (!this.reduced) rig.to(this.wide, 1.4); s.pignon.mood = 'panic'; s.santa.mood = 'tired'; this.hand = null; this.moved = false; this.state = 'explore'; ui.set('explore'); this.mix.machines(0.35, 3); this.mix.script('mb_1', 'mc_5'); gsap.to(U.eyes, { value: 0.12, duration: 2 })
    ui.hint(matchMedia('(pointer: coarse)').matches ? 'Passe le doigt sur le sapin. Doucement, partout.' : 'Passe la souris sur le sapin. Doucement, partout.', 12)
  }
  /** Every lit cell rings; the tree opens an eye as it remembers what it is for. */
  private stroke(x: number, y: number, r: number) {
    const v = this.g.veil, from = this.hand, d = from ? Math.hypot(x - from.x, y - from.y) : 0, n = Math.max(1, Math.ceil(d / (r * 0.4))); let woke = 0
    for (let k = 1; k <= n; k++) woke += v.brush(from ? from.x + (x - from.x) * k / n : x, from ? from.y + (y - from.y) * k / n : y, r); this.hand = { x, y }; if (!woke) return
    this.woken += woke; if (this.t - this.lastChime > 0.14) { this.lastChime = this.t; this.mix.play('chime', { rate: [0.5, 0.561, 0.63, 0.749, 0.841][Math.floor(Math.random() * 5)] * (y > 13 ? 2 : 1), gain: 0.3, pan: clamp(x / 12, -0.7, 0.7) }) }
    this.s.bursts.emit(V(x, y, 6.5 - y * 0.2), Math.min(6, 1 + (woke >> 2)), new THREE.Color(2.4, 1.6, 0.7), { speed: 1.3, grav: 0.8, size: 0.13, spread: r, life: 1.1 }); this.follow()
  }
  private follow() {
    const p = this.g.veil.progress, { mix, ui, s } = this; gsap.to(U.eyes, { value: 0.12 + p * 0.55, duration: 1, overwrite: true }); mix.machines(0.35 + p * 0.65, 1.5); [0.2, 0.42, 0.64, FULL].forEach((v, i) => { if (p >= v && !this.strokes.has(i)) { this.strokes.add(i); ui.mark(i, TOKENS[i].name) } })
    if (this.stage < 1 && p > 0.22) { this.stage = 1; this.quip('mb_1') }
    if (this.stage < 2 && p > 0.46) { this.stage = 2; gsap.to(s.baubles.drift, { lift: 0.5, duration: 5, ease: 'sine.inOut' }); mix.play('sparkle', { gain: 0.6 }); this.quip('mb_2') }
    if (this.stage < 3 && p > 0.68) { this.stage = 3; this.giveBack(); this.quip('mb_3') }
    if (p >= FULL && this.part === 'light') { this.part = 'ask'; void this.guard(() => this.lastStar()) }
  }
  /** The presents come out the way they went in. */
  private giveBack() { const { g, mix, rig } = this; mix.play('burp', { gain: 0.6, rate: 1.2 }); if (this.reduced) { g.gifts.forEach((x, i) => gsap.to(x.g.scale, { x: 1, y: 1, z: 1, duration: 0.6, delay: i * 0.08 })); g.showBear(); return } gsap.timeline().to(U.maw, { value: 0.8, duration: 0.3 }).to(U.maw, { value: 0.1, duration: 1 }, g.gifts.length * 0.16 + 0.5); g.gifts.forEach((x, i) => gsap.delayedCall(i * 0.16, () => { if (!x.g.parent) return; if (i % 2 === 0) mix.play('pop', { rate: 0.9 + (i % 7) * 0.09, gain: 0.35 }); void g.spit(x.g, x.home, x.ry, 1, 0.9, 1) })); gsap.delayedCall(g.gifts.length * 0.16 + 0.3, () => { if (this.g.bear.group.parent) { g.showBear(); mix.play('bearsqueak', { gain: 0.6 }) } }); rig.shake = 0.3 }
  /** Keyboard and screen reader: one storey at a time. */
  token(i: number) {
    if (this.part !== 'light' || this.state !== 'explore') return; const k = { v: -1 }, y = STOREYS[i], half = 11 - i * 2.2
    this.byHand++; gsap.to(k, { v: 1, duration: 1.7, ease: 'sine.inOut', onUpdate: () => { if (this.part !== 'light') return; for (const dy of [-1.7, 1.7]) { this.hand = null; this.stroke(k.v * half, y + dy, 3.1) } this.hand = null } })
  }

  private ask(o: string[]) { const id = this.run; this.ui.choices(o); return new Promise<number>(r => { this.answer = r }).then(i => { this.check(id); return i }) }
  override choose(i: number) { const f = this.answer; if (!f) return; this.answer = null; this.ui.choices(null); this.mix.play('snap', { gain: 0.4 }); f(i) }
  private async lastStar() {
    const { ui, rig, mix, g } = this; ui.set('cinema'); this.state = 'focus'; if (g.gifts[0].g.scale.x < 0.5) this.giveBack(); await this.wait(1.6); gsap.to(U.eyes, { value: 0.85, duration: 1.4, ease: 'back.out(1.4)' }); mix.play('growl', { rate: 1.25, gain: 0.5 }); mix.script('mc_1', 'mf_3'); mix.preload(['glory', 'ignite']); await this.wait(0.6)
    await this.go(shot([1.6, 9, tall() ? 31 : 27], [1.6, 15.5, 0], 54), 1.1); await this.say('mb_4')
    for (;;) {
      const i = await this.ask(['Pardon', 'Mange', 'Merci']); if (i === 2) break; this.wrong++; ui.clearSub()
      if (i === 1) { mix.play('maw'); rig.shake = 0.5; gsap.timeline().to(U.maw, { value: 1, duration: 0.5, ease: 'back.out(2)' }).to(U.maw, { value: 0.1, duration: 1.2 }, 1.2) } else { mix.play('growl', { gain: 0.6 }); gsap.timeline().to(U.eyes, { value: 0.3, duration: 0.3 }).to(U.eyes, { value: 0.85, duration: 0.8 }, 1) }
      await this.wait(0.7); await this.say(i ? 'mc_2' : 'mc_1')
    }
    ui.clearSub(); await this.finale()
  }

  // ---- What the evening was for -----------------------------------------------------------
  /** The state everything ends in, whichever way one gets there. */
  private blaze() { const { g, s } = this; gsap.killTweensOf([U.glow, U.sync, U.eyes, U.smile, U.maw, U.lift, U.moon, this.power, s.baubles.drift, g]); this.power.v = 1; g.veil.fill(1); U.glow.value = 1.5; U.lift.value = 1; U.sync.value = 0.7; U.eyes.value = 1; U.smile.value = 1; U.maw.value = 0.2; U.moon.value = this.moon; s.star.hot.value = 1; s.baubles.drift.lift = 0.75; s.baubles.drift.spin = 0; g.settle(true); g.bear.group.scale.setScalar(0.8); g.aloft = 1; this.stage = 3; s.santa.mood = s.pignon.mood = 'warm'; if (this.mix.clock('glory') === null) this.mix.fromTop('glory'); this.mix.machines(0.7, 1) }
  private async finale() {
    const { g, s, rig, mix, ui } = this, f = this.post.final.uniforms; this.part = 'finale'; this.state = 'film'; ui.set('film')
    // Silence. Two hundred years of it.
    mix.machines(0, 0.6); await this.tween(this.power, { v: 0.22, duration: 1.1 }); await this.go(shot([0.6, 7.2, tall() ? 24 : 19], [0, 9.6, 0], 46), 1.3); await this.wait(0.9); mix.play('rumble'); U.shake.value = 0.4; rig.shake = 0.35; gsap.to(U.maw, { value: 0.55, duration: 0.7, yoyo: true, repeat: 1, repeatDelay: 0.6 }); await this.wait(0.35); await this.say('mc_3'); ui.clearSub(); gsap.to(U.smile, { value: 1, duration: 1.2, ease: 'back.out(1.6)' }); await this.wait(0.9)
    // The star.
    const T = s.starWorld(); if (!this.reduced) rig.to(shot([T.x - 2.5, T.y - 1.5, T.z + 13], [T.x, T.y, T.z], 44), 1.5); else await this.cut(() => rig.to(this.wide)); mix.play('ignite'); await this.wait(1.1); gsap.to(U.moon, { value: this.moon, duration: 2 })
    mix.fromTop('glory'); mix.machines(1, 0.05); mix.musicLevel(0.62, 0.3); gsap.to(s.star.hot, { value: 2.2, duration: 0.25 }); gsap.to(s.star.hot, { value: 1, duration: 3, delay: 0.5 }); if (!this.reduced) { f.flash.value = 0.55; gsap.to(f.flash, { value: 0, duration: 1.6 }) } s.burst(T, 120, '#ffd27a', 7); g.veil.fill(1); U.lift.value = 1
    gsap.to(this.power, { v: 1, duration: 0.5 }); gsap.to(U.glow, { value: this.reduced ? 1.4 : 1.8, duration: 2.4, ease: 'power2.out' }); gsap.to(U.sync, { value: 0.7, duration: 2 }); gsap.to(U.eyes, { value: 1, duration: 1 }); gsap.to(U.wind, { value: 0.6, duration: 3 }); s.santa.mood = s.pignon.mood = 'warm'; for (const d of g.deer) d.mood = 'wired'
    gsap.to(s.baubles.drift, { lift: 1, duration: 4, ease: 'sine.inOut' }); if (!this.reduced) gsap.to(s.baubles.drift, { spin: 6.2832, duration: 26, ease: 'sine.inOut' }); gsap.to(g, { aloft: 1, duration: this.reduced ? 0.1 : 9, delay: 1.5, ease: 'none' }); mix.play('takeoff', { gain: 0.35 })
    if (this.reduced) { await this.wait(4); await this.say('md_1'); ui.clearSub(); await this.wait(3) } else { await this.wait(1.4); this.flight = 0; for (let k = 0; k < 7; k++) { await this.wait(k === 3 ? 1.6 : 3); const p = V((k % 2 ? -1 : 1) * (5 + k), 17 + (k % 3) * 4, 5); s.bursts.emit(p, 60, new THREE.Color(['#ffd27a', '#ff8f7a', '#8debff', '#9fe8b8'][k % 4]).multiplyScalar(3), { speed: 7, grav: 1.8, size: 0.3, life: 2 }); mix.play('sparkle', { gain: 0.35, pan: k % 2 ? -0.5 : 0.5 }); if (k === 3) { await this.say('md_1'); ui.clearSub() } } }
    // The greeting.
    this.flight = -1; await this.go(shot([0.6, 6.4, tall() ? 34 : 30], [0, 12.6, 0], 58), 1.0); ui.banner(this.name ? `Joyeux Noël, ${this.name}` : 'Joyeux Noël, témoin'); await this.wait(4.6); ui.banner(null); await this.wait(0.7)
    s.santa.target = V(0, 14, 0); await this.go(this.boss); await this.wait(0.3); await this.say('mc_4'); s.santa.target = s.eyeTarget; s.peek(true); await this.go(this.desk); await this.say('mc_5')
    mix.machines(0.6, 2); s.santa.mood = 'tired'; await this.go(this.boss, 1.6); await this.wait(0.5); await this.say('mf_1'); s.santa.gesture = 0.5; await this.say('mf_2'); s.santa.gesture = 0
    const S = s.santa.group.position; rig.to(shot([S.x + 0.7, S.y + 3.0, S.z + 3.5], [S.x + 0.1, S.y + 2.95, S.z], 30), this.reduced ? 9 : 0.9); await this.wait(0.7); this.staring = true; gsap.to(U.smile, { value: 0, duration: 0.25 }); await this.say('mf_3'); ui.clearSub(); await this.wait(0.8); this.staring = false; gsap.to(U.smile, { value: 1, duration: 1 }); s.santa.mood = 'warm'; mix.machines(1, 2)
    if (this.reduced) await this.cut(() => { this.rig.mode = 'orbit' }); this.free()
  }
  /** The tree is yours for as long as you like. */
  private free() { const { ui, rig } = this; this.part = 'after'; this.state = 'explore'; ui.clearSub(); ui.setInvite('Refermer le conte'); ui.set('invite'); rig.mode = 'orbit'; rig.speed = 1.6; rig.aim(0, tall() ? 11 : 9); gsap.to(this.s.baubles.drift, { lift: 0.75, duration: 3 }); ui.hint('Reste encore un peu. Les boules connaissent une chanson.', 9) }
  enter() { if (this.part === 'after') void this.guard(() => this.close()) }

  private async close() {
    const { ui, rig, mix, s } = this; this.state = 'film'; ui.set('cinema'); const far = tall() ? shot([0, 7, 34], [0, 6.5, 0], 58) : shot([-6.5, 6.5, 33], [-7.5, 11.5, 0], 56); if (this.reduced) await this.cut(() => rig.to(far)); else rig.to(far, 1.1)
    await this.say('me_1'); ui.clearSub(); await this.wait(0.3); mix.machines(0.55, 3); const d = readDossier(), L: string[] = []
    L.push(this.wrong ? `Il t’a fallu ${this.wrong + 1} essais pour trouver le mot. Il attendait depuis 1822.` : 'Merci, du premier coup. Il attendait depuis 1822.')
    if (d.act1?.moon) L.push('La lune est toujours en carton. Personne n’a rien dit.'); else if (d.act1?.shakes) L.push('Tu l’avais secoué. Il a décidé d’oublier.')
    if (d.act4?.gifts) L.push(`${d.act4.gifts} cadeau${d.act4.gifts > 1 ? 'x' : ''} rattrapé${d.act4.gifts > 1 ? 's' : ''} en vol, tous rendus, presque propres.`)
    L.push(this.secret ? 'Onze notes justes. Ta place de sapin commence lundi.' : 'Les boules connaissent une chanson. Il faut en toucher onze.')
    s.santa.mood = 'warm'; this.state = 'end'; ui.report({ title: this.name ? `Joyeux Noël, ${this.name}` : 'Joyeux Noël', text: 'Malgré toutes ces catastrophes, Noël reste Noël. Et surtout, reste sage. Il surveille.', lines: L, next: 'Recommencer le conte', live: true, extra: { label: 'Garder une carte', run: () => this.card() } }); ui.set('end')
  }
  private async card() { const m = innerWidth < 700 ? 0.7 : 1, cam = this.cam as THREE.PerspectiveCamera; await document.fonts.load('600 40px "Grenze Gotisch Variable"').catch(() => {}); cam.position.set(1.2, 6.5, 31); cam.fov = 60; cam.lookAt(0.8, 12.4, 0); cam.updateMatrixWorld(); await download(postcard(this.photo(Math.round(972 * m), Math.round(956 * m)), this.name, location.host), 'joyeux-noel.png') }

  // ---- Curiosity --------------------------------------------------------------------------
  hover(id: string | null) { if (id === this.hot) return; this.hot = id; const live = this.part === 'after' && this.state === 'explore'; document.getElementById('scene')!.style.cursor = id && live ? 'pointer' : ''; this.s.baubles.setHot(live && id?.startsWith('ball') ? +id.slice(4) : -1) }
  click(id: string | null) {
    if (this.part !== 'after' || this.state !== 'explore' || !id) return; const { s, mix } = this
    if (id.startsWith('ball') || id.startsWith('world')) { const p = id.startsWith('ball') ? s.baubles.pts[+id.slice(4)].at : s.worlds[+id.slice(5)].center; if (id.startsWith('ball')) s.baubles.pts[+id.slice(4)].push = 0.7; mix.play('chime', { rate: 0.8 * 2 ** (TUNE[this.note] / 12), gain: 0.9 }); s.burst(p, 24, '#ffd27a', 2.6); if (++this.note === TUNE.length) { this.note = 0; this.secret = true; mix.play('jingle'); s.burst(s.starWorld(), 120, '#ffd27a', 7); U.shake.value = this.reduced ? 0.2 : 0.7; this.quip('mx_1') } return }
    const hop = (o: THREE.Object3D, rate: number, l: LineId) => { mix.play('boing', { rate, gain: 0.5 }); const y = o.scale.x; gsap.killTweensOf(o.scale); gsap.fromTo(o.scale, { y: y * 0.88 }, { y, duration: 0.9, ease: 'elastic.out(1.2, 0.3)' }); this.quip(l) }
    if (id === 'santa') hop(s.santa.group, 1, 'mp_1'); else if (id === 'bear') mix.play('bearsqueak', { gain: 0.7 }); else if (id.startsWith('eye') || id === 'maw') { mix.play('rumble', { gain: 0.7 }); this.quip('mc_3') } else if (id === 'star') { mix.play('sparkle'); s.burst(s.starWorld(), 60, '#ffd27a', 5) } else if (id.startsWith('deer')) { mix.play('bray', { gain: 0.5 }) }
  }

  private track(dt: number) {
    if (this.flight < 0) return; this.flight += dt; const k = clamp(this.flight / this.flightLen), e = k * k * (3 - 2 * k), a = -0.25 + Math.sin(e * Math.PI) * -0.75 + e * 1.15, far = (tall() ? 30 : 22) + smooth(0.55, 1, k) * 5, h = 23 - 15 * smooth(0.05, 0.6, k) + 4 * smooth(0.7, 1, k), G = this.rig.goal; this.rig.mode = 'shot'; this.rig.speed = 1.3
    G.pos.set(Math.sin(a) * far, h, Math.cos(a) * far); G.look.set(Math.sin(a) * -1 + 1.5 * (1 - e), 12 + 9 * (1 - smooth(0, 0.55, k)), 0); G.fov = 52
  }
  tick(dt: number, cam: THREE.Camera, mouse: THREE.Vector2) {
    this.lips(dt); this.cam = cam; const { g, s } = this; this.post.final.uniforms.fade.value = this.fade.v
    if (this.part === 'light' && this.state === 'explore' && this.moved) { this.moved = false; this.ray.setFromCamera(this.ndc, cam); const h = touchTree(this.ray.ray); if (h) this.stroke(h.x, h.y, matchMedia('(pointer: coarse)').matches ? 2.9 : 2.4); else this.hand = null }
    if (this.part === 'light' || this.part === 'ask' || this.part === 'open') { const p = g.veil.progress, G = damp(U.glow.value, 0.06 + p * 0.94, 3, dt); U.glow.value = G; U.lift.value = 1.7 / Math.max(0.06, G) * (p > 0 ? 1 : 0); U.moon.value = damp(U.moon.value, this.moon * (0.5 + 0.5 * p), 2, dt); if (this.part === 'light' && this.stage < 3) U.maw.value = damp(U.maw.value, OUT * (1 - p), 3, dt); if (this.part === 'ask') g.veil.spread(dt) } else if (this.part === 'finale' && this.power.v < 0.999) { U.lift.value = this.power.v * 1.7 }
    const b = this.mix.clock('glory'); if (b !== null && (this.part === 'finale' || this.part === 'after')) U.pulse.value = b * 100 / 60 / 3 * 2 * Math.PI // one wave per bar, exactly with the waltz
    if (this.staring) U.shake.value = Math.max(U.shake.value, 0.06)
    this.eyeLook.lerp(mouse, 1 - Math.exp(-5 * dt)); s.face.look.set(this.eyeLook.x * 0.9, this.eyeLook.y * 0.7 - 0.25); this.track(dt); g.update(dt); s.worldLight.intensity *= Math.exp(-dt * 4); s.update(dt, cam, mouse, -1)
  }
}

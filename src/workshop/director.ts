import gsap from 'gsap'
import { record } from '../story/dossier'
import * as THREE from 'three'
import type { LineId, Mixer } from '../audio/mixer'
import type { UI } from '../ui/ui'
import type { Post } from '../core/post'
import type { Performer } from '../characters/kit'
import type { Elf } from '../characters/elf'
import { Act, type Who } from '../story/act'
import { type CameraRig, shot, type Shot } from '../story/camera'
import { station, W } from './room'
import { type Item, U_OUT } from './line'
import { GiftWrap } from './giftwrap'
import type { Workshop } from './workshop'

/** Portrait screens lose the sides: centre the speaker there. */
const tall = () => innerWidth < innerHeight * 0.8

export const JOBS = [
  { id: 'chain', name: 'La chaîne quatre', title: 'La chaîne quatre', color: '#ff9d7a', hint: 'Clique sur les paquets qui gigotent. Il en faut trois.' },
  { id: 'form', name: 'La démission', title: 'La démission', color: '#c9d3e6', hint: 'Clique sur le bureau pour tamponner.' },
  { id: 'valve', name: 'La vanne', title: 'La vanne', color: '#f5c76a', hint: 'Clique sur la roue rouge pour la tourner.' },
  { id: 'bear', name: 'Le contrôle qualité', title: 'Le contrôle qualité', color: '#e8b27a', hint: 'Clique sur l’ours. À tes risques.' },
] as const

/** Act II: the visitor is the plumber. Four repairs, one lever, and the reason for Christmas. */
export class WorkshopDirector extends Act {
  private focused = -1; private step = [0, 0, 0, 0]; private done = [false, false, false, false]; private busy = false; private tugs = 0; private stats = { parcels: 0, hiccup: 0, pokes: 0 }; private wrap = new GiftWrap(); private gulpT = 0
  constructor(private w: Workshop, private post: Post, rig: CameraRig, mix: Mixer, ui: UI) { super(rig, mix, ui); w.scene.add(this.wrap.group); w.line.onSwallow = i => { if (!i.open && this.t - this.gulpT > 3) { this.gulpT = this.t; mix.play('gulp', { gain: 0.35, pan: 0.6 }) } }; w.line.onWrap = () => { w.wrapper.chew = 1; if (this.state !== 'end') mix.play('pop', { gain: 0.12, rate: 0.7 }) } }
  get scene() { return this.w.scene }
  protected actor(who: Who): Performer | null { const w = this.w; return ({ santa: w.santa, pignon: w.pignon, vinaigrette: w.vinaigrette, preavis: w.preavis, edredon: w.edredon, ressort: w.ressort, etiquette: w.etiquette, ours: w.bear } as Partial<Record<Who, Performer>>)[who] ?? null }
  pick(ray: THREE.Ray) { return this.w.pick(ray) }
  resize(px: number) { this.w.bursts.px.value = px; this.w.room.px.value = px }
  private captive(): Elf | null { return [this.w.edredon, this.w.ressort, this.w.etiquette][this.step[0]] ?? null }

  start(sound = !this.mix.muted) { this.ui.setTokens('gauge', JOBS.map(j => ({ name: j.name, color: j.color }))); this.ui.setInvite('Tirer le levier'); this.mix.unlock(!sound); this.mix.setPlace('workshop'); this.mix.machines(1, 0.1); this.fresh(); void this.guard(() => this.film()) }
  private fresh() { gsap.killTweensOf([W.power, W.pit, this.w.lift, this.rig, this.w.wrapper]); this.w.attach(); this.w.reset(); this.wrap.k = 0; this.step = [0, 0, 0, 0]; this.done = [false, false, false, false]; this.tugs = 0; this.busy = false; this.finished = false; this.focused = -1; this.stats = { parcels: 0, hiccup: 0, pokes: 0 }; this.w.line.rider = this.captive(); const f = this.post.final.uniforms; gsap.killTweensOf([f.flash, f.aberration]); f.aberration.value = 0; f.flash.value = 0; this.ui.unmark() }
  leave() { super.leave(); this.w.detach() }

  // ---- The film ---------------------------------------------------------------------------
  private async go(s: Shot, speed = 1.2) { if (this.reduced) await this.cut(() => this.rig.to(s)); else this.rig.to(s, speed) }
  private async film() {
    const { w, rig, mix } = this, S = w.santa.group.position; this.state = 'film'; this.ui.set('film'); mix.swell(0, 0.1); mix.preload(['voice/w_welcome', 'voice/w_inside', 'voice/w_busy', 'burp', 'steps', 'stamp'], true); mix.script('w_knot', 'x_label')
    this.fade.v = 1; const f = this.post.final.uniforms; f.flash.value = this.reduced ? 0 : 2; gsap.to(f.flash, { value: 0, duration: 2.2, ease: 'power2.out' })
    rig.to(shot([0, 2.7, 12.0], [0, 3.0, -6], 74)); rig.snap(); rig.to(shot([0, 3.6, 7.8], [0, 4.4, -8], 56), 0.7); await this.wait(3.0)
    if (!this.reduced) { rig.to(shot([-2.4, 6.6, 6.4], [2.2, 6.2, -9], 54), 0.6); await this.wait(0.8) } await this.say('w_welcome')
    await this.go(shot([S.x + 2.6, 3.1, S.z + 5.6], [S.x + (tall() ? 0 : 0.45), 2.75, S.z], 36), 1.5); if (!this.reduced) await this.wait(1.3); mix.play('burp', { gain: 0.5, rate: 0.9 }); rig.shake = 0.45; w.stomach.swell = 1; await this.wait(0.9); w.stomach.swell = 0; await this.say('w_inside')
    // Chain four, as advertised: one of the wriggling parcels comes out right on cue.
    const elf = w.line.items.filter(i => i.kind === 'elf').sort((a, b) => Math.abs(a.u - U_OUT) - Math.abs(b.u - U_OUT))[0], d = U_OUT - 0.02 - elf.u; w.line.items.forEach(i => { i.u = (i.u + d + 1) % 1 })
    w.lap.pignon = 0; const p = w.pignon; p.group.position.set(0.3, 0, -3.4); p.run = 1; p.flail = 1; p.group.rotation.y = 1.4; mix.play('steps', { pan: -0.4 })
    await this.go(shot([4.9, 3.0, 0.4], [3.0, 1.9, -8], 44), 1.7); await this.tween(p.group.position, { x: 2.7, z: -4.4, duration: 1.3, ease: 'power1.out' }); p.run = 0; gsap.to(p.group.rotation, { y: 0.35, duration: 0.3 }); await this.say('w_busy'); p.flail = 0.1; await this.say('w_knot'); await this.say('w_knot2')
    await this.go(this.view(1), 1.8); if (!this.reduced) await this.wait(0.9); w.lap.pignon = 1; p.flail = 0.3; await this.say('w_resign'); w.desk.len = 0.5; await this.say('w_form')
    await this.go(shot([S.x + 1.9, 3.1, S.z + 5.0], [S.x + (tall() ? 0 : 0.35), 2.8, S.z], 34), 1.6); if (!this.reduced) await this.wait(0.8); w.santa.gesture = 1; await this.say('w_wrench'); w.santa.gesture = 0; await this.explore(true)
  }
  skip() { if (this.finished) return; void this.guard(async () => { const w = this.w; w.lap.pignon = 1; w.pignon.flail = 0.3; w.santa.gesture = 0; w.stomach.swell = 0; this.post.final.uniforms.flash.value = 0; await this.explore(true) }) }

  // ---- Repairs ----------------------------------------------------------------------------
  private async explore(first: boolean) {
    this.state = 'explore'; this.focused = -1; this.ui.set('explore'); this.rig.mode = 'room'; this.rig.speed = 2; if (!first) return
    this.rig.aim(0, 3.4); this.mix.preload(['stamp', 'pop', 'valve', 'burp', 'lever', 'powerdown', 'hiccup', 'honk', 'bearsqueak', ...(['d_hello', 'k_hello', 'o_friend', 'c_edredon'].map(x => `voice/${x}`))], true)
    this.ui.hint(matchMedia('(pointer: coarse)').matches ? 'Glisse pour regarder autour de toi. Quatre pannes à réparer.' : 'Glisse pour regarder autour de toi, molette pour lever les yeux. Quatre pannes à réparer.', 9)
  }
  private view(i: number): Shot {
    const w = this.w, L = (g: THREE.Object3D, x: number, y: number, z: number) => { g.updateWorldMatrix(true, false); return g.localToWorld(new THREE.Vector3(x, y, z)).toArray() }
    return i === 0 ? shot([4.4, 3.2, 0.2], [3.7, 1.75, -8.4], 45) : i === 1 ? shot(L(w.desk.group, 0.9, 2.9, 5.3), L(w.desk.group, 0.1, 1.65, 0), 38) : i === 2 ? shot(L(w.stomach.group, 0.8, 2.6, 6.6), L(w.stomach.group, 0.1, 2.1, 0), 41) : shot(L(w.bear.group, 0.5, 1.9, 5.4), L(w.bear.group, 0.05, 1.85, 0), 42)
  }
  private async focus(i: number) {
    if (this.finished) return; this.state = 'focus'; this.focused = i; this.busy = false; this.ui.setCaption(JOBS[i].title); this.ui.set('focus'); this.mix.play('whoosh', { gain: 0.35 }); if (!this.done[i]) this.ui.hint(JOBS[i].hint, 12); else this.ui.hint('')
    await this.go(this.view(i), 2.4); await this.wait(0.7); if (this.done[i]) return
    if (i === 1 && !this.step[1]) await this.say('d_hello'); if (i === 2 && !this.step[2]) await this.say('k_hello'); this.ui.clearSub()
  }
  back() { if (this.state !== 'focus' || this.finished) return; void this.guard(async () => { const i = this.focused; this.busy = false; this.w.bear.lean = 0; await this.explore(false); if (i >= 0) this.rig.aim([0.42, -0.42, -1.1, 1.2][i], 3) }) }
  token(i: number) { if (this.state === 'focus' && this.focused === i) this.act(i); else if (this.state === 'explore' || this.state === 'focus') void this.guard(() => this.focus(i)) }
  private act(i: number) {
    if (this.busy || this.done[i]) return
    if (i === 0) { const it = this.w.line.items.filter(x => x.kind === 'elf' && this.w.line.clickable(x))[0]; if (it) this.open(it); else this.ui.hint('Le prochain sort de la machine dans un instant…', 4) } else if (i === 1) this.stamp(); else if (i === 2) this.valve(); else this.quality()
  }
  private async repaired(i: number) { this.done[i] = true; this.ui.mark(i, JOBS[i].name); this.mix.play('sparkle', { gain: 0.6 }); if (this.done.every(Boolean)) await this.ready() }

  private open(it: Item) {
    const w = this.w, at = w.line.at(it); it.open = true; this.mix.play('pop'); w.scraps.burst(at, 34, [it.tint, it.tint, '#F5C76A', '#F4F5F8']); w.burst(at, 18, '#ffd27a', 3)
    if (it.kind !== 'elf') { this.stats.parcels++; w.toss(it.raw, at); this.mix.play(it.kind === 'duck' ? 'squeak' : it.kind === 'clock' ? 'chime' : it.kind === 'horn' ? 'honk' : 'whump', { gain: 0.6, rate: it.kind === 'duck' ? 1.4 : 1 }); return }
    const e = this.captive(); if (!e) return; const n = this.step[0]++; w.line.rider = this.captive(); this.free(e, n, at)
  }
  /** Out of the paper, into the air, and back to work. */
  private free(e: Elf, n: number, at: THREE.Vector3) {
    const w = this.w, g = e.group, to = n === 0 ? w.box.position.clone() : n === 1 ? new THREE.Vector3(1.6, 0, -3) : new THREE.Vector3(2.0, 0, -5.6); g.visible = true; g.position.copy(at); g.rotation.set(0, 0.2, 0); e.run = 0; e.flail = 1; e.mood = 'panic'; this.mix.play('boing', { rate: 1.2 + n * 0.2, gain: 0.7 })
    const run = this.run, id = (['c_edredon', 'c_ressort', 'c_etiquette'] as const)[n]; gsap.timeline().to(g.position, { x: to.x, z: to.z, duration: 1.15, ease: 'none' }, 0).to(g.position, { y: at.y + 1.6, duration: 0.45, ease: 'power2.out' }, 0).to(g.position, { y: 0, duration: 0.7, ease: 'bounce.out' }, 0.45).to(g.rotation, { x: this.reduced ? 0 : Math.PI * 2, duration: 0.85 }, 0)
      .call(() => { g.rotation.x = 0; e.flail = 0; if (n === 0) { e.mood = 'sleep'; e.sit = 1; g.position.y = 0; g.rotation.y = -0.3; g.scale.setScalar(0.95) } else if (n === 1) { w.lap.ressort = 1; e.flail = 0.5 } else { e.mood = 'flat'; e.flail = 0.25 } }, undefined, 1.2)
    this.quip(id); this.ui.hint(n < 2 ? n ? 'Encore un lutin à déballer.' : 'Encore deux lutins à déballer.' : 'Chaîne quatre : plus personne à emballer. Enfin, presque.', 5)
    if (n < 2) return; this.done[0] = true; this.ui.mark(0, JOBS[0].name)
    // Let the last one finish the sentence, and never interrupt a repair in progress.
    const settle = () => { if (run !== this.run && this.state !== 'explore' && this.state !== 'focus' || this.finished) return; if (this.busy) return void setTimeout(settle, 700); if (this.done.every(Boolean)) void this.guard(() => this.ready()); else if (this.state === 'focus' && this.focused === 0) void this.guard(() => this.explore(false)) }; setTimeout(settle, 4300)
  }
  private stamp() {
    this.busy = true; void this.guard(async () => {
      const w = this.w, k = this.step[1]++, d = w.desk; await this.tween(d, { hit: 1, duration: 0.16, ease: 'power3.in' }); this.mix.play('stamp'); this.rig.shake = 0.35; d.mark(k); w.burst(d.group.localToWorld(new THREE.Vector3(0, 1.5, 0.1)), 12, k === 2 ? '#8dffb0' : '#ff6a6a', 1.6); gsap.fromTo(w.preavis.group.position, { y: 0.72 }, { y: 0.45, duration: 0.5, ease: 'bounce.out' }); gsap.to(d, { hit: 0, duration: 0.7, delay: 0.15, ease: 'back.out(1.4)' })
      this.busy = k === 2; await this.wait(0.35); await this.say((['d_one', 'd_two', 'd_three'] as const)[Math.min(2, k)]); this.busy = false
      if (k >= 2) { await this.say('d_boss'); w.preavis.mood = 'tired'; this.ui.clearSub(); await this.repaired(1); if (!this.finished) await this.explore(false) } else this.ui.clearSub() })
  }
  private valve() {
    this.busy = true; void this.guard(async () => {
      const w = this.w.stomach, k = this.step[2]++; this.mix.play('valve', { rate: 1 - k * 0.1 }); w.turn += 2.4; w.pressure = [0.84, 0.95, 1.06][Math.min(2, k)]; this.w.burst(w.at(), 14, '#ffe2b8', 2); await this.wait(0.7)
      if (k === 0) { this.busy = false; this.ui.hint('La pression monte. C’est sûrement normal. Encore.', 5); return }
      if (k === 1) { this.busy = false; await this.say('k_wrong'); this.ui.clearSub(); return }
      // The great belch: the only pressure relief this building has.
      w.swell = 1.6; gsap.to(W.pit, { value: 1, duration: 0.8 }); await this.wait(0.9); this.mix.play('burp', { gain: 1 }); this.mix.play('whump'); this.rig.shake = this.reduced ? 0.1 : 1; w.swell = -0.35; w.pressure = 0.18; this.w.hiccup(); for (let i = 0; i < 5; i++) this.w.scraps.burst(new THREE.Vector3((Math.random() - 0.5) * 9, 1 + Math.random() * 3, -4 - Math.random() * 4), 14, ['#C62939', '#164B38', '#F5C76A', '#F4F5F8'], 1.2); gsap.to(this.w.lift, { v: 1, duration: 0.3, yoyo: true, repeat: 1, ease: 'power2.out' }); await this.wait(1.9)
      w.swell = 0; w.pressure = 0.5; gsap.to(W.pit, { value: 0.45, duration: 2 }); await this.say('k_stomach'); this.ui.clearSub(); this.busy = false; await this.repaired(2); if (!this.finished) await this.explore(false) })
  }
  private quality() {
    this.busy = true; void this.guard(async () => { const b = this.w.bear, k = this.step[3]++; this.mix.play('bearsqueak', { rate: 1 - k * 0.25 }); gsap.fromTo(b.group.scale, { y: 0.8, x: 1.12 }, { y: 1, x: 1, duration: 0.9, ease: 'elastic.out(1.2, 0.3)' }); await this.wait(0.5)
      if (k === 0) { await this.say('o_friend'); this.ui.clearSub(); this.busy = false; this.ui.hint('Il veut un câlin. Encore ?', 6); return }
      b.lean = 1; gsap.to(W.power, { value: 0.45, duration: 0.8 }); this.mix.play('growl', { gain: 0.35, rate: 1.5 }); await this.say('o_interns'); await this.wait(0.3); b.lean = 0; b.mood = 'warm'; gsap.to(W.power, { value: 1, duration: 0.8 }); this.ui.clearSub(); this.busy = false; await this.repaired(3); if (!this.finished) await this.explore(false) })
  }

  // ---- The lever --------------------------------------------------------------------------
  private async ready() {
    this.finished = true; this.state = 'film'; this.focused = -1; this.ui.set('explore'); await this.wait(0.8); this.mix.play('lever', { gain: 0.6 }); const L = this.w.wrapper.leverAt; await this.go(shot([L.x + 0.7, 3.0, L.z + 5.6], [L.x - 0.8, 2.6, L.z - 1], 42), 1.6); const k = { v: 0 }; gsap.to(k, { v: 1, duration: 1.4, ease: 'power2.inOut', onUpdate: () => this.w.wrapper.arm(k.v) }); await this.say('x_button'); this.ui.clearSub(); this.state = 'invite'; this.ui.set('invite')
  }
  enter() { if (this.state === 'invite') void this.guard(() => this.finale()) }
  private async finale() {
    const { w, mix, rig } = this; this.state = 'dive'; this.ui.set('cinema'); mix.play('lever'); await this.tween(w.wrapper.lever.getObjectByName('stick')!.rotation, { x: 0.75, duration: 0.6, ease: 'power3.in' }); rig.shake = 0.7
    mix.play('powerdown'); w.line.speed = 0; mix.machines(0, 1.5); gsap.to(W.power, { value: 0.16, duration: 2.2, ease: 'power2.in' }); gsap.to(W.pit, { value: 0.05, duration: 1.5 }); w.lap.pignon = 0; w.lap.ressort = 0; w.pignon.run = 0; w.pignon.flail = 0; w.ressort.run = 0; w.ressort.flail = 0; w.pignon.group.position.set(1.2, 0, -4.2); w.pignon.group.rotation.y = 0.5; w.ressort.group.position.set(-1.6, 0, -4.4); w.ressort.group.rotation.y = 0.2; w.ressort.mood = 'flat'
    await this.go(shot([0.6, 2.9, 5.0], [0.5, 2.8, -8], 46), 0.9); await this.wait(2.6); await this.say('x_silence'); this.ui.clearSub()
    // It has noticed.
    const S = w.santa.group.position; mix.play('growl', { rate: 0.8 }); rig.shake = 0.6; gsap.to(W.pit, { value: 1.1, duration: 3 }); w.santa.group.rotation.y = 0.35; await this.go(shot([S.x + 1.5, 2.7, S.z + 4.3], [S.x + (tall() ? 0 : 0.3), 2.85, S.z], 32), 1.2); await this.wait(0.9); await this.say('x_kids')
    const H = station(0.83, 8.7).position; await this.go(shot([H.x - 2.6, 4.6, H.z + 5.2], [H.x, 0.3, H.z], 44), 0.9); if (!this.reduced) gsap.to(rig.goal.pos, { x: H.x - 1.0, y: 3.9, z: H.z + 2.8, duration: 5, ease: 'sine.inOut' }); mix.play('maw', { gain: 0.7 }); await this.wait(0.8); await this.say('x_him'); this.ui.clearSub()
    // Summoned.
    const V = w.vinaigrette.group.position; await this.go(shot([V.x + 1.0, V.y + 1.0, V.z + 3.3], [V.x + 0.05, V.y + 1.15, V.z], 36), 1.5); gsap.to(W.power, { value: 0.5, duration: 2 }); if (!this.reduced) await this.wait(0.6); await this.say('x_court')
    w.wrapper.reach = 0; await this.go(shot([0, 3.1, 1.2], [0, 3.5, -8.5], 44), 1.6); mix.play('whump'); mix.machines(0.8, 0.6); w.line.speed = 0.6; gsap.to(w.wrapper, { reach: 1, duration: 1.0, ease: 'back.out(1.6)' }); await this.wait(0.9); if (!this.reduced) { rig.speed = 3; gsap.to(rig.goal.pos, { y: 3.3, z: -4.9, duration: 1.7, ease: 'power2.in' }) } await this.wait(this.reduced ? 0.2 : 1.2)
    mix.play('wrap'); await this.tween(this.wrap, { k: 1, duration: this.reduced ? 0.3 : 1.7, ease: 'none' }); mix.play('stamp'); rig.shake = 0.4; this.wrap.label = true; await this.say('x_label'); await this.wait(0.9); await this.tween(this.fade, { v: 0, duration: 0.8 })
    const L = ['Quatre pannes sur quatre. Réparées, ou au moins déplacées.', this.stats.parcels ? `Paquets éventrés : ${this.stats.parcels}. Le service après-vente pleure.` : 'Aucun paquet éventré par curiosité. Suspect.']; if (this.stats.hiccup) L.push('Hoquet provoqué dans un arbre. Première mondiale.'); else L.push('Quelque chose pend au plafond. Tu n’as pas levé les yeux.'); if (this.stats.pokes > 2) L.push('Patron dérangé plus que de raison.')
    this.state = 'end'; mix.machines(0.25, 2); this.ui.report({ title: 'Fin du deuxième acte', text: 'Tu as été emballé, étiqueté et expédié au tribunal de Noël. Le juge cherche encore ses lunettes. Profites-en pour préparer un alibi.', lines: L, next: 'Comparaître' }); this.ui.set('end'); this.fade.v = 1; record({ act2: { ...this.stats } }); dispatchEvent(new CustomEvent('noel:interlude', { detail: 3 }))
  }
  again() { this.start() }

  /** The ceiling has a thing hanging from it. Three tugs. */
  private uvula() {
    this.tugs++; const p = this.w.room.uvula.pivot; this.mix.play('boing', { rate: 0.55 + this.tugs * 0.08, gain: 0.7 }); gsap.fromTo(p.rotation, { z: 0.22 * Math.min(3, this.tugs) }, { z: 0, duration: 2.2, ease: 'elastic.out(1.2, 0.2)' }); gsap.fromTo(p.scale, { y: 1.18 }, { y: 1, duration: 1.4, ease: 'elastic.out(1.2, 0.3)' }); if (this.tugs % 3) return
    this.stats.hiccup++; const hic = () => { this.mix.play('hiccup'); this.rig.shake = this.reduced ? 0.1 : 0.9; this.w.hiccup(); this.w.stomach.swell = 1; gsap.to(this.w.lift, { v: this.reduced ? 0.3 : 1.5, duration: 0.32, yoyo: true, repeat: 1, ease: 'power2.out', onComplete: () => { this.w.stomach.swell = 0; this.w.lift.v = 0; for (const e of this.w.cast) if (e !== this.w.bear) e.group.position.y = e === this.w.vinaigrette ? 5.7 : e === this.w.preavis ? 0.45 : 0 } }); this.w.scraps.burst(new THREE.Vector3(Math.random() * 6 - 3, 1, -5), 16, ['#C62939', '#F5C76A', '#F4F5F8']) }
    gsap.timeline().call(hic, undefined, 0.8).call(hic, undefined, 2.4).call(hic, undefined, 3.5).call(() => { if (this.state === 'explore') this.quip('l_hic') }, undefined, 4.6)
  }

  // ---- Input ------------------------------------------------------------------------------
  hover(id: string | null) { if (id === this.hot) return; this.hot = id; document.getElementById('scene')!.style.cursor = id && (this.state === 'explore' || this.state === 'invite' && id === 'lever' || this.state === 'focus' && this.mine(id)) ? 'pointer' : '' }
  private mine(id: string) { return this.focused >= 0 && (this.focused === 0 ? id.startsWith('item') : id === JOBS[this.focused].id) }
  click(id: string | null) {
    if (!id) return; if (this.state === 'invite') { if (id === 'lever') this.enter(); return }
    if (id.startsWith('item') && (this.state === 'explore' || this.state === 'focus' && this.focused === 0)) { this.open(this.w.line.items[+id.slice(4)]); return }
    if (this.state === 'focus') { if (this.mine(id)) this.act(this.focused); return } if (this.state !== 'explore') return
    const j = JOBS.findIndex(x => x.id === id), w = this.w, poke = (p: Performer, r: number, ...l: LineId[]) => { this.mix.play('boing', { rate: r, gain: 0.5 }); gsap.fromTo(p.group.scale, { y: 0.88 }, { y: 1, duration: 0.9, ease: 'elastic.out(1.2, 0.3)' }); this.stats.pokes++; this.quip(...l) }
    if (j >= 0) void this.guard(() => this.focus(j)); else if (id === 'wrapper') { w.wrapper.chew = 1.6; this.mix.play('chomp'); if (!this.done[0]) void this.guard(() => this.focus(0)) } else if (id === 'uvula') this.uvula(); else if (id === 'santa') poke(w.santa, 1, 'w_poke'); else if (id === 'notes') { this.mix.play('jingle'); this.stats.pokes++; this.quip('v_notes') } else if (id === 'pignon') poke(w.pignon, 1.5, 'p_poke'); else if (id === 'ressort') poke(w.ressort, 1.8, 'r_run'); else if (id === 'edredon') poke(w.edredon, 0.7, 'b_sleep'); else if (id === 'etiquette') poke(w.etiquette, 1.3, 'e_labels'); else if (id === 'lever') this.ui.hint('Sous verre. Verrouillé. Décoratif, paraît-il.', 4)
  }
  tick(dt: number, cam: THREE.Camera, mouse: THREE.Vector2) { this.w.aside = this.state === 'focus' || this.state === 'film'; this.lips(dt); this.post.final.uniforms.fade.value = this.fade.v; this.w.update(dt, cam, mouse); this.wrap.update(cam as THREE.PerspectiveCamera) }
}

import gsap from 'gsap'
import { record } from './dossier'
import * as THREE from 'three'
import type { LineId, Mixer } from '../audio/mixer'
import type { UI } from '../ui/ui'
import type { Stage } from '../world/stage'
import { U } from '../core/shared'
import { groundY } from '../world/terrain'
import { GLOBE_R } from '../tree/baubles'
import { type CameraRig, shot } from './camera'
import { Act, type Who } from './act'
import type { Performer } from '../characters/kit'

/** Act I: what the camera sees, who speaks, what the visitor may touch, and when. */
export class Director extends Act {
  private focused = -1; private stats = { shakes: 0, star: 0, moon: 0, pokes: 0, hidden: 0 }; private moonHits = 0; private busyStar = false; private lastShake = -99; private eyeLook = new THREE.Vector2()
  constructor(private s: Stage, rig: CameraRig, mix: Mixer, ui: UI) { super(rig, mix, ui) }
  get scene() { return this.s.scene }
  start(sound: boolean) { void this.guard(() => this.film(sound)) }
  enter() { void this.guard(() => this.explore(true)) }
  skip() { void this.guard(() => this.toInvite(true)) }
  token(i: number) { const w = this.s.worlds[i]; if (w.found) void this.guard(() => this.focus(i)); else { this.leaveFocus(); this.rig.aim(Math.atan2(w.center.x, w.center.z), w.center.y); this.ui.hint('Quelque chose bouge par là…', 4) } }
  setReduced(v: boolean) { super.setReduced(v); U.wind.value = v ? 0.12 : 0.35 }
  protected actor(w: Who): Performer | null { return w === 'santa' ? this.s.santa : w === 'pignon' ? this.s.pignon : w === 'vinaigrette' ? this.s.vinaigrette : null }
  pick(ray: THREE.Ray) { return this.s.pick(ray) }
  resize(px: number) { (this.s.snow.material as THREE.ShaderMaterial).uniforms.uPx.value = px; this.s.bursts.px.value = px }

  // ---- Act I, as a film -------------------------------------------------------------------
  private async film(sound: boolean) {
    this.mix.unlock(!sound); this.state = 'film'; this.ui.set('film'); this.mix.preload(['voice/s_ho', 'voice/s_visitor', 'growl', 'maw', 'steps', 'voice/p_line4'], true); this.mix.script('s_plumber', 's_dive')
    const { s, rig } = this; s.reset(); this.mix.swell(0, 0.5)
    if (this.reduced) { gsap.to(U.glow, { value: 1, duration: 2 }); await this.cut(() => { rig.mode = 'flight'; rig.u = 1 }); await this.wait(2.5) }
    else {
      rig.mode = 'flight'; this.tl = gsap.timeline(); this.tl.to(rig, { u: 0.68, duration: 14.5, ease: 'sine.inOut' }, 0).to(U.glow, { value: 0.62, duration: 11 }, 1).to(rig, { u: 1, duration: 7, ease: 'power2.inOut' }, 13.6)
        .to(U.glow, { value: 1.25, duration: 2.6, ease: 'power2.in' }, 14.6).to(U.glow, { value: 1, duration: 2 }, 18.5).call(() => { this.mix.swell(0.9, 1.6); this.mix.play('sparkle', { gain: 0.7 }) }, undefined, 14.8)
      const id = this.run; await new Promise<void>(r => { this.tl!.eventCallback('onComplete', () => r()) }); this.check(id); await this.wait(0.8)
    }
    this.mix.swell(0.12, 3)
    const S = s.santa.group.position, close = shot([S.x + 2.0, S.y + 3.15, S.z + 6.2], [S.x + 0.55, S.y + 2.75, S.z], 34)
    s.santa.target = s.eyeTarget
    if (this.reduced) await this.cut(() => rig.to(close)); else { rig.to(close, 1.25); await this.wait(2.4) }
    s.santa.mood = 'tired'; await this.say('s_ho'); await this.say('s_visitor'); s.santa.gesture = 0.5; await this.say('s_plumber'); s.santa.gesture = 0
    rig.to(shot([S.x + 1.35, S.y + 3.05, S.z + 4.7], [S.x + 0.35, S.y + 2.85, S.z], 32), 0.8); await this.say('s_problem'); await this.say('s_tiny')
    // Pignon arrives with the facts.
    this.mix.play('steps', { pan: 0.7 }); const p = s.pignon; p.group.visible = true; p.mood = 'panic'; p.run = 1; p.flail = 1; p.target = s.eyeTarget; p.group.rotation.y = -Math.PI / 2
    rig.to(shot([S.x + 2.0, S.y + 2.35, S.z + 7.0], [S.x + 1.2, S.y + 2.0, S.z + 0.3], 38), 1.8); s.santa.target = p.head.getWorldPosition(new THREE.Vector3())
    const px = { x: 5.5 }; await this.tween(px, { x: S.x + 2.45, duration: 1.7, ease: 'power1.out', onUpdate: () => { p.group.position.set(px.x, groundY(px.x, S.z + 1), S.z + 1.0); s.santa.target!.copy(p.group.position).setY(1.6) } })
    p.run = 0; gsap.to(p.group.rotation, { y: -0.5, duration: 0.4 }); await this.say('p_line4'); p.flail = 0.35
    s.santa.target = s.eyeTarget; await this.say('s_disaster'); s.santa.gesture = 1; await this.say('s_enter'); s.santa.gesture = 0
    // "Do not look the tree in the eyes." So of course we do.
    gsap.to(U.glow, { value: 0.42, duration: 2.6 }); await this.say('s_eyes'); await this.toInvite(false)
  }
  private async toInvite(skipped: boolean) {
    const { s, rig } = this; this.state = 'film'; if (skipped) { this.tl?.kill(); gsap.killTweensOf([rig, U.glow]); s.reset(); s.settle() } this.ui.clearSub(); this.mix.swell(0, 1)
    const wide = shot([1.2, 5.0, 27], [0, 11.3, 0], 56); if (skipped || this.reduced) await this.cut(() => rig.to(wide)); else rig.to(wide, 1.5)
    s.pignon.flail = 0; s.pignon.mood = 'panic'; if (!skipped) await this.wait(1.1)
    this.mix.play('growl'); rig.shake = 0.7; U.shake.value = 0.35; gsap.to(U.eyes, { value: 1, duration: 1.5, ease: 'back.out(1.6)' }); gsap.to(U.maw, { value: 0.3, duration: 2.2, ease: 'power2.inOut' }); gsap.to(U.glow, { value: 0.95, duration: 2.5, delay: 0.6 }); s.dropSnow(26)
    await this.wait(1.5); this.state = 'invite'; this.ui.set('invite')
  }

  // ---- Free exploration -------------------------------------------------------------------
  private async explore(first: boolean) {
    this.state = 'explore'; this.ui.set('explore'); this.rig.mode = 'orbit'; this.rig.speed = 2.2; this.s.vinaigrette.group.visible = true; this.mix.swell(0.15, 3)
    if (!first) return
    this.rig.aim(-0.28, 7.6); this.mix.play('whoosh', { gain: 0.5 }); this.mix.preload(this.s.worlds.map(w => `voice/${w.d.line}`), true)
    this.ui.hint(matchMedia('(pointer: coarse)').matches ? 'Glisse pour tourner autour du sapin et monter. Touche ce qui brille.' : 'Glisse pour tourner, molette pour monter. Clique sur ce qui brille.', 9); this.quip('s_explore')
  }
  private async focus(i: number) {
    const w = this.s.worlds[i], first = !w.found; this.state = 'focus'; this.focused = i; w.found = true; this.ui.setCaption(w.d.title); this.ui.set('focus'); this.ui.mark(i, w.d.title)
    const side = new THREE.Vector3(w.out.z, 0, -w.out.x), portrait = innerWidth < innerHeight, tgt = shot(w.center.clone().addScaledVector(w.out, 4.2).addScaledVector(side, portrait ? 0 : -0.25).add(new THREE.Vector3(0, 0.42, 0)).toArray(), w.center.clone().addScaledVector(side, portrait ? 0 : -0.45).add(new THREE.Vector3(0, -0.12, 0)).toArray(), 36)
    this.mix.play('chime', { rate: 0.8 + i * 0.09 }); if (this.reduced) await this.cut(() => this.rig.to(tgt)); else this.rig.to(tgt, 2.6)
    gsap.to(w.hover, { value: 1, duration: 0.8 }); await this.wait(0.8); this.mix.play(w.d.sfx as never, { gain: 0.8 }); await this.wait(0.5); await this.say(w.d.line as LineId); this.ui.clearSub()
    if (first && this.s.worlds.every(x => x.found) && !this.finished) { this.finished = true; await this.wait(0.6); this.leaveFocus(); this.rig.aim(0, 4.2); this.mix.play('maw'); this.rig.shake = 0.5; gsap.to(U.maw, { value: 0.85, duration: 2.6, ease: 'power2.inOut' }); await this.say('s_all'); this.ui.clearSub(); this.ui.hint('Clique sur la gueule de lumière pour entrer.', 12) }
  }
  private leaveFocus() { if (this.focused < 0) return; const w = this.s.worlds[this.focused]; gsap.to(w.hover, { value: 0, duration: 0.6 }); this.rig.aim(Math.atan2(w.center.x, w.center.z) * 0.9, w.center.y); this.focused = -1; this.state = 'explore'; this.ui.set('explore'); this.rig.mode = 'orbit'; this.rig.speed = 2.4 }
  back() { if (this.state !== 'focus') return; void this.guard(async () => { this.leaveFocus() }) }

  private star() {
    if (this.busyStar) return; this.busyStar = true; this.stats.star++; const { s } = this; gsap.killTweensOf([U.glow, U.sync]); this.mix.play('sparkle'); this.mix.swell(1, 0.8); s.burst(s.starWorld(), 60, '#ffd27a', 4)
    gsap.timeline().to(U.sync, { value: 1, duration: 0.8 }).to(U.glow, { value: 1.9, duration: 3.2, ease: 'power1.in' }, 0)
      .call(() => { this.mix.play('fuse'); this.mix.swell(0, 0.05); this.mix.musicLevel(0.02, 0.05); this.rig.shake = 0.8; s.burst(s.starWorld(), 50, '#bfe6ff', 7) }, undefined, 3.7).set(U.glow, { value: 0 }, 3.7).set(U.sync, { value: 0 }, 3.75)
      .call(() => this.quip('p_fuse', 's_star'), undefined, 4.7).to(U.glow, { value: 0.5, duration: 0.05 }, 8.4).to(U.glow, { value: 0.05, duration: 0.1 }, 8.5).to(U.glow, { value: 0.8, duration: 0.05 }, 8.8).to(U.glow, { value: 0.2, duration: 0.1 }, 8.9).to(U.glow, { value: 1, duration: 0.9 }, 9.2).call(() => { this.busyStar = false; this.mix.musicLevel(0.5, 2); this.mix.swell(0.15, 3) }, undefined, 9.4)
  }
  /** The easter egg: the thread is visible, if you look. Three tugs. */
  private moon() {
    const m = this.s.moon; if (this.moonHits >= 3) return; this.moonHits++; this.mix.play('chime', { rate: 0.42 + this.moonHits * 0.06, gain: 0.8 })
    gsap.fromTo(m.pivot.rotation, { z: 0.16 * this.moonHits }, { z: 0, duration: 2.4, ease: 'elastic.out(1.2, 0.22)' }); if (this.moonHits < 3) return
    this.stats.moon = 1; this.mix.play('snap'); const run = this.run
    gsap.timeline().to(m.pivot.position, { y: -78, duration: 2.1, ease: 'power2.in' }, 0.35).to(m.pivot.rotation, { z: 2, duration: 2.1 }, 0.35).to(m.thread.position, { y: 90, duration: 1.2, ease: 'back.in(2)' }, 0.3)
      .call(() => { this.mix.play('crash'); this.rig.shake = 1; this.s.dropSnow(60); m.pivot.visible = false }, undefined, 2.4).to(U.moon, { value: 0.12, duration: 0.3 }, 2.2).call(() => { if (run === this.run) this.quip('p_moon', 's_moon') }, undefined, 3.4)
      .call(() => { m.card.visible = true; m.card.position.y = 60; this.mix.play('squeak') }, undefined, 11.5).to(m.card.position, { y: 0, duration: 2.4, ease: 'steps(7)' }, 11.5).to(U.moon, { value: 0.62, duration: 1.6 }, 12.6).fromTo(m.card.rotation, { z: 0.35 }, { z: -0.06, duration: 3, ease: 'elastic.out(1, 0.25)' }, 13.8)
  }
  private async dive() {
    this.state = 'dive'; this.ui.set('film'); const { rig } = this; this.mix.play('maw'); this.mix.swell(1, 2); gsap.to(U.maw, { value: 1, duration: 1.6 }); rig.to(shot([0, 2.9, 19], [0, 2.9, 0], 48), 1.6); await this.say('s_dive'); this.ui.clearSub(); this.mix.play('whoosh')
    const f = this.s.post.final.uniforms; if (this.reduced) await this.tween(this.fade, { v: 0, duration: 0.8 }); else { rig.speed = 5; gsap.to(f.aberration, { value: 0.16, duration: 2.4, ease: 'power2.in' }); gsap.to(f.flash, { value: 2.2, duration: 1.0, delay: 1.7, ease: 'power2.in' }); gsap.to(rig.goal, { fov: 82, duration: 2.6, ease: 'power2.in' }); await this.tween(rig.goal.pos, { z: -3.2, duration: 2.7, ease: 'power3.in' }) }
    const n = this.s.worlds.filter(w => w.found).length, st = this.stats, L = [n === 5 ? 'Cinq boules ouvertes sur cinq. Indiscrétion complète.' : `${n} boule${n > 1 ? 's' : ''} ouverte${n > 1 ? 's' : ''} sur cinq. Les autres t’ont vu passer.`]
    if (st.star) L.push(`Fusibles grillés : ${st.star}.`); if (st.moon) L.push('Lune de location : cassée. La caution ne sera pas rendue.'); if (st.shakes) L.push(`Sapin secoué ${st.shakes} fois. Il s’en souviendra.`); if (st.hidden) L.push('Lutine dérangée en plein télétravail.')
    if (!st.moon) L.push('Un détail cloche dans le ciel. Tu ne l’as pas tiré assez fort.'); this.state = 'end'; this.ui.report({ title: 'Fin du premier acte', text: 'Derrière la lumière, il y a l’atelier. Derrière l’atelier, il y a un formulaire. Il fait chaud, ça gargouille, et le sol est un peu mou.', lines: L, next: 'Descendre à l’atelier' }); this.ui.set('end'); this.mix.swell(0.4, 2); record({ act1: { ...st, worlds: n } }); dispatchEvent(new CustomEvent('noel:interlude', { detail: 2 }))
  }
  again() { const f = this.s.post.final.uniforms; f.flash.value = 0; f.aberration.value = 0; this.fade.v = 1; this.finished = false; this.stats = { shakes: 0, star: 0, moon: this.stats.moon, pokes: 0, hidden: 0 }; this.s.worlds.forEach(w => { w.found = false; w.hover.value = 0 }); this.focused = -1; this.ui.unmark(); this.start(!this.mix.muted) }

  // ---- Input ------------------------------------------------------------------------------
  hover(id: string | null) { if (id === this.hot) return; const s = this.s, prev = this.hot; this.hot = id; document.getElementById('scene')!.style.cursor = id && this.state === 'explore' ? 'pointer' : ''
    const n = (x: string | null, k: string) => x?.startsWith(k) ? +x.slice(k.length) : -1, wp = n(prev, 'world'), w = n(id, 'world'); if (wp >= 0 && wp !== this.focused) gsap.to(s.worlds[wp].hover, { value: 0, duration: 0.5 }); if (w >= 0 && this.state === 'explore') { gsap.to(s.worlds[w].hover, { value: 0.8, duration: 0.25 }); s.worlds[w].vel += 0.5 }
    const b = n(id, 'ball'); s.baubles.setHot(b); if (b >= 0) { s.baubles.pts[b].push = Math.max(s.baubles.pts[b].push, 0.12) } gsap.to(s.star.hot, { value: id === 'star' ? 1 : 0, duration: 0.3 }) }
  click(id: string | null) {
    if (this.state !== 'explore' || !id) return; const s = this.s, k = id.replace(/\d+$/, ''), i = +(id.match(/\d+$/)?.[0] ?? -1)
    if (k === 'world') void this.guard(() => this.focus(i))
    else if (k === 'ball') { const b = s.baubles.pts[i]; b.push = 0.6; this.mix.play('chime', { rate: 1.5 - b.r * 1.6 + (i % 5) * 0.06, gain: 0.7 }); s.burst(b.p, 22, '#' + b.c.clone().lerp(new THREE.Color('#fff'), 0.4).getHexString(), 2.4) }
    else if (k === 'star') this.star(); else if (k === 'moon') this.moon(); else if (k === 'maw') void this.guard(() => this.dive())
    else if (k === 'elf') { this.stats.hidden++; this.mix.play('jingle'); s.peek(true); this.quip(this.stats.hidden > 1 ? 'v_hidden2' : 'v_hidden') }
    else if (k === 'eye') { this.mix.play('growl', { rate: 1.3, gain: 0.7 }); this.rig.shake = 0.5; U.shake.value = 0.5; gsap.timeline().to(U.eyes, { value: 0.02, duration: 0.09 }).to(U.eyes, { value: 1.12, duration: 0.5, ease: 'back.out(2)' }).to(U.eyes, { value: 1, duration: 1 }); gsap.fromTo(s.face.slit, { value: 0.42 }, { value: 0.07, duration: 0.3 }); gsap.to(s.face.slit, { value: 0.2, duration: 2, delay: 1.6 }) }
    else if (k === 'santa') { this.stats.pokes++; this.mix.play('boing', { gain: 0.6 }); gsap.fromTo(s.santa.group.scale, { y: 0.94, x: 1.04 }, { y: 1, x: 1, duration: 1, ease: 'elastic.out(1.2, 0.3)' }); this.quip('s_poke') }
    else if (k === 'pignon') { this.mix.play('boing', { rate: 1.5, gain: 0.6 }); gsap.fromTo(s.pignon.group.position, { y: s.pignon.group.position.y + 0.5 }, { y: groundY(s.pignon.group.position.x, s.pignon.group.position.z), duration: 0.6, ease: 'bounce.out' }); this.quip('p_poke') }
  }
  /** Fast back-and-forth of the cursor shakes the tree. */
  shaken() { if (this.state !== 'explore' || this.t - this.lastShake < 2.2) return; this.lastShake = this.t; this.stats.shakes++; U.shake.value = this.reduced ? 0.3 : 1; this.rig.shake = 0.35; this.mix.play('whump'); this.mix.play('jingle', { gain: 0.7 }); this.s.dropSnow(90); if (this.stats.shakes === 1 || this.stats.shakes % 4 === 0) this.quip('s_shake') }

  tick(dt: number, cam: THREE.Camera, look: THREE.Vector2) {
    this.lips(dt); const f = this.state === 'focus' ? this.s.worlds.findIndex(w => w.hover.value > 0.02 && w.found && cam.position.distanceTo(w.center) < 9) : -1
    this.eyeLook.lerp(look, 1 - Math.exp(-5 * dt)); this.s.face.look.set(this.eyeLook.x * 0.9, this.eyeLook.y * 0.7 - 0.25); const u = this.s.post.final.uniforms; u.fade.value = this.fade.v
    const w = this.focused >= 0 ? this.s.worlds[this.focused] : null, L = this.s.worldLight; if (w) { L.color.set(w.d.light); L.position.copy(w.center).addScaledVector(w.out, GLOBE_R * 0.75).add(new THREE.Vector3(0.5, 0.75, 0)); L.intensity += (5.5 - L.intensity) * Math.min(1, dt * 3) } else L.intensity *= Math.exp(-dt * 4)
    this.s.update(dt, cam, look, f)
  }
}

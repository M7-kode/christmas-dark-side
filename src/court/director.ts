import gsap from 'gsap'
import * as THREE from 'three'
import type { LineId, Mixer } from '../audio/mixer'
import type { UI } from '../ui/ui'
import type { Post } from '../core/post'
import type { Performer } from '../characters/kit'
import { Act, type Who } from '../story/act'
import { type CameraRig, shot, type Shot } from '../story/camera'
import { cleanName, exhibits, type Exhibit, mangle, readDossier, record } from '../story/dossier'
import { GiftWrap } from '../workshop/giftwrap'
import { CASES } from './files'
import { BENCH } from './furniture'
import { certificate, download } from './certificate'
import { C } from './hall'
import { type Court, REST } from './court'

const tall = () => innerWidth < innerHeight * 0.8, NEED = 3
/** In order of need: rulings first, then the whole trial, so that no line is ever late. */
const COMMON = ['stamp', 'drawer', 'voice/t_soft', 'voice/t_hard', ...CASES.map(k => `voice/${k.ask}`), ...CASES.map(k => `voice/${k.verdict}`), 'voice/t_ready', ...['name', 'named', 'noname', 'plead', 'jury', 'verdict', 'useful', 'sentence', 'alarm', 'run'].map(k => `voice/t_${k}`), 'voice/tp_guilty', 'voice/tp_not', 'voice/tp_elf', 'gasp', 'growl', 'powerdown', 'steps', 'whoosh', 'maw', ...['santa', 'vin', 'law', 'clerk', 'bear', 'sleep', 'pignon', 'scale'].map(k => `voice/tk_${k}`)]
const SEALS = [{ name: 'Premier dossier', color: '#8debff' }, { name: 'Deuxième dossier', color: '#8debff' }, { name: 'Troisième dossier', color: '#8debff' }, { name: 'Ton dossier', color: '#ff5a5a' }]

/** Act III: the visitor judges, then is judged. The evidence is real. */
export class CourtDirector extends Act {
  private wrap = new GiftWrap(); private held = -1; private step: 'reading' | 'choosing' | 'busy' = 'busy'; private judged = 0; private kind = 0; private harsh = 0; private remarks = new Set<string>(); private tugs = 0; private secret = false; private pokes = 0; private answer: ((i: number) => void) | null = null; private list: Exhibit[] = []; private name = ''
  constructor(private c: Court, private post: Post, rig: CameraRig, mix: Mixer, ui: UI) { super(rig, mix, ui); c.scene.add(this.wrap.group) }
  get scene() { return this.c.scene }
  protected actor(who: Who): Performer | null { const c = this.c; return ({ santa: c.santa, pignon: c.pignon, vinaigrette: c.vinaigrette, preavis: c.preavis, etiquette: c.etiquette, edredon: c.edredon, ours: c.bear } as Partial<Record<Who, Performer>>)[who] ?? null }
  pick(ray: THREE.Ray) { return this.c.pick(ray) }

  start(sound = !this.mix.muted) { this.ui.setTokens('seal', SEALS); this.mix.unlock(!sound); this.mix.setPlace('court'); this.mix.machines(1, 0.1); this.fresh(); void this.guard(() => this.film()) }
  private fresh() {
    gsap.killTweensOf([C.lamp, C.alarm, this.rig, this.c.reader, this.c.santa]); this.c.attach(); this.c.reset(); this.wrap.k = 0; this.wrap.label = false; this.c.lift = 1; this.ui.side(false); this.held = -1; this.step = 'busy'; this.judged = this.kind = this.harsh = this.tugs = this.pokes = 0; this.secret = false; this.finished = false; this.remarks.clear(); this.answer = null; this.list = []; this.ui.choices(null); this.ui.closeAsk()
    const f = this.post.final.uniforms; gsap.killTweensOf([f.flash, f.aberration]); f.flash.value = f.aberration.value = 0; this.fade.v = 1; this.ui.unmark() }
  leave() { super.leave(); this.ui.choices(null); this.ui.closeAsk(); this.c.detach() }
  again() { this.start() }
  enter() {}

  // ---- Shots ------------------------------------------------------------------------------
  private async go(s: Shot, speed = 1.4) { if (this.reduced) await this.cut(() => this.rig.to(s)); else this.rig.to(s, speed) }
  private face(o: THREE.Object3D, y: number, dist: number, side = 0.6, fov = 34) { o.updateWorldMatrix(true, false); const h = o.localToWorld(new THREE.Vector3(0, y, 0)), p = o.localToWorld(new THREE.Vector3(side, y + 0.15, dist)); return shot(p.toArray(), [h.x + (tall() ? 0 : side * 0.25), h.y - 0.08, h.z], fov) }
  private judge(close = false) { return close ? shot([0.9, 4.5, -1.6], [tall() ? 0 : 0.35, 4.75, BENCH.z], 34) : shot([0.5, 2.7, 1.2], [0, 4.4, BENCH.z], 46) }
  private desk() { return tall() ? shot([0, 3.0, 5.2], [0, 3.2, -8], 46) : shot([-1.5, 3.1, 4.8], [-2.3, 3.5, -8], 45) }
  private async bang(n = 1) { const s = this.c.santa; for (let i = 0; i < n; i++) { s.quick = 9; s.gesture = 1.35; await this.wait(0.4); s.quick = 26; s.gesture = REST - 0.04; await this.wait(0.12); this.mix.play('gavel'); this.rig.shake = 0.5 } s.gesture = REST; s.quick = 4 }

  // ---- The film ---------------------------------------------------------------------------
  private async film() {
    const { c, rig, mix } = this; this.state = 'film'; this.ui.set('film'); mix.preload(['voice/t_unwrap', 'unwrap', 'gavel', 'sting', 'voice/t_silence', 'voice/t_open', 'voice/t_base', 'voice/t_files', 'voice/t_lawyer', 'voice/t_warm', 'snore', 'paper'], true); mix.preload(COMMON)
    this.wrap.k = 1; this.wrap.label = true; rig.to(shot([0, 3.0, 8.6], [0, 4.6, -8], 58)); rig.snap(); this.fade.v = 0; await this.tween(this.fade, { v: 1, duration: 0.6 }); await this.wait(0.7); await this.say('t_unwrap'); this.wrap.label = false
    mix.play('unwrap'); await this.tween(this.wrap, { k: 0, duration: this.reduced ? 0.3 : 1.5, ease: 'power1.in' }); c.scraps.burst(new THREE.Vector3(0, 2.4, 4.6), 40, ['#7d1320', '#96202c', '#F5C76A'], 0.9); mix.play('sting', { gain: 0.8 })
    if (!this.reduced) rig.to(shot([0, 1.5, 4.6], [0, 5.4, -8], 56), 0.55); await this.wait(2.7); await this.bang(2); mix.play('snore', { gain: 0.35, pan: -0.6 }); await this.go(this.judge(true), 1.5); await this.wait(0.7); await this.say('t_silence')
    await this.go(this.face(c.vinaigrette.group, 1.2, 3.5, 0.9), 1.7); if (!this.reduced) await this.wait(0.8); await this.say('t_open')
    await this.go(shot([-4.6, 6.4, 6.8], [3.4, 6.2, -14], 58), 0.9); if (!this.reduced) await this.wait(0.6); await this.say('t_base'); await this.go(this.face(c.etiquette.group, 1.15, 3.6, 0.7), 1.7); if (!this.reduced) await this.wait(0.7); c.etiquette.flail = 0.35; await this.say('t_files'); c.etiquette.flail = 0
    await this.go(this.face(c.preavis.group, 1.35, 3.5, -0.7), 1.7); if (!this.reduced) await this.wait(0.7); await this.say('t_lawyer'); await this.go(this.judge(true), 1.7); if (!this.reduced) await this.wait(0.7); await this.say('t_warm'); await this.explore(true)
  }
  skip() { if (this.state === 'film') void this.guard(async () => { this.wrap.k = 0; this.wrap.label = false; this.c.santa.gesture = REST; this.c.etiquette.flail = 0; this.fade.v = 1; await this.explore(true) }) }
  private async explore(first = false) {
    this.state = 'explore'; this.c.lift = 0; this.ui.side(false); this.held = -1; this.step = 'busy'; this.ui.choices(null); this.ui.set('explore'); this.rig.mode = 'room'; this.rig.speed = 2; if (first) { this.rig.aim(0, 3.8); this.ui.hint(`Attrape un dossier au vol. ${NEED} à juger.`, 9); this.mix.preload(COMMON) }
  }

  // ---- The visitor on the bench -----------------------------------------------------------
  private release() { const h = this.c.heroes[this.held]; if (h) h.busy = false; this.c.own.busy = false; this.c.reader.group.visible = false; this.held = -1 }
  private async putBack() { const r = this.c.reader; this.mix.play('paper', { rate: 1.2, gain: 0.6 }); await this.tween(r, { open: 0, duration: 0.3 }); await this.tween(r, { k: 0, duration: 0.55, ease: 'power2.in' }); this.release() }
  private async take(i: number) {
    const c = this.c, k = CASES[i], r = c.reader; this.release(); this.state = 'focus'; this.held = i; c.lift = 1; this.ui.side(true); this.step = 'reading'; this.ui.setCaption('', 'Remettre le dossier'); this.ui.set('focus'); this.ui.hint(''); this.mix.preload([`voice/${k.ask}`, `voice/${k.verdict}`], true); c.heroes[i].busy = true; r.drawCase(k); r.catch(c.heroes[i].group.position); this.mix.play('paper'); this.ui.read(`Affaire numéro ${k.no}. ${k.name}, ${k.age}. ${k.charge}`)
    await this.go(this.desk(), 2.4); await this.tween(r, { k: 1, duration: this.reduced ? 0.2 : 0.95, ease: 'power2.out' }); await this.tween(r, { open: 1, duration: 0.5, ease: 'power2.out' }); this.step = 'choosing'; this.ui.choices(['Sage', 'Turbulent']); await this.say(k.ask); this.ui.clearSub()
  }
  choose(i: number) { if (this.answer) { const f = this.answer; this.answer = null; this.ui.choices(null); f(i); return } if (this.state === 'focus' && this.step === 'choosing' && this.held >= 0) void this.guard(() => this.rule(i)) }
  private async rule(v: number) {
    const c = this.c, i = this.held, k = CASES[i], r = c.reader; this.step = 'busy'; this.ui.choices(null); this.ui.hideBack(); r.open = 1; r.k = 1; this.mix.play('stamp'); r.stamp(v ? 'Turbulent' : 'Sage', v ? '#C62939' : '#1f7a52'); gsap.fromTo(r, { tilt: 0.06 }, { tilt: 0, duration: 0.7, ease: 'elastic.out(1.2, 0.3)' }); this.rig.shake = 0.25; c.scales.to = v ? 0.34 : -0.34; if (v) this.harsh++; else this.kind++
    // Counted now: leaving the file early must not lose the judgement.
    c.heroes[i].done = true; const n = this.judged++; if (n < NEED) this.ui.mark(n, k.name); if (this.judged >= NEED && !c.ready) c.ready = true
    await this.wait(0.7); await this.bang(); r.ruling(k.ruling); this.ui.read(`Verdict du juge : ${k.ruling}`); await this.say(k.verdict); const tag = v ? 't_hard' : 't_soft'; if (!this.remarks.has(tag)) { this.remarks.add(tag); await this.say(tag) } this.ui.clearSub(); await this.wait(0.3); await this.putBack(); this.mix.play('drawer', { gain: 0.7, pan: 0.5 })
    await this.explore(); if (n === NEED - 1) { this.ui.hint('Le grand dossier rouge est le tien. Attrape-le, ou continue à juger.', 14); this.mix.play('sting', { gain: 0.5 }); this.quip('t_ready') } else if (n < NEED - 1) this.ui.hint(n === NEED - 2 ? 'Encore un.' : 'Encore deux.', 5)
  }
  back() { if (this.state !== 'focus' || this.finished || this.step === 'busy') return; void this.guard(async () => { this.step = 'busy'; this.ui.choices(null); await this.putBack(); await this.explore() }) }
  token(i: number) {
    if (this.state !== 'explore') return; if (i === 3) { if (this.c.ready) void this.guard(() => this.trial()); else this.ui.hint(`Juge d’abord ${NEED} dossiers.`, 5); return }
    const n = this.c.heroes.findIndex(h => !h.done); if (n >= 0) void this.guard(() => this.take(n)); else this.ui.hint('Plus un seul dossier libre. Sauf le tien.', 5)
  }

  // ---- The visitor in the dock ------------------------------------------------------------
  private ask(o: string[]) { const id = this.run; this.ui.choices(o); return new Promise<number>(r => { this.answer = r }).then(i => { this.check(id); return i }) }
  private async trial() {
    const { c, mix, rig, ui } = this, r = c.reader; this.finished = true; this.release(); this.state = 'dive'; ui.set('cinema'); c.own.busy = true; c.lift = 1; const from = c.own.group.position.clone()
    await this.go(this.face(c.etiquette.group, 1.15, 3.6, 0.7), 1.7); if (!this.reduced) await this.wait(0.8); await this.say('t_name'); ui.clearSub(); const id = this.run, d = readDossier(), typed = await ui.ask(d.name); this.check(id); const name = cleanName(typed ?? ''); this.name = name; if (typed !== null) record({ name })
    const wrong = name ? mangle(name) : 'Inconnu'; this.list = exhibits(readDossier(), new Date().getHours(), { kind: this.kind, harsh: this.harsh }); mix.preload(this.list.map(e => `voice/${e.line}`), true); mix.play('stamp', { rate: 1.3 }); if (!name) await this.say('t_noname')
    r.drawVisitor(wrong, name || 'Inconnu'); r.catch(from); ui.side(true); mix.play('paper'); await this.go(this.desk(), 2); await this.tween(r, { k: 1, duration: this.reduced ? 0.2 : 1.1, ease: 'power2.out' }); mix.play('sting', { gain: 0.7 }); await this.tween(r, { open: 1, duration: 0.6, ease: 'power2.out' }); if (name) await this.say('t_named'); else await this.wait(0.6)
    for (const [i, e] of this.list.entries()) { mix.play('stamp', { gain: 0.7, rate: 1.15 }); r.exhibit(i, e); gsap.fromTo(r, { tilt: 0.03 }, { tilt: 0, duration: 0.5, ease: 'elastic.out(1.2, 0.3)' }); c.scales.to = 0.1 + i * 0.09; ui.read(e.text); await this.say(e.line) } ui.clearSub(); await this.wait(0.9); await this.putBack(); ui.side(false)
    await this.go(this.judge(true), 1.7); if (!this.reduced) await this.wait(0.7); await this.say('t_plead'); ui.clearSub(); const plea = await this.ask(['Coupable', 'Non coupable', 'C’est le lutin']); if (plea === 2) { await this.go(this.face(c.preavis.group, 1.35, 3.5, -0.7), 1.9); if (!this.reduced) await this.wait(0.5) } await this.say((['tp_guilty', 'tp_not', 'tp_elf'] as const)[plea]); mix.play('gasp', { gain: 0.6 })
    await this.go(this.face(c.bear.group, 1.35, 4.2, 0.9, 36), 1.7); if (!this.reduced) await this.wait(0.7); c.bear.lean = 0.6; await this.say('t_jury'); c.bear.lean = 0; ui.clearSub()
    // The scales settle exactly in the middle, which has never happened before.
    c.scales.to = 0; await this.go(this.face(c.scales.group, 3.4, 6.6, -1.2, 40), 1.6); await this.wait(1.6); await this.say('t_verdict'); await this.go(this.judge(true), 1.8); await this.wait(0.7); mix.play('sting', { gain: 0.6, rate: 0.85 }); await this.say('t_useful'); await this.say('t_sentence'); ui.clearSub(); await this.bang(); this.ui.mark(3, 'Ton dossier'); await this.wait(0.7)
    // Upstairs, something very large has noticed that nobody is feeding it.
    mix.play('growl', { rate: 0.7 }); rig.shake = this.reduced ? 0.1 : 1; mix.machines(0.3, 0.8); mix.play('powerdown'); gsap.to(C.lamp, { value: 0.22, duration: 1.1 }); gsap.to(C.alarm, { value: 1, duration: 2.5, ease: 'power2.in' }); mix.play('gasp'); c.santa.mood = 'shifty'; await this.wait(1.1)
    const p = c.pignon; p.group.position.set(6.4, 0, -1.6); p.group.rotation.y = -1.3; p.run = 1; p.flail = 1; p.mood = 'panic'; mix.play('steps', { pan: 0.6 }); await this.go(shot([-0.4, 2.0, 2.6], [1.0, 1.8, -4], 48), 1.9); await this.tween(p.group.position, { x: 0.9, z: -2.4, duration: 1.4, ease: 'power1.out' }); p.run = 0; gsap.to(p.group.rotation, { y: -0.15, duration: 0.25 }); await this.say('t_alarm'); mix.play('growl', { rate: 0.6 }); rig.shake = this.reduced ? 0.1 : 0.8
    await this.go(this.judge(true), 2.2); if (!this.reduced) await this.wait(0.5); await this.say('t_run'); ui.clearSub(); void this.bang().catch(() => {}); mix.play('whoosh'); mix.play('maw', { gain: 0.8 })
    if (!this.reduced) { rig.to(shot([0, 7.5, 9.5], [0, 1, -4], 62), 1.4); await this.wait(1.0); gsap.to(rig.goal.pos, { y: -16, z: 14, duration: 2.4, ease: 'power2.in' }); gsap.to(rig.goal.look, { y: -30, z: -2, duration: 2.0, ease: 'power2.in' }); await this.wait(1.5) } await this.tween(this.fade, { v: 0, duration: 0.8 }); this.report()
  }
  private report() {
    const L = [`Dossiers jugés : ${this.judged}. ${this.harsh ? this.kind ? 'Au hasard, donc équitablement.' : 'Tous coupables. Même les petits.' : 'Tous acquittés. Les lutins demandent ton adresse.'}`, 'La balance est restée au milieu. Elle a demandé des congés.']; if (!this.secret) L.push('Un dossier doré pend tout en haut. Tu n’as pas levé les yeux.'); else L.push('Tu as lu le dossier numéro un. Garde-le pour toi.'); if (this.pokes > 3) L.push('Outrage à magistrat, par clics répétés.')
    dispatchEvent(new CustomEvent('noel:interlude', { detail: 4 })); this.state = 'end'; this.mix.machines(0.4, 2); this.ui.report({ title: 'Fin du troisième acte', text: `${this.name || 'Inconnu'}, reconnu utile et condamné à sauver Noël. Le traîneau est coincé et les rennes sont à plat.`, lines: L, next: 'Rejoindre la piste', extra: { label: 'Télécharger mon certificat', run: () => download(certificate(this.name, this.list, location.host)) } }); this.ui.set('end'); this.fade.v = 1; C.alarm.value = 0
  }

  // ---- Curiosity --------------------------------------------------------------------------
  private one() {
    const n = this.c.numberOne; this.tugs++; this.mix.play('chime', { rate: 0.5 + this.tugs * 0.1, gain: 0.7 }); gsap.fromTo(n.rotation, { z: 0.14 * this.tugs }, { z: 0, duration: 1.8, ease: 'elastic.out(1.2, 0.22)' }); if (this.tugs < 3) return; this.tugs = 0; this.secret = true
    void this.guard(async () => { const r = this.c.reader; this.state = 'focus'; this.c.lift = 1; this.ui.side(true); this.step = 'reading'; this.ui.setCaption('', 'Remettre le dossier'); this.ui.set('focus'); this.mix.play('snap'); r.drawSanta(); r.catch(n.position); this.ui.read('Dossier numéro un. Noël, Père. N’a pas dit merci au sapin. Depuis 1822.'); await this.go(this.desk(), 2); await this.tween(r, { k: 1, duration: this.reduced ? 0.2 : 1.3, ease: 'power2.out' }); await this.tween(r, { open: 1, duration: 0.6 }); await this.say('ts_one'); await this.say('ts_two'); this.ui.clearSub(); await this.wait(0.8); this.step = 'busy'; await this.putBack(); await this.explore() })
  }
  hover(id: string | null) { if (id === this.hot) return; this.hot = id; document.getElementById('scene')!.style.cursor = id && this.state === 'explore' ? 'pointer' : '' }
  click(id: string | null) {
    if (!id || this.state !== 'explore') return; const c = this.c; if (id.startsWith('case')) { void this.guard(() => this.take(+id.slice(4))); return } if (id === 'own') { void this.guard(() => this.trial()); return } if (id === 'one') { this.one(); return }
    const poke = (o: THREE.Object3D, rate: number, l: LineId) => { this.pokes++; this.mix.play('boing', { rate, gain: 0.5 }); gsap.killTweensOf(o.scale); const x = id === 'bear' ? 0.88 : 1; gsap.fromTo(o.scale, { y: x * 0.88 }, { y: x, duration: 0.9, ease: 'elastic.out(1.2, 0.3)' }); this.quip(l) }
    if (id === 'santa') poke(c.santa.group, 1, 'tk_santa'); else if (id === 'vin') poke(c.vinaigrette.group, 1.3, 'tk_vin'); else if (id === 'law') poke(c.preavis.group, 0.9, 'tk_law'); else if (id === 'clerk') poke(c.etiquette.group, 1.3, 'tk_clerk'); else if (id === 'sleep') poke(c.edredon.group, 0.7, 'tk_sleep'); else if (id === 'bear') poke(c.bear.group, 0.8, 'tk_bear'); else if (id === 'pignon') poke(c.pignon.group, 1.5, 'tk_pignon'); else if (id === 'scale') { c.scales.to *= -1; this.mix.play('chime', { rate: 0.7, gain: 0.6 }); this.quip('tk_scale') }
  }
  tick(dt: number, cam: THREE.Camera, mouse: THREE.Vector2) { this.lips(dt); this.post.final.uniforms.fade.value = this.fade.v; this.c.update(dt, cam as THREE.PerspectiveCamera, mouse); this.wrap.update(cam as THREE.PerspectiveCamera) }
}

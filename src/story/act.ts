import gsap from 'gsap'
import * as THREE from 'three'
import dialogues from './dialogues.json'
import { envelope, type LineId, type Mixer } from '../audio/mixer'
import type { UI } from '../ui/ui'
import type { Mood, Performer } from '../characters/kit'
import type { CameraRig } from './camera'

export class Cancelled extends Error {}
export type State = 'threshold' | 'film' | 'invite' | 'explore' | 'focus' | 'dive' | 'end'
export type Who = keyof typeof dialogues.voices

/** What every act shares: cancellable sequences, dialogue with lip-sync, cuts, and the hooks the main loop calls. */
export abstract class Act {
  state: State = 'threshold'; reduced = false; fade = { v: 1 }
  protected run = 0; protected speaking: { id: LineId; t: number; who: Performer | null } | null = null; protected lastLine = ''; protected hot: string | null = null; protected t = 0; protected tl: gsap.core.Timeline | null = null; protected finished = false
  constructor(protected rig: CameraRig, protected mix: Mixer, protected ui: UI) {}
  abstract readonly scene: THREE.Scene
  protected abstract actor(who: Who): Performer | null
  abstract pick(ray: THREE.Ray): string | null
  abstract click(id: string | null): void
  abstract tick(dt: number, cam: THREE.Camera, mouse: THREE.Vector2): void
  abstract back(): void
  abstract enter(): void
  abstract skip(): void
  abstract again(): void
  abstract token(i: number): void
  choose(_i: number) {}
  hover(_id: string | null) {}
  shaken() {}
  resize(_px: number) {}
  setReduced(v: boolean) { this.reduced = v; this.rig.calm = v }

  /** Each chapter owns a run number; starting another one silently cancels what was waiting. */
  protected async guard(f: (id: number) => Promise<void>) { const id = ++this.run; this.mix.hush(); this.ui.clearSub(); this.tl?.kill(); try { await f(id) } catch (e) { if (!(e instanceof Cancelled)) console.error('[noel]', e) } }
  /** Stops everything this act was waiting for, before another act takes the stage. */
  leave() { this.run++; this.mix.hush(); this.ui.clearSub(); this.tl?.kill(); this.speaking = null }
  protected check(id: number) { if (id !== this.run) throw new Cancelled() }
  protected async wait(sec: number) { const id = this.run; await new Promise(r => setTimeout(r, sec * 1000)); this.check(id) }
  protected async tween(target: gsap.TweenTarget, vars: gsap.TweenVars) { const id = this.run; await new Promise<void>(r => { gsap.to(target, { ...vars, onComplete: r, onInterrupt: r }) }); this.check(id) }
  protected async say(id: LineId) {
    const run = this.run, l = dialogues.lines[id], a = this.actor(l.who as Who); if (a) a.mood = l.mood as Mood; this.lastLine = id
    await this.mix.say(id, l.who === 'santa' ? -0.12 : 0.2, d => { this.speaking = { id, t: 0, who: a }; this.ui.subtitle(id, d) })
    if (this.lastLine === id) { this.speaking = null; if (a) a.mouth = 0 } this.check(run); await this.wait(l.gap)
  }
  /** Fire-and-forget remark during exploration; a newer remark cuts the older one off. */
  protected quip(...ids: LineId[]) {
    const run = this.run; this.mix.hush()
    void (async () => {
      for (const id of ids) {
        if (run !== this.run) return
        const l = dialogues.lines[id], a = this.actor(l.who as Who), rest = a?.mood; if (a) a.mood = l.mood as Mood; this.lastLine = id
        await this.mix.say(id, 0, d => { this.speaking = { id, t: 0, who: a }; this.ui.subtitle(id, d) }); if (a) a.mouth = 0; if (this.lastLine !== id) return
        this.speaking = null; if (a && l.who === 'santa') a.mood = 'flat'; else if (a && rest) a.mood = rest
        await new Promise(r => setTimeout(r, l.gap * 1000 + 350)); if (this.lastLine !== id) return
      }
      if (run === this.run) this.ui.clearSub()
    })()
  }
  protected async cut(f: () => void) { await this.tween(this.fade, { v: 0, duration: 0.35 }); f(); this.rig.snap(); await this.tween(this.fade, { v: 1, duration: 0.5 }) }
  protected lips(dt: number) { this.t += dt; const s = this.speaking; if (s) { s.t += dt; if (s.who) s.who.mouth = envelope(s.id, s.t) } }
}

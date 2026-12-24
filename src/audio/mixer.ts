import dialogues from '../story/dialogues.json'
import voices from '../story/voices.gen.json'

export type LineId = keyof typeof dialogues.lines
const CLIPS = voices as Record<string, { d: number; e: string }>
const url = (p: string) => `${import.meta.env.BASE_URL}audio/${p}.mp3`
export type Sfx = 'chime' | 'sparkle' | 'whump' | 'maw' | 'growl' | 'fuse' | 'snap' | 'crash' | 'squeak' | 'whoosh' | 'boing' | 'steps' | 'jingle' | 'chomp' | 'snore' | 'sneeze' | 'toot' | 'sizzle' | 'stamp' | 'pop' | 'valve' | 'burp' | 'gulp' | 'lever' | 'powerdown' | 'hiccup' | 'wrap' | 'honk' | 'bearsqueak' | 'gavel' | 'paper' | 'unwrap' | 'gasp' | 'sting' | 'drawer' | 'bray' | 'slurp' | 'steam' | 'glass' | 'avalanche' | 'takeoff' | 'flap' | 'ice' | 'rumble' | 'ignite'
export type Place = 'forest' | 'workshop' | 'court' | 'runway' | 'flight' | 'dawn' | 'glory'
const BEDS = { workshop: { tune: 'workshop', len: 16 * 4 * 60 / 112, air: 'works', tuneV: 0.85, airV: 0.55 }, court: { tune: 'court', len: 16 * 4 * 60 / 96, air: 'archive', tuneV: 0.7, airV: 0.6 }, runway: { tune: 'runway', len: 32, air: 'blizzard', tuneV: 0.7, airV: 0.6 }, flight: { tune: 'flight', len: 16 * 4 * 60 / 152, air: 'blizzard', tuneV: 0.95, airV: 0.4 }, dawn: { tune: 'dawn', len: 24 * 3 * 60 / 76, air: null, tuneV: 0.9, airV: 0 }, glory: { tune: 'glory', len: 24 * 3 * 60 / 100, air: null, tuneV: 1.15, airV: 0 } } as const

/** Loops: heavy, and never as urgent as a voice. */
const LONG: Record<string, 1> = { music_box: 1, music_full: 1, wind: 1, workshop: 1, works: 1, court: 1, archive: 1, runway: 1, flight: 1, blizzard: 1, dawn: 1, glory: 1 }

/** Reading time when no clip exists. */
export const readingTime = (text: string) => Math.max(1.2, text.length * 0.062 + 0.5)
/** Mouth opening at time t: from the recorded envelope, or a plausible babble. */
export function envelope(id: string, t: number) {
  const c = CLIPS[id]; if (!c) return 0.35 + 0.35 * Math.sin(t * 17) * Math.sin(t * 6.1)
  const x = t * 30, i = Math.floor(x), a = +(c.e[i] ?? 0), b = +(c.e[i + 1] ?? 0); return (a + (b - a) * (x - i)) / 9
}

/**
 * Nothing here may ever block the story: every method resolves even if the browser has no audio,
 * the file is missing, or the user is muted. Order for voices: recorded clip, browser speech, subtitles only.
 */
export class Mixer {
  private ctx: AudioContext | null = null; private master!: GainNode; private music!: GainNode; private sfxG!: GainNode; private voice!: GainNode; private full!: GainNode; private soft!: GainNode; private outside!: GainNode; private beds = new Map<Place, { tune: GainNode; air: GainNode; src?: AudioBufferSourceNode; at?: number }>(); private run = 1; private level = 0.5; private place: Place = 'forest'
  private buf = new Map<string, Promise<AudioBuffer | null>>(); private current: { stop: () => void } | null = null
  muted = false; volume = 0.8; voicesOn = true; failed: string[] = []
  constructor() { try { const s = JSON.parse(localStorage.getItem('noel.audio') ?? '{}'); this.volume = s.volume ?? 0.8; this.voicesOn = s.voicesOn ?? true } catch { /* private mode */ } }

  /** Must be called from a click or key press. */
  unlock(muted: boolean) {
    this.muted = muted
    if (!this.ctx) try {
      const c = this.ctx = new AudioContext(matchMedia('(pointer: coarse)').matches ? { sampleRate: 32000 } : {}) /* decoded music is held in memory: a third less on phones */, comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3
      this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(comp).connect(c.destination)
      const bus = (v: number, to: AudioNode = this.master) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g }
      this.music = bus(0.5); this.sfxG = bus(0.75); this.voice = bus(1); this.outside = bus(1, this.music); this.bus = bus; this.soft = bus(1, this.outside); this.full = bus(0, this.outside); this.applyPlace()
    } catch (e) { console.warn('[noel] audio indisponible', e); this.ctx = null }
    void this.ctx?.resume().catch(() => {}); this.apply()
  }
  apply() {
    if (this.ctx) { const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, t, 0.12); this.voice.gain.setTargetAtTime(this.voicesOn ? 1 : 0, t, 0.05) }
    if (this.muted || !this.voicesOn) window.speechSynthesis?.cancel()
    try { localStorage.setItem('noel.audio', JSON.stringify({ volume: this.volume, voicesOn: this.voicesOn })) } catch { /* ignore */ }
  }
  suspend(b: boolean) { if (this.ctx) void (b ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); if (b) window.speechSynthesis?.pause(); else window.speechSynthesis?.resume() }
  private load(p: string) {
    if (!this.buf.has(p)) this.buf.set(p, fetch(url(p), { priority: p.startsWith('voice/') ? 'high' : p in LONG ? 'low' : 'auto' } as RequestInit).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer() }).then(b => this.ctx!.decodeAudioData(b)).catch(() => { this.failed.push(p); this.buf.delete(p); return null })) // forgotten, so that the next request tries again
    return this.buf.get(p)!
  }
  private forestOn = false
  private async startLoops() {
    if (this.forestOn) return; this.forestOn = true
    const PAD = 0.5, [a, b, w] = await Promise.all([this.load('music_box'), this.load('music_full'), this.load('wind')]); if (!this.ctx) return
    const at = this.ctx.currentTime + 0.1
    for (const [buf, out] of [[a, this.soft], [b, this.full], [w, this.sfxG]] as const) if (buf) { const s = this.ctx.createBufferSource(), len = buf === w ? 14 : 24 * 3 * 60 / 88; s.buffer = buf; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + len; if (buf === w) { const g = this.ctx.createGain(); g.gain.value = this.place === 'forest' ? 0.35 : 0.04; this.windG = g; s.connect(g).connect(out) } else s.connect(out); s.start(at, PAD) }
  }
  /** 0 = music box alone, 1 = full orchestra. */
  swell(v: number, sec = 2) { if (this.ctx) { const t = this.ctx.currentTime; this.full.gain.setTargetAtTime(v, t, sec / 3); this.soft.gain.setTargetAtTime(1 - v * 0.45, t, sec / 3) } }
  private bus!: (v: number, to?: AudioNode) => GainNode
  /** Crossfades score and ambience between places. Loops are only fetched when first needed. */
  setPlace(p: Place) { this.place = p; this.run = 1; this.applyPlace() }
  private applyPlace() {
    if (!this.ctx) return; const t = this.ctx.currentTime, p = this.place, out = p === 'forest'; this.outside.gain.setTargetAtTime(out ? 1 : 0, t, 0.7); this.windG?.gain.setTargetAtTime(out ? 0.35 : p === 'dawn' ? 0.22 : 0.04, t, 0.7); if (out) void this.startLoops()
    if (p !== 'forest' && !this.beds.has(p)) { const b: { tune: GainNode; air: GainNode; src?: AudioBufferSourceNode; at?: number } = { tune: this.bus(0, this.music), air: this.bus(0, this.sfxG) }; this.beds.set(p, b); void this.loop(BEDS[p].tune, BEDS[p].len, b.tune, b); const air = BEDS[p].air; if (air) void this.loop(air, 12, b.air) }
    this.applyBeds(0.7)
  }
  private applyBeds(tc: number) { if (!this.ctx) return; const t = this.ctx.currentTime; for (const [k, b] of this.beds) if (k !== 'forest') { const v = k === this.place ? this.run : 0; b.tune.gain.setTargetAtTime(BEDS[k].tuneV * v, t, tc); b.air.gain.setTargetAtTime(BEDS[k].airV * v, t, tc) } }
  /** Tune and ambience of the current place, 0 = everything has stopped. */
  machines(v: number, sec = 1) { this.run = v; this.applyBeds(sec / 3) }
  private windG: GainNode | null = null
  /** Same place, from the first bar. */
  fromTop(p: Place) { const b = this.beds.get(p); if (b) { try { b.src?.stop() } catch { /* not started */ } b.tune.disconnect(); b.air.disconnect(); this.beds.delete(p) } this.setPlace(p) }
  /** Seconds since the score of this place began, or null when nothing is playing. */
  clock(p: Place) { const b = this.beds.get(p); return this.ctx?.state === 'running' && b?.at !== undefined ? this.ctx.currentTime - b.at : null }
  private async loop(name: string, len: number, out: AudioNode, bed?: { src?: AudioBufferSourceNode; at?: number }) { const b = await this.load(name); if (!b || !this.ctx) return; const s = this.ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = 0.5; s.loopEnd = 0.5 + len; s.connect(out); s.start(0, 0.5); if (bed) { bed.src = s; bed.at = this.ctx.currentTime } }
  musicLevel(v: number, sec = 1) { this.level = v; if (this.ctx) this.music.gain.setTargetAtTime(v, this.ctx.currentTime, sec / 3) }
  play(n: Sfx, o: { gain?: number; rate?: number; pan?: number } = {}) {
    if (!this.ctx) return; void this.load(n).then(b => { if (!b || !this.ctx) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), p = this.ctx.createStereoPanner(); s.buffer = b; s.playbackRate.value = o.rate ?? 1; g.gain.value = o.gain ?? 1; p.pan.value = o.pan ?? 0; s.connect(g).connect(p).connect(this.sfxG); s.start() })
  }
  /** Queues every voice between two lines of the script, in story order, behind whatever is more urgent. */
  script(from: LineId, to: LineId) { const k = Object.keys(dialogues.lines); this.preload(k.slice(k.indexOf(from), k.indexOf(to) + 1).map(i => `voice/${i}`)) }
  private queue: string[] = []; private busy = 0
  /** Fetches ahead in the given order, three at a time, so that the next line never waits behind ten later ones. `first` jumps the queue. */
  preload(ids: string[], first = false) {
    const add = ids.filter(i => !this.buf.has(i) && !this.queue.includes(i)); this.queue = first ? [...ids.filter(i => !this.buf.has(i)), ...this.queue.filter(i => !ids.includes(i))] : [...this.queue, ...add]; this.pump() }
  private pump() { while (this.ctx && this.busy < 3 && this.queue.length) { this.busy++; void this.load(this.queue.shift()!).finally(() => { this.busy--; this.pump() }) } }

  /** Plays a line. `onStart(duration)` fires when sound really starts, so subtitles never run ahead. */
  async say(id: LineId, pan: number, onStart: (d: number) => void): Promise<void> {
    this.hush(); const l = dialogues.lines[id]; let stopped = false; const token = { stop: () => { stopped = true } }; this.current = token
    const clip = this.ctx && CLIPS[id] ? await Promise.race([this.load(`voice/${id}`), new Promise<null>(r => setTimeout(() => r(null), 9000))]) : null
    if (stopped) return
    return new Promise<void>(done => {
      let timer = 0; const end = () => { clearTimeout(timer); if (this.current === token) this.current = null; this.duck(false); done() }
      if (clip && this.ctx) {
        const s = this.ctx.createBufferSource(), p = this.ctx.createStereoPanner(); p.pan.value = pan; s.buffer = clip; s.connect(p).connect(this.voice); s.start(); this.duck(true); onStart(clip.duration)
        s.onended = end; timer = window.setTimeout(end, clip.duration * 1000 + 400); token.stop = () => { stopped = true; s.onended = null; try { s.stop() } catch { /* already ended */ } end() }; return
      }
      const d = CLIPS[id]?.d ?? readingTime(l.text), synth = window.speechSynthesis, fr = synth?.getVoices().find(v => v.lang.startsWith('fr'))
      if (fr && !this.muted && this.voicesOn && this.ctx) { const u = new SpeechSynthesisUtterance(l.text); u.voice = fr; u.lang = fr.lang; u.pitch = ({ santa: 0.4, pignon: 1.8, ressort: 2, preavis: 0.8, ours: 0.1, edredon: 0.9 } as Record<string, number>)[l.who] ?? 1.2; u.rate = l.who === 'santa' ? 0.88 : 1.1; u.volume = this.volume; u.onend = () => { if (!stopped) end() }; synth.speak(u); timer = window.setTimeout(end, d * 2000 + 1500); onStart(d) }
      else { timer = window.setTimeout(end, d * 1000); onStart(d) }
      token.stop = () => { stopped = true; synth?.cancel(); end() }
    })
  }
  hush() { this.current?.stop(); this.current = null }
  private duck(b: boolean) { if (this.ctx) this.music.gain.setTargetAtTime(b ? this.level * 0.48 : this.level, this.ctx.currentTime, 0.25) }
}

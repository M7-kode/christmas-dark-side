import dialogues from '../story/dialogues.json'
import voices from '../story/voices.gen.json'

export type LineId = keyof typeof dialogues.lines
const CLIPS = voices as Record<string, { d: number; e: string }>
const url = (p: string) => `${import.meta.env.BASE_URL}audio/${p}.mp3`
export type Sfx = 'chime' | 'sparkle' | 'whump' | 'maw' | 'growl' | 'fuse' | 'snap' | 'crash' | 'squeak' | 'whoosh' | 'boing' | 'steps' | 'jingle' | 'chomp' | 'snore' | 'sneeze' | 'toot' | 'sizzle' | 'stamp' | 'pop' | 'valve' | 'burp' | 'gulp' | 'lever' | 'powerdown' | 'hiccup' | 'wrap' | 'honk' | 'bearsqueak'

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
  private ctx: AudioContext | null = null; private master!: GainNode; private music!: GainNode; private sfxG!: GainNode; private voice!: GainNode; private full!: GainNode; private soft!: GainNode; private outside!: GainNode; private inside!: GainNode; private works!: GainNode; private level = 0.5; private place: 'forest' | 'workshop' = 'forest'
  private buf = new Map<string, Promise<AudioBuffer | null>>(); private current: { stop: () => void } | null = null
  muted = false; volume = 0.8; voicesOn = true; failed: string[] = []
  constructor() { try { const s = JSON.parse(localStorage.getItem('noel.audio') ?? '{}'); this.volume = s.volume ?? 0.8; this.voicesOn = s.voicesOn ?? true } catch { /* private mode */ } }

  /** Must be called from a click or key press. */
  unlock(muted: boolean) {
    this.muted = muted
    if (!this.ctx) try {
      const c = this.ctx = new AudioContext(), comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3
      this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(comp).connect(c.destination)
      const bus = (v: number, to: AudioNode = this.master) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g }
      this.music = bus(0.5); this.sfxG = bus(0.75); this.voice = bus(1); this.outside = bus(1, this.music); this.inside = bus(0, this.music); this.works = bus(0, this.sfxG); this.soft = bus(1, this.outside); this.full = bus(0, this.outside); void this.startLoops(); this.applyPlace()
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
    if (!this.buf.has(p)) this.buf.set(p, fetch(url(p)).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer() }).then(b => this.ctx!.decodeAudioData(b)).catch(() => { this.failed.push(p); return null }))
    return this.buf.get(p)!
  }
  private async startLoops() {
    const PAD = 0.5, [a, b, w] = await Promise.all([this.load('music_box'), this.load('music_full'), this.load('wind')]); if (!this.ctx) return
    const at = this.ctx.currentTime + 0.1
    for (const [buf, out] of [[a, this.soft], [b, this.full], [w, this.sfxG]] as const) if (buf) { const s = this.ctx.createBufferSource(), len = buf === w ? 14 : 24 * 3 * 60 / 88; s.buffer = buf; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + len; if (buf === w) { const g = this.ctx.createGain(); g.gain.value = this.place === 'workshop' ? 0.04 : 0.35; this.windG = g; s.connect(g).connect(out) } else s.connect(out); s.start(at, PAD) }
  }
  /** 0 = music box alone, 1 = full orchestra. */
  swell(v: number, sec = 2) { if (this.ctx) { const t = this.ctx.currentTime; this.full.gain.setTargetAtTime(v, t, sec / 3); this.soft.gain.setTargetAtTime(1 - v * 0.45, t, sec / 3) } }
  /** Crossfades score and ambience between the forest and the workshop. The workshop loops are only fetched when needed. */
  setPlace(p: 'forest' | 'workshop') { this.place = p; this.applyPlace() }
  private applyPlace() {
    if (!this.ctx) return; const t = this.ctx.currentTime, w = this.place === 'workshop'; this.outside.gain.setTargetAtTime(w ? 0 : 1, t, 0.7); this.inside.gain.setTargetAtTime(w ? 0.85 : 0, t, 0.7); this.works.gain.setTargetAtTime(w ? 0.55 : 0, t, 0.7); this.windG?.gain.setTargetAtTime(w ? 0.04 : 0.35, t, 0.7)
    if (w && !this.shopOn) { this.shopOn = true; void this.loop('workshop', 16 * 4 * 60 / 112, this.inside); void this.loop('works', 12, this.works) }
  }
  /** Production noise and its tune, 0 = the chain has stopped. */
  machines(v: number, sec = 1) { if (this.ctx) { const t = this.ctx.currentTime; this.inside.gain.setTargetAtTime(0.85 * v, t, sec / 3); this.works.gain.setTargetAtTime(0.55 * v, t, sec / 3) } }
  private shopOn = false; private windG: GainNode | null = null
  private async loop(name: string, len: number, out: AudioNode) { const b = await this.load(name); if (!b || !this.ctx) return; const s = this.ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = 0.5; s.loopEnd = 0.5 + len; s.connect(out); s.start(0, 0.5) }
  musicLevel(v: number, sec = 1) { this.level = v; if (this.ctx) this.music.gain.setTargetAtTime(v, this.ctx.currentTime, sec / 3) }
  play(n: Sfx, o: { gain?: number; rate?: number; pan?: number } = {}) {
    if (!this.ctx) return; void this.load(n).then(b => { if (!b || !this.ctx) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), p = this.ctx.createStereoPanner(); s.buffer = b; s.playbackRate.value = o.rate ?? 1; g.gain.value = o.gain ?? 1; p.pan.value = o.pan ?? 0; s.connect(g).connect(p).connect(this.sfxG); s.start() })
  }
  preload(ids: string[]) { if (this.ctx) ids.forEach(i => void this.load(i)) }

  /** Plays a line. `onStart(duration)` fires when sound really starts, so subtitles never run ahead. */
  async say(id: LineId, pan: number, onStart: (d: number) => void): Promise<void> {
    this.hush(); const l = dialogues.lines[id]; let stopped = false; const token = { stop: () => { stopped = true } }; this.current = token
    const clip = this.ctx && CLIPS[id] ? await Promise.race([this.load(`voice/${id}`), new Promise<null>(r => setTimeout(() => r(null), 2500))]) : null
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

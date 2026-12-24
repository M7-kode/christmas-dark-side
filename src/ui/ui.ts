import '@fontsource-variable/grenze-gotisch'
import '@fontsource/alegreya-sans/400.css'
import '@fontsource/alegreya-sans/500.css'
import '@fontsource/alegreya-sans/700.css'
import './style.css'
import dialogues from '../story/dialogues.json'
import type { LineId, Mixer } from '../audio/mixer'
import { MAX_GLASS, type Post } from '../core/post'
import { damp } from '../core/shared'

const el = <T extends HTMLElement = HTMLElement>(html: string) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as T }
const ICON = {
  on: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/></svg>',
  off: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="m16 9.500 5 5m0-5-5 5"/></svg>',
  set: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9m5 0h2M4 17h2m5 0h9"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="8.500" cy="17" r="2.500"/></svg>',
}
/** Splits a sentence into words with a start time proportional to their length (punctuation = breath). */
export function timeWords(text: string, duration: number) {
  const words = text.replace(/ ([?!:;])/g, '\u00a0$1').split(' '), w = words.map(x => x.length + 1.5 + (/[.…!?:]$/.test(x) ? 6 : /,$/.test(x) ? 3 : 0)), sum = w.reduce((a, b) => a + b, 0); let t = 0
  return words.map((x, i) => { const s = t / sum * duration; t += w[i]; return { word: x, at: s } })
}

export class UI {
  root = document.getElementById('ui')!
  private loader = el('<div class="loader" role="status">On réveille le sapin…</div>')
  private threshold = el(`<section class="threshold fade"><h1><small>The Dark Side of</small>Christmas</h1><p>Un conte de Noël où tout se passe bien, sauf le reste.</p><div class="row"><button class="glass" data-glass data-a="sound">Commencer avec le son</button><button class="plain" data-a="silent">sans le son</button><button class="plain" data-a="act2" hidden>reprendre à l’atelier</button><button class="plain" data-a="act3" hidden>au tribunal</button><button class="plain" data-a="act4" hidden>sur la piste</button><button class="plain" data-a="act5" hidden>au pied du sapin</button></div><span class="by">Créé par <b>Malick K7</b> <a href="./credits.html">Crédits</a></span></section>`)
  private sub = el('<div class="sub fade" aria-live="polite"></div>')
  private invite = el('<div class="invite fade"><button class="glass" data-glass="warm">Entrer dans l’aventure</button></div>')
  private bar = el(`<div class="bar fade"><button class="glass icon" data-glass data-a="mute"></button><button class="glass icon" data-glass data-a="settings" aria-label="Réglages" aria-expanded="false">${ICON.set}</button></div>`)
  private panel = el(`<div class="panel fade" data-glass role="group" aria-label="Réglages"><label>Volume <input type="range" min="0" max="1" step="0.05" data-s="volume"></label><label>Voix des personnages <input type="checkbox" data-s="voices"></label><label>Mouvements réduits <input type="checkbox" data-s="motion"></label><label>Qualité <select data-s="quality"><option value="auto">Automatique</option><option value="mini">Téléphone</option><option value="low">Légère</option><option value="medium">Moyenne</option><option value="high">Haute</option></select></label></div>`)
  private skip = el('<button class="plain skip fade">Passer</button>')
  private found = el('<ul class="found fade" aria-label="Boules habitées"></ul>')
  private hintEl = el('<p class="hint fade" role="status"></p>')
  private caption = el('<section class="caption fade"><h2></h2><button class="glass" data-glass>Reculer prudemment</button></section>')
  private end = el(`<section class="end fade"><h2></h2><p></p><ul></ul><div class="row"><button class="go" data-a="next"></button><button class="plain" data-a="extra" hidden></button><button class="plain" data-a="again">Rejouer cet acte</button><button class="plain" data-a="share">Partager le conte</button></div><span class="by">Créé par <b>Malick K7</b> <a href="./credits.html">Crédits</a></span></section>`)
  private choice = el('<div class="choice fade" role="group" aria-label="Ta décision"><button class="glass" data-glass></button><button class="glass" data-glass></button><button class="glass" data-glass></button></div>')
  private form = el<HTMLFormElement>('<form class="ask fade"><label for="who">Ton prénom, pour le dossier</label><input id="who" maxlength="18" autocomplete="given-name" spellcheck="false"><div class="row"><button class="glass" data-glass type="submit">Signer</button><button class="plain" type="button">Garder le silence</button></div><small>Il reste dans ton navigateur. Rien n’est envoyé.</small></form>')
  private bannerEl = el('<p class="banner fade" role="status"></p>')
  private reader = el('<div class="sr" aria-live="polite"></div>'); private answer: ((v: string | null) => void) | null = null; private extra: (() => unknown) | null = null
  private subTimers: number[] = []; private hintTimer = 0; private glassEls: { el: HTMLElement; hover: number; a: number; warm: number }[] = []
  on: { start(sound: boolean, act: 1 | 2 | 3 | 4 | 5): void; choose(i: number): void; enter(): void; skip(): void; back(): void; orb(i: number): void; again(): void; next(): void; motion(v: boolean): void } = { start() {}, choose() {}, enter() {}, skip() {}, back() {}, orb() {}, again() {}, next() {}, motion() {} }

  constructor(private mixer: Mixer, reduced: boolean, tokens: string[]) {
    this.root.append(this.threshold, this.sub, this.bannerEl, this.invite, this.hintEl, this.caption, this.found, this.skip, this.choice, this.form, this.bar, this.panel, this.end, this.loader, this.reader)
    this.setTokens('orb', tokens.map((color, i) => ({ name: `Boule ${i + 1}`, color })))
    const a = (n: string, f: () => void) => this.root.querySelector(`[data-a=${n}]`)!.addEventListener('click', f)
    a('sound', () => this.on.start(true, 1)); a('silent', () => this.on.start(false, 1)); a('act2', () => this.on.start(true, 2)); a('act3', () => this.on.start(true, 3)); a('act4', () => this.on.start(true, 4)); a('act5', () => this.on.start(true, 5)); a('extra', () => this.extra?.()); a('again', () => this.on.again()); a('next', () => this.on.next())
    a('mute', () => { mixer.muted = !mixer.muted; mixer.apply(); this.syncMute() })
    a('settings', () => this.togglePanel()); a('share', () => void this.share())
    this.invite.firstElementChild!.addEventListener('click', () => this.on.enter()); this.skip.addEventListener('click', () => this.on.skip()); this.caption.querySelector('button')!.addEventListener('click', () => this.on.back()); [...this.choice.children].forEach((b, i) => b.addEventListener('click', () => this.on.choose(i)))
    const reply = (v: string | null) => { const f = this.answer; this.answer = null; this.show(this.form, false); f?.(v) }; this.form.addEventListener('submit', e => { e.preventDefault(); reply(this.form.querySelector('input')!.value) }); this.form.querySelector('.plain')!.addEventListener('click', () => reply(null))
    const s = <T extends HTMLElement>(n: string) => this.panel.querySelector<T>(`[data-s=${n}]`)!, vol = s<HTMLInputElement>('volume'), vo = s<HTMLInputElement>('voices'), mo = s<HTMLInputElement>('motion'), qu = s<HTMLSelectElement>('quality')
    vol.value = String(mixer.volume); vol.oninput = () => { mixer.volume = +vol.value; if (mixer.muted && mixer.volume > 0) mixer.muted = false; mixer.apply(); this.syncMute() }
    vo.checked = mixer.voicesOn; vo.onchange = () => { mixer.voicesOn = vo.checked; mixer.apply() }
    mo.checked = reduced; mo.onchange = () => this.on.motion(mo.checked)
    qu.value = localStorage.getItem('noel.quality') ?? 'auto'; qu.onchange = () => { if (qu.value === 'auto') localStorage.removeItem('noel.quality'); else localStorage.setItem('noel.quality', qu.value); location.reload() }
    addEventListener('keydown', e => { if (e.key === 'Escape') { if (this.panel.classList.contains('on')) this.togglePanel(false); else this.on.back() } })
    this.root.querySelectorAll<HTMLElement>('[data-glass]').forEach(g => { const o = { el: g, hover: 0, a: 0, warm: g.dataset.glass === 'warm' ? 1 : 0 }; this.glassEls.push(o) }); this.syncMute()
  }
  private syncMute() { const b = this.bar.firstElementChild as HTMLElement, m = this.mixer.muted; b.innerHTML = m ? ICON.off : ICON.on; b.setAttribute('aria-label', m ? 'Activer le son' : 'Couper le son'); b.setAttribute('aria-pressed', String(m)) }
  private togglePanel(v = !this.panel.classList.contains('on')) { this.show(this.panel, v); this.bar.lastElementChild!.setAttribute('aria-expanded', String(v)) }
  private show(e: HTMLElement, v: boolean) { e.classList.toggle('on', v) }
  private async share() {
    const d = { title: 'The Dark Side of Christmas', text: 'Le sapin est vivant. Le Père Noël attendait un plombier.', url: location.href.split('?')[0] }, b = this.end.querySelector<HTMLElement>('[data-a=share]')!
    try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(d.url); b.textContent = 'Lien copié' } } catch (e) { if ((e as Error).name !== 'AbortError') b.textContent = d.url }
  }

  set(state: 'threshold' | 'film' | 'invite' | 'explore' | 'focus' | 'end' | 'cinema') {
    document.body.dataset.state = state; this.loader.hidden = true
    this.show(this.threshold, state === 'threshold'); this.show(this.invite, state === 'invite'); this.show(this.skip, state === 'film'); this.show(this.bar, state !== 'threshold' && state !== 'end')
    this.show(this.found, state === 'explore' || state === 'focus'); this.show(this.caption, state === 'focus'); if (state !== 'focus' && state !== 'cinema') this.choices(null); this.show(this.end, state === 'end'); if (state !== 'explore' && state !== 'focus') this.hint(''); if (state === 'end' || state === 'threshold') this.togglePanel(false)
    if (state === 'invite') (this.invite.firstElementChild as HTMLElement).focus({ preventScroll: true })
  }
  mark(i: number, title: string) { const b = this.found.children[i].firstElementChild!; b.classList.add('done'); b.setAttribute('aria-label', `${title} : revoir`) }
  /** The visitor's tally: glass baubles in the forest, brass gauges in the workshop. */
  setTokens(kind: 'orb' | 'gauge' | 'seal' | 'deer' | 'lamp', items: { name: string; color: string }[]) {
    const art = kind === 'orb' ? '<path d="M17 0v7" stroke="#8ea3c9" stroke-width="1.500"/><rect x="13" y="7" width="8" height="6" rx="1" fill="#c9983f"/><circle class="orb" cx="17" cy="28" r="15"/><path d="M8 24a10 10 0 0 1 6-7" stroke="#fff9" stroke-width="1.800" fill="none" stroke-linecap="round"/>'
      : kind === 'deer' ? '<path d="M13 21C5 19 3 12 5 4M5 11 1 8M21 21c8-2 10-9 8-17M29 11l4-3" fill="none" stroke="#c9a878" stroke-width="2.400" stroke-linecap="round"/><path d="M10 24 1 21q2 7 9 7M24 24l9-3q-2 7-9 7" fill="#7a5238"/><path d="M9 25q8-8 16 0l-2 13q-6 9-12 0z" fill="#8f6243"/><circle class="orb" cx="17" cy="38" r="6"/>'
      : kind === 'lamp' ? '<path d="M0 4q9 7 17 4t17-4" fill="none" stroke="#3b5a4c" stroke-width="2.400"/><path d="M12 7h10v9H12z" fill="#4d6b5b"/><path d="M12 10h10M12 13h10" stroke="#2c4437" stroke-width="1.200"/><path class="orb" d="M11 16h12q6 12-6 27-12-15-6-27z"/><path d="M13 20q-2 7 1 13" fill="none" stroke="#fff9" stroke-width="1.800" stroke-linecap="round"/>'
      : kind === 'seal' ? '<path d="M5 6h17l7 7v29H5z" fill="#b98a4c"/><path d="M22 6v7h7" fill="#8a6233"/><path d="M10 14h8M10 19h13" stroke="#5a3d1d" stroke-width="1.800"/><circle class="orb" cx="20" cy="33" r="9"/>'
      : '<path d="M12 46v-5h10v5" fill="none" stroke="#c9983f" stroke-width="3"/><circle class="orb" cx="17" cy="26" r="15"/><circle cx="17" cy="26" r="15" fill="none" stroke="#c9983f" stroke-width="3"/><path d="M8 31a10 10 0 1 1 18 0" fill="none" stroke="#fff8" stroke-width="1.300" stroke-dasharray="1.500 3.200"/><path class="needle" d="M17 26 9.500 31" stroke="#f4f5f8" stroke-width="2.200" stroke-linecap="round"/>'
    this.found.setAttribute('aria-label', { orb: 'Boules habitées', gauge: 'Pannes à réparer', seal: 'Dossiers à juger', deer: 'Rennes à réveiller', lamp: 'Étages à rallumer' }[kind]); this.found.dataset.kind = kind
    this.found.replaceChildren(...items.map((o, i) => { const li = el(`<li><button style="--c:${o.color}"><svg viewBox="0 0 34 46" aria-hidden="true">${art}</svg></button></li>`), b = li.firstElementChild as HTMLElement; b.dataset.name = o.name; b.addEventListener('click', () => this.on.orb(i)); return li })); this.unmark()
  }
  setInvite(t: string) { this.invite.firstElementChild!.textContent = t }
  /** Direct entries for the acts already reached. */
  unlock(act: number) { for (const n of [2, 3, 4, 5]) if (act >= n) this.root.querySelector<HTMLElement>(`[data-a=act${n}]`)!.hidden = false }
  /** Up to three glass buttons for a decision that matters. */
  choices(o: string[] | null) { if (o) [...this.choice.children].forEach((b, i) => { (b as HTMLElement).hidden = !o[i]; b.textContent = o[i] ?? '' }); this.show(this.choice, !!o) }
  /** The clerk's only question. Resolves to null when the visitor would rather not say. */
  ask(value: string) { const i = this.form.querySelector('input')!; i.value = value; this.show(this.form, true); setTimeout(() => i.focus({ preventScroll: true }), 60); return new Promise<string | null>(r => { this.answer = r }) }
  closeAsk() { this.answer = null; this.show(this.form, false) }
  /** What is written on 3D paper, said again for screen readers. */
  read(t: string) { this.reader.textContent = t }
  /** Subtitles and buttons step aside while a file is open in front of the lens. */
  side(on: boolean) { this.root.classList.toggle('aside', on) }
  /** The greeting, in letters as tall as the evening deserves. */
  banner(t: string | null) { if (t) this.bannerEl.textContent = t; this.show(this.bannerEl, !!t) }
  clearGlass(post: Post) { for (const p of post.final.uniforms.prop.value) p.y = 0 }
  hideBack() { this.show(this.caption, false) }
  /** A problem worth telling, on whichever screen is up. */
  notice(t: string) { const l = this.loader; l.hidden = false; l.textContent = t; setTimeout(() => { if (l.textContent === t) l.hidden = true }, 7000) }
  loading(text: string | null) { this.loader.hidden = text === null; if (text) this.loader.textContent = text }
  unmark() { [...this.found.children].forEach((li, i) => { const b = li.firstElementChild!; b.classList.remove('done'); b.setAttribute('aria-label', `${(b as HTMLElement).dataset.name ?? i + 1}, pas encore fait : donner un indice`) }) }
  setCaption(t: string, back = 'Reculer prudemment') { this.caption.querySelector('h2')!.textContent = t; this.caption.querySelector('button')!.textContent = back }
  get hintText() { return this.hintEl.classList.contains('on') ? this.hintEl.textContent : '' }
  hint(t: string, sec = 7) { clearTimeout(this.hintTimer); if (t) this.hintEl.textContent = t; this.show(this.hintEl, !!t); if (t) this.hintTimer = window.setTimeout(() => this.show(this.hintEl, false), sec * 1000) }
  report(r: { title: string; text: string; lines: string[]; next: string; /** Keeps the scene alive behind the last page. */ live?: boolean; extra?: { label: string; run: () => unknown } }) {
    document.body.classList.toggle('live', !!r.live); const x = this.end.querySelector<HTMLElement>('[data-a=extra]')!; x.hidden = !r.extra; x.textContent = r.extra?.label ?? ''; this.extra = r.extra?.run ?? null
    this.end.querySelector('h2')!.textContent = r.title; this.end.querySelector('p')!.textContent = r.text; this.end.querySelector('[data-a=next]')!.textContent = r.next
    this.end.querySelector('ul')!.replaceChildren(...r.lines.map(l => { const li = document.createElement('li'); li.textContent = l; return li })) }
  subtitle(id: LineId, duration: number) {
    this.clearSub(false); const l = dialogues.lines[id], v = dialogues.voices[l.who as keyof typeof dialogues.voices], b = document.createElement('b'); b.textContent = v.name; b.style.color = v.color
    this.sub.replaceChildren(b); for (const { word, at } of timeWords(l.text, duration * 0.94)) { const s = document.createElement('span'); s.textContent = word + ' '; this.sub.append(s); this.subTimers.push(window.setTimeout(() => s.classList.add('on'), at * 1000)) } this.show(this.sub, true)
  }
  clearSub(hide = true) { this.subTimers.forEach(clearTimeout); this.subTimers = []; if (hide) this.show(this.sub, false) }
  fatal(title: string, text: string) { document.body.classList.add('no-gl'); this.loader.hidden = true; const o = el('<section class="oops"><h2></h2><p></p></section>'); o.children[0].textContent = title; o.children[1].textContent = text; this.root.append(o) }

  /** Hands the position of every visible glass element to the shader. */
  syncGlass(post: Post, dt: number, mx: number, my: number) {
    const u = post.final.uniforms, H = innerHeight; let n = 0; u.light.value.set(-0.35 + mx * 0.8, 0.9 + my * 0.4)
    for (const g of this.glassEls) {
      const vis = parseFloat(getComputedStyle(g.el.closest('.fade')!).opacity); g.a = vis; g.hover = damp(g.hover, g.el.matches(':hover, :focus-visible') && g.el.tagName === 'BUTTON' ? 1 : 0, 9, dt)
      if (vis < 0.02 || n >= MAX_GLASS) continue; const r = g.el.getBoundingClientRect(); if (!r.width) continue
      u.rect.value[n].set(r.left + r.width / 2, H - r.top - r.height / 2, r.width / 2, r.height / 2); u.prop.value[n].set(Math.min(r.height / 2, 27), g.a, g.hover, g.warm * (0.35 + 0.3 * g.hover)); if (g.el.classList.contains('icon') || r.height > 60 && r.height < 90) u.prop.value[n].x = r.height / 2; n++
    }
    for (; n < MAX_GLASS; n++) u.prop.value[n].y = 0
  }
}

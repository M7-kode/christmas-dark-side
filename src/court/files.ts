import * as THREE from 'three'
import type { LineId } from '../audio/mixer'
import type { Exhibit } from '../story/dossier'
import { rng, smooth, U } from '../core/shared'
import { haloMaterial, std } from '../world/materials'

export interface Case { id: string; no: string; name: string; age: string; charge: string; ruling: string; art: string; ask: LineId; verdict: LineId; tab: string }
const K = (id: string, no: string, name: string, age: string, charge: string, ruling: string, tab: string): Case => ({ id, no, name, age, charge, ruling, art: id, ask: `tq_${id}` as LineId, verdict: `tv_${id}` as LineId, tab })
export const CASES: Case[] = [
  K('candy', '4 812', 'Léonie', '6 ans', 'A partagé ses bonbons.', 'Médaille. En chocolat.', '#164B38'),
  K('choco', '977', 'Tom', '8 ans', 'A mangé le chocolat avant le dîner.', 'Surveillance renforcée.', '#C62939'),
  K('homework', '31 406', 'Inès', '9 ans', 'Le chien a mangé ses devoirs. Elle n’a pas de chien.', 'Livrer un chien.', '#1c3566'),
  K('wake', '5 h 00', 'Hugo', '5 ans', 'A réveillé toute la maison à 5 heures.', 'Crime contre le sommeil.', '#C62939'),
  K('calendar', '24', 'Awa', '7 ans', 'A fini le calendrier de l’Avent en novembre.', 'Récidiviste. À engager.', '#F5C76A'),
  K('sulk', '20 113', 'Gérard', '54 ans', 'Dit qu’il ne veut rien. Puis boude.', 'Perpétuité, avec chaussettes.', '#1c3566'),
  K('granny', '2', 'Mamie Josette', '81 ans', 'Triche aux petits chevaux depuis toujours.', 'On ne touche pas à Mamie.', '#164B38'),
  K('wall', '606', 'Kofi', '4 ans', 'A écrit sa lettre au feutre. Sur le mur du salon.', 'Bien argumenté.', '#F5C76A'),
]

/** Children's drawings, drawn by the court artist, who is also a child. */
type Pen = (p: [number, number][], close?: boolean, fill?: string) => void
const ART: Record<string, (d: Pen, o: (x: number, y: number, r: number, fill?: string) => void) => void> = {
  candy: (d, o) => { for (const [x, y, c] of [[-55, -30, '#C62939'], [50, 25, '#8DEBFF'], [-20, 70, '#F5C76A']] as const) { o(x, y, 30, c); d([[x - 28, y], [x - 62, y - 22], [x - 60, y + 20]], true, c); d([[x + 28, y], [x + 62, y - 22], [x + 60, y + 20]], true, c) } },
  choco: d => { d([[-70, -90], [70, -90], [70, 40], [40, 55], [20, 30], [-10, 60], [-40, 35], [-70, 50]], true, '#6b3a1e'); d([[-24, -90], [-24, 40]]); d([[24, -90], [24, 35]]); d([[-70, -46], [70, -46]]); d([[-70, -2], [70, -2]]); d([[-80, 84], [80, 84]]) },
  homework: (d, o) => { d([[-90, -80], [0, -80], [0, 50], [-90, 50]], true, '#f4f5f8'); for (let i = 0; i < 4; i++) d([[-76, -56 + i * 26], [-18, -56 + i * 26]]); d([[0, -20], [-26, -8], [0, 6], [-22, 22], [0, 34]]); o(62, 10, 34, '#c08a55'); d([[34, -8], [20, 34], [40, 30]], true, '#7a4c2a'); d([[90, -8], [106, 32], [84, 30]], true, '#7a4c2a'); o(52, 4, 4, '#222'); o(74, 4, 4, '#222'); o(63, 22, 7, '#222'); d([[-100, 90], [100, 90]]) },
  wake: (d, o) => { o(0, 10, 66, '#f4f5f8'); o(-42, -66, 22, '#F5C76A'); o(42, -66, 22, '#F5C76A'); d([[0, 10], [-4, -38]]); d([[0, 10], [30, 28]]); d([[-46, 66], [-60, 92]]); d([[46, 66], [60, 92]]); for (const s of [-1, 1]) { d([[s * 84, -60], [s * 104, -76]]); d([[s * 92, -34], [s * 116, -38]]) } },
  calendar: (d, o) => { d([[-86, -80], [86, -80], [86, 84], [-86, 84]], true, '#164B38'); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = -64 + i * 43, y = -60 + j * 40; d([[x - 13, y - 13], [x + 13, y - 13], [x + 13, y + 13], [x - 13, y + 13]], true, '#2a1408'); d([[x + 13, y - 13], [x + 23, y - 19], [x + 23, y + 8], [x + 13, y + 13]], true, '#f4f5f8') } o(0, -96, 6, '#F5C76A') },
  sulk: (d, o) => { o(0, 0, 70, '#e2b39a'); o(-24, -14, 6, '#222'); o(24, -14, 6, '#222'); d([[-42, -34], [-12, -26]]); d([[42, -34], [12, -26]]); d([[-30, 38], [-10, 24], [12, 24], [32, 38]]); d([[-70, 92], [-40, 74], [40, 74], [70, 92]]) },
  granny: (d, o) => { d([[-60, -60], [40, -76], [58, 14], [-42, 30]], true, '#f4f5f8'); o(-30, -36, 8, '#222'); o(24, -44, 8, '#222'); o(0, -22, 8, '#222'); o(-20, 6, 8, '#222'); o(34, -4, 8, '#222'); d([[-20, 60], [0, 40], [20, 60], [14, 92], [-14, 92]], true, '#C62939'); o(0, 38, 13, '#C62939'); d([[60, 40], [90, 60], [60, 80]]) },
  wall: (d, o) => { d([[-100, -80], [100, -80]]); d([[-84, -52], [-50, -60], [-24, -48], [10, -58], [44, -46], [84, -56]]); d([[-84, -20], [-56, -28], [-22, -16], [20, -26], [70, -18]]); d([[-84, 12], [-46, 4], [-4, 14], [30, 6]]); o(64, 40, 22, '#F5C76A'); d([[64, 62], [64, 96]]); d([[64, 72], [40, 50]]); d([[64, 72], [92, 80]]); d([[34, 44], [24, 34], [44, 20], [50, 38]], true, '#C62939') },
  moon: (d, o) => { o(0, 0, 66, '#dfe6f2'); o(-20, -16, 13, '#aab6c9'); o(26, 20, 18, '#aab6c9'); o(10, -34, 8, '#aab6c9'); d([[0, -66], [6, -112]]); d([[-14, -104], [2, -116], [14, -100]]) },
  star: d => { d(Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 34 : 86; return [Math.cos(a) * r, Math.sin(a) * r] as [number, number] }), true, '#F5C76A') },
  tree: (d, o) => { d([[0, -100], [40, -40], [24, -40], [62, 20], [34, 20], [78, 76], [-78, 76], [-34, 20], [-62, 20], [-24, -40], [-40, -40]], true, '#164B38'); d([[-14, 76], [-14, 100], [14, 100], [14, 76]], true, '#6b3a1e'); o(-16, 34, 11, '#F5C76A'); o(18, 34, 11, '#F5C76A'); o(-15, 36, 4, '#222'); o(19, 36, 4, '#222'); d([[-20, 60], [0, 54], [20, 60]]) },
  finger: (d, o) => { o(-34, 0, 58, '#C62939'); o(-34, 0, 14, '#dba088'); d([[96, -14], [44, -12], [30, 0], [44, 12], [96, 16]], true, '#dba088') },
  halo: (d, o) => { o(0, 20, 54, '#f4f5f8'); o(-18, 12, 5, '#222'); o(18, 12, 5, '#222'); d([[-16, 40], [0, 44], [18, 36]]); d([[-46, -58], [0, -74], [46, -58], [0, -46]], true, '#F5C76A') },
  door: (d, o) => { d([[-48, -90], [48, -90], [48, 90], [-48, 90]], true, '#6b3a1e'); o(28, 6, 7, '#F5C76A'); d([[-100, 90], [100, 90]]) },
  gift: d => { d([[-66, -30], [66, -30], [66, 80], [-66, 80]], true, '#C62939'); d([[-12, -30], [12, -30], [12, 80], [-12, 80]], true, '#F5C76A'); d([[-66, -30], [-90, -70], [-20, -52]], true, '#C62939'); d([[66, -30], [94, -78], [20, -50]], true, '#C62939'); d([[-10, -44], [-4, -84]]); d([[10, -44], [22, -90]]) },
  clock: (d, o) => { ART.wake(d, o) },
  heart: d => { d([[0, 70], [-76, -6], [-66, -58], [-28, -70], [0, -40], [28, -70], [66, -58], [76, -6]], true, '#C62939') },
  gavel: d => { d([[-70, -60], [20, -84], [36, -30], [-54, -6]], true, '#7a2a1c'); d([[-8, -20], [10, -26], [50, 88], [30, 94]], true, '#F5C76A') },
  dice: (d, o) => { ART.granny(d, o) },
}
function sketch(x: CanvasRenderingContext2D, art: string, cx: number, cy: number, s: number) {
  const f = ART[art]; if (!f) return; const R = rng(art.length * 97 + art.charCodeAt(0)), j = () => (R() - 0.5) * 5
  x.save(); x.translate(cx, cy); x.scale(s, s); x.lineJoin = x.lineCap = 'round'; x.strokeStyle = '#2b2230'
  const d: Pen = (p, close, fill) => { for (let k = 0; k < 2; k++) { x.beginPath(); p.forEach(([a, b], i) => { if (i) x.lineTo(a + j(), b + j()); else x.moveTo(a + j(), b + j()) }); if (close) x.closePath(); if (fill && !k) { x.globalAlpha = 0.82; x.fillStyle = fill; x.fill(); x.globalAlpha = 1 } x.lineWidth = k ? 2 : 4; x.stroke() } }
  f(d, (a, b, r, fill) => d(Array.from({ length: 15 }, (_, i) => [a + Math.cos(i / 15 * 6.283) * r, b + Math.sin(i / 15 * 6.283) * r]), true, fill)); x.restore()
}
const TITLE = '"Grenze Gotisch Variable", serif', TEXT = '"Alegreya Sans", sans-serif'
/** Wraps, and returns the y below the last line. */
function wrap(x: CanvasRenderingContext2D, t: string, px: number, py: number, w: number, lh: number) { let l = ''; for (const word of t.split(' ')) { if (l && x.measureText(l + word).width > w) { x.fillText(l, px, py); l = ''; py += lh } l += word + ' ' } x.fillText(l, px, py); return py + lh }

/** The one folder that opens. Whatever file the visitor catches turns into this one, right in front of the lens. */
export class Reader {
  group = new THREE.Group(); k = 0; open = 0; tilt = 0; private left = new THREE.Group(); private x: CanvasRenderingContext2D; private t: THREE.CanvasTexture; private from = new THREE.Vector3(); private a = new THREE.Vector3(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private cover: THREE.MeshStandardMaterial; private W = 1536; private H = 1024; private seal: THREE.Mesh
  constructor() {
    const c = document.createElement('canvas'); c.width = this.W; c.height = this.H; this.x = c.getContext('2d')!; this.t = new THREE.CanvasTexture(c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 8
    const page = (u0: number) => { const g = new THREE.PlaneGeometry(1.2, 1.6), u = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < 4; i++) u.setX(i, u0 + u.getX(i) * 0.5); return g }, ink = new THREE.MeshBasicMaterial({ map: this.t, fog: false, color: '#e9dfcf' })
    this.cover = std({ color: '#b98a4c', roughness: 0.8, fog: false }, { rim: 0.4 }); const card = new THREE.BoxGeometry(1.26, 1.68, 0.02), R = new THREE.Group(), rp = new THREE.Mesh(page(0.5), ink), rc = new THREE.Mesh(card, this.cover), lp = new THREE.Mesh(page(0), ink), lc = new THREE.Mesh(card, this.cover)
    rc.position.set(0.63, 0, -0.015); rp.position.set(0.61, 0, 0.004); lc.position.set(-0.63, 0, -0.015); lp.position.set(-0.61, 0, 0.004); R.add(rc, rp); this.left.add(lc, lp); this.group.add(R, this.left)
    this.seal = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.04, 18).rotateX(Math.PI / 2), std({ color: '#C62939', roughness: 0.25, fog: false }, { rim: 0.5 })); this.seal.position.set(-1.1, 0, -0.045); this.left.add(this.seal); this.group.visible = false
  }
  private paper(tab: string) { const { x, W, H } = this; this.cover.color.set(tab).lerp(new THREE.Color('#b98a4c'), 0.62); x.fillStyle = '#efe5cd'; x.fillRect(0, 0, W, H); const R = rng(9); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(90,60,30,${R() * 0.05})`; x.fillRect(R() * W, R() * H, R() * 60, 1) } const g = x.createLinearGradient(W / 2 - 60, 0, W / 2 + 60, 0); g.addColorStop(0, '#0000'); g.addColorStop(0.5, '#3a200e66'); g.addColorStop(1, '#0000'); x.fillStyle = g; x.fillRect(W / 2 - 60, 0, 120, H); x.fillStyle = '#2b2230'; x.textAlign = 'left'; x.textBaseline = 'alphabetic' }
  private photo(art: string) { const { x } = this; x.save(); x.translate(384, 430); x.rotate(-0.04); x.fillStyle = '#fbf8f0'; x.shadowColor = '#0006'; x.shadowBlur = 20; x.fillRect(-270, -290, 540, 580); x.shadowBlur = 0; x.fillStyle = '#d6e2ea'; x.fillRect(-240, -260, 480, 440); sketch(x, art, 0, -40, 1.85); x.fillStyle = '#4a3a44'; x.font = `500 38px ${TEXT}`; x.textAlign = 'center'; x.fillText('Pièce à conviction', 0, 242); x.restore() }
  drawCase(c: Case) {
    this.paper(c.tab); this.photo(c.art); const { x } = this; x.font = `500 44px ${TEXT}`; x.fillStyle = '#7a5a44'; x.fillText(`Affaire n° ${c.no}`, 836, 120); x.fillStyle = '#2b2230'; x.font = `600 ${c.name.length > 9 ? 88 : 128}px ${TITLE}`; x.fillText(c.name, 830, 236); x.font = `500 50px ${TEXT}`; x.fillText(c.age, 836, 304); x.fillRect(836, 336, 600, 4); x.font = `500 66px ${TEXT}`; wrap(x, c.charge, 836, 424, 630, 74); this.t.needsUpdate = true }
  /** The visitor's stamp, then the judge's handwriting. */
  stamp(word: string, color: string, y = 800, size = 118) { const { x } = this; x.save(); x.translate(1130, y); x.rotate(-0.10); x.font = `600 ${size}px ${TITLE}`; x.textAlign = 'center'; const w = x.measureText(word).width / 2 + 34; x.globalAlpha = 0.88; x.strokeStyle = x.fillStyle = color; x.lineWidth = 9; x.strokeRect(-w, -size * 0.82, w * 2, size * 1.12); x.fillText(word, 0, 0); x.restore(); this.t.needsUpdate = true }
  ruling(t: string) { const { x } = this; x.fillStyle = '#A3101F'; x.font = `500 54px ${TITLE}`; x.save(); x.translate(836, 930); x.rotate(-0.02); x.fillText(t, 0, 0, 650); x.restore(); this.t.needsUpdate = true }
  drawVisitor(wrong: string, right: string) {
    this.paper('#C62939'); const { x } = this; x.fillStyle = '#7a5a44'; x.font = `500 44px ${TEXT}`; x.fillText('Affaire suivante', 92, 120); x.fillStyle = '#2b2230'; x.font = `600 120px ${TITLE}`; x.fillText(wrong, 86, 246, 610); if (wrong !== right) { const w = Math.min(610, x.measureText(wrong).width); x.strokeStyle = '#C62939'; x.lineWidth = 9; x.beginPath(); x.moveTo(78, 222); x.lineTo(96 + w, 200); x.stroke(); x.fillStyle = '#A3101F'; x.font = `500 72px ${TITLE}`; x.save(); x.translate(110, 334); x.rotate(-0.03); x.fillText(right, 0, 0, 560); x.restore() }
    x.save(); x.translate(384, 660); x.rotate(0.03); x.fillStyle = '#fbf8f0'; x.fillRect(-220, -270, 440, 540); x.fillStyle = '#26324a'; x.fillRect(-195, -245, 390, 400); x.fillStyle = '#101828'; x.beginPath(); x.arc(0, -70, 82, 0, 7); x.fill(); x.beginPath(); x.ellipse(0, 155, 150, 130, 0, Math.PI, 0); x.fill(); x.fillStyle = '#F5C76A'; x.font = `600 120px ${TITLE}`; x.textAlign = 'center'; x.fillText('?', 0, -30); x.fillStyle = '#4a3a44'; x.font = `500 36px ${TEXT}`; x.fillText('Photo prise de dos', 0, 215); x.restore(); this.t.needsUpdate = true }
  exhibit(i: number, e: Exhibit) { const { x } = this, y = 120 + i * 205; sketch(x, e.art, 900, y + 45, 0.62); x.fillStyle = '#2b2230'; x.textAlign = 'left'; x.font = `500 54px ${TEXT}`; wrap(x, e.text, 1000, y + 34, 470, 58); if (i < 3) { x.fillStyle = '#7a5a4466'; x.fillRect(836, y + 142, 610, 2) } this.t.needsUpdate = true }
  drawSanta() { this.paper('#F5C76A'); this.photo('tree'); const { x } = this; x.fillStyle = '#7a5a44'; x.font = `500 44px ${TEXT}`; x.fillText('Dossier n° 1', 836, 120); x.fillStyle = '#2b2230'; x.font = `600 112px ${TITLE}`; x.fillText('Noël, Père', 830, 232); x.fillRect(836, 270, 600, 4); x.font = `500 66px ${TEXT}`; const y = wrap(x, 'N’a pas dit merci au sapin.', 836, 360, 630, 74); x.fillStyle = '#A3101F'; x.font = `500 60px ${TITLE}`; x.fillText('Depuis 1822.', 836, y + 30); this.t.needsUpdate = true }
  /** Where the file leaves from; k then brings it to the lens. */
  catch(p: THREE.Vector3) { this.from.copy(p); this.k = 0; this.open = 0; this.group.visible = true }
  update(cam: THREE.PerspectiveCamera, tall: boolean) {
    if (!this.group.visible) return; const t = U.time.value, k = smooth(0, 1, this.k), s = tall ? 0.66 : 1.02
    this.a.set(tall ? 0 : -0.88, tall ? 0.20 : 0.06, -3.2).applyQuaternion(cam.quaternion).add(cam.position); this.group.position.lerpVectors(this.from, this.a, k); this.group.position.y += Math.sin(k * Math.PI) * 1.4
    this.q.setFromEuler(this.e.set(Math.sin(t * 0.9) * 0.025 + (1 - k) * 2.4, Math.sin(t * 0.7) * 0.05 + (tall ? 0 : 0.10) + (1 - k) * 5, this.tilt + Math.sin(t * 0.6) * 0.012)); this.group.quaternion.copy(cam.quaternion).multiply(this.q); this.group.scale.setScalar(s * (0.45 + 0.55 * k)); this.left.rotation.y = (1 - this.open) * 3.08
  }
}

/** Files worth catching: they fly lower, slower, and glow a little. */
export class Hero {
  group = new THREE.Group(); done = false; busy = false; private leaves: THREE.Mesh[] = []; private halo: THREE.Mesh; private r: number; private a: number; private y: number; private s: number
  constructor(i: number, n: number, color: string, readonly big = 1) {
    const card = std({ color: new THREE.Color(color).lerp(new THREE.Color('#7a5228'), 0.40), roughness: 0.8, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.2 }, { rim: 0.6 }), sheet = new THREE.MeshStandardMaterial({ color: '#cfc2a6', roughness: 0.9, side: THREE.DoubleSide, emissive: '#efe5cd', emissiveIntensity: 0.06 })
    for (const s of [-1, 1]) { const g = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.84, 0.015).translate(0.31, 0, 0), card); g.userData.s = s; this.leaves.push(g); this.group.add(g) } const p = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.76).translate(0.30, 0, 0), sheet); p.rotation.y = -Math.PI / 2; this.group.add(p)
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), haloMaterial('#7fdcff', 0.22, 2.0)); this.halo.scale.setScalar(1.25); this.group.add(this.halo); this.group.scale.setScalar(1.15 * big)
    this.r = 6.1 + (i % 3) * 0.55; this.a = i / n * 6.283; this.y = 3.0 + (i * 1.7 % 3.1); this.s = 0.085
  }
  /** Sweeps back and forth across the view instead of circling behind the visitor, where nobody could click it. */
  update(t: number, lift: number) {
    this.group.visible = !this.busy; const u = Math.sin(t * this.s + this.a), az = u * 1.12, low = this.y + Math.sin(t * 0.8 + this.a * 3) * 0.28, y = low + Math.max(0, 7.3 - low) * Math.exp(-((az / 0.24) ** 2)) + lift * 9; this.group.position.set(Math.sin(az) * this.r, y, -Math.cos(az) * this.r + 2.2); this.group.rotation.set(-0.35 + Math.sin(t * 0.7 + this.a) * 0.15, -az - Math.PI / 2 + Math.cos(t * this.s + this.a) * 0.5 + Math.PI / 2, Math.sin(t * 0.5 + this.a) * 0.2)
    const f = 0.55 + 0.4 * Math.sin(t * 5.2 + this.a * 5); this.leaves.forEach(l => { l.rotation.y = -Math.PI / 2 + l.userData.s * f }); (this.halo.material as THREE.ShaderMaterial).uniforms.k.value = this.done ? 0.05 : 0.20 + 0.06 * Math.sin(t * 2 + this.a)
  }
}

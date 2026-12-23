import * as THREE from 'three'
import { clamp, smooth } from '../core/shared'

const paper = () => {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d')!; x.fillStyle = '#7d1320'; x.fillRect(0, 0, 512, 512); x.fillStyle = '#96202c'; for (let i = -2; i < 6; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128 + 56, 0); x.lineTo(i * 128 + 312, 512); x.lineTo(i * 128 + 256, 512); x.fill() }
  x.strokeStyle = '#F5C76A'; x.lineWidth = 3; for (const [a, b] of [[128, 128], [384, 384], [384, 128], [128, 384]]) for (let k = 0; k < 6; k++) { const r = k * Math.PI / 3; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(r) * 34, b + Math.sin(r) * 34); x.stroke(); x.beginPath(); x.moveTo(a + Math.cos(r - 0.35) * 25, b + Math.sin(r - 0.35) * 25); x.lineTo(a + Math.cos(r) * 17, b + Math.sin(r) * 17); x.lineTo(a + Math.cos(r + 0.35) * 25, b + Math.sin(r + 0.35) * 25); x.stroke() }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t
}
const tag = () => {
  const c = document.createElement('canvas'); c.width = 640; c.height = 400; const x = c.getContext('2d')!; x.fillStyle = '#efe3c6'; x.beginPath(); x.moveTo(70, 10); x.lineTo(630, 10); x.lineTo(630, 390); x.lineTo(70, 390); x.lineTo(10, 330); x.lineTo(10, 70); x.fill(); x.fillStyle = '#2a1a14'; x.beginPath(); x.arc(54, 200, 16, 0, 7); x.fill()
  x.textAlign = 'left'; x.font = '600 58px "Grenze Gotisch Variable", serif'; x.fillText('Destinataire : toi', 100, 104); x.fillText('Contenu : toi', 100, 184); x.font = '500 38px "Alegreya Sans", sans-serif'; x.fillText('Livrer au tribunal. Ne pas nourrir.', 100, 256); x.save(); x.translate(440, 330); x.rotate(-0.14); x.strokeStyle = x.fillStyle = '#C62939'; x.lineWidth = 6; x.strokeRect(-150, -42, 300, 72); x.font = '600 56px "Grenze Gotisch Variable", serif'; x.textAlign = 'center'; x.fillText('CONVOQUÉ', 0, 14); x.restore()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

/** The visitor, seen from inside the parcel: four flaps fold shut in front of the lens, then ribbon, then a label. */
export class GiftWrap {
  group = new THREE.Group(); k = 0; label = false; private flaps: THREE.Mesh[] = []; private ribbons: THREE.Mesh[] = []; private tag: THREE.Mesh
  constructor() {
    const t = paper(), basic = (o: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({ ...o, depthTest: false, depthWrite: false, transparent: true, fog: false, side: THREE.DoubleSide })
    for (let i = 0; i < 4; i++) { const g = new THREE.PlaneGeometry(1, 1, 1, 1), s = [1, 0.8, 0.62, 0.9][i]; g.setAttribute('color', new THREE.Float32BufferAttribute([s, s, s, s, s, s, s * 0.55, s * 0.55, s * 0.55, s * 0.55, s * 0.55, s * 0.55], 3)); const m = new THREE.Mesh(g, basic({ map: t, vertexColors: true })); m.renderOrder = 900 + i; this.flaps.push(m); this.group.add(m) }
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), basic({ color: '#d9a545' })); m.renderOrder = 910 + i; this.ribbons.push(m); this.group.add(m) }
    this.tag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), basic({ map: tag() })); this.tag.renderOrder = 920; this.group.add(this.tag); this.group.visible = false; this.group.traverse(o => { o.frustumCulled = false })
  }
  update(cam: THREE.PerspectiveCamera) {
    this.group.visible = this.k > 0; if (!this.group.visible) { this.label = false; return }
    this.group.position.copy(cam.position); this.group.quaternion.copy(cam.quaternion); const h = Math.tan(cam.fov * Math.PI / 360) * 2, w = h * cam.aspect
    // left, right, top, bottom: each hinges at its edge of the frame
    this.flaps.forEach((m, i) => { const p = smooth(i * 0.17, i * 0.17 + 0.30, this.k), side = i < 2, s = i % 2 ? 1 : -1, L = (side ? w : h) * 0.62; m.rotation.set(0, 0, 0); m.scale.set(side ? h * 1.3 : w * 1.1, L, 1); if (side) { m.rotation.z = s * Math.PI / 2; m.position.set(s * (w / 2 + L * (0.5 - p * 1.0) + 0.04), 0, -1) } else m.position.set(0, -s * (h / 2 + L * (0.5 - p) + 0.04), -1); if (!side && s < 0) m.rotation.z = Math.PI; const uv = m.geometry.attributes.uv as THREE.BufferAttribute, U = m.scale.x * 1.5, Q = m.scale.y * 1.5; uv.setXY(0, 0, Q); uv.setXY(1, U, Q); uv.setXY(2, 0, 0); uv.setXY(3, U, 0); uv.needsUpdate = true })
    const r = clamp((this.k - 0.82) / 0.18), b = h * 0.13; this.ribbons[0].scale.set(w * 1.1 * r + 0.0001, b, 1); this.ribbons[1].scale.set(b, h * 1.1 * r + 0.0001, 1); this.ribbons.forEach(m => m.position.set(0, 0, -1)); const f = Math.min(h * 0.5, w * 0.5); this.tag.visible = this.label; this.tag.scale.setScalar(f); this.tag.position.set(0, h * 0.08, -1); this.tag.rotation.z = -0.06
  }
}

import type { Exhibit } from '../story/dossier'
const T = '"Grenze Gotisch Variable", serif', B = '"Alegreya Sans", sans-serif'
/** A souvenir drawn and saved on the visitor's own machine. */
export function certificate(name: string, list: Exhibit[], site: string) {
  const c = document.createElement('canvas'), W = c.width = 1080, H = c.height = 1350, x = c.getContext('2d')!; x.fillStyle = '#efe5cd'; x.fillRect(0, 0, W, H)
  x.strokeStyle = '#7d1320'; x.lineWidth = 10; x.strokeRect(42, 42, W - 84, H - 84); x.lineWidth = 2; x.strokeRect(60, 60, W - 120, H - 120); x.fillStyle = '#2b2230'; x.textAlign = 'center'
  x.font = `500 38px ${B}`; x.fillText('Tribunal de Noël, chambre des affaires louches', W / 2, 142); x.font = `600 104px ${T}`; x.fillText('Certificat', W / 2, 262); x.fillText('de sagesse relative', W / 2, 356, 900)
  x.font = `500 42px ${B}`; x.fillText('Le tribunal reconnaît que', W / 2, 446); x.fillStyle = '#A3101F'; x.font = `600 112px ${T}`; x.fillText(name || 'Inconnu', W / 2, 562, 880); x.fillStyle = '#2b2230'; x.font = `500 42px ${B}`; x.fillText('n’est ni sage, ni turbulent, attendu que l’accusé :', W / 2, 640)
  x.font = `500 48px ${B}`; list.forEach((e, i) => x.fillText(e.text, W / 2, 738 + i * 66, 900)); x.fillText('Peine prononcée : sauver Noël.', W / 2, 1042)
  x.save(); x.translate(760, 1160); x.rotate(-0.13); x.strokeStyle = x.fillStyle = '#C62939'; x.globalAlpha = 0.9; x.lineWidth = 10; x.strokeRect(-190, -76, 380, 126); x.font = `600 116px ${T}`; x.fillText('Utile', 0, 26); x.restore()
  x.textAlign = 'left'; x.font = `500 32px ${B}`; x.fillText('Le juge, au marteau', 110, 1140); x.font = `600 58px ${T}`; x.fillText('P. Noël', 110, 1204); x.textAlign = 'center'; x.font = `500 28px ${B}`; x.fillStyle = '#6a5548'; x.fillText(`${site} · un conte de Malick K7`, W / 2, 1268, 900); return c
}
export function download(c: HTMLCanvasElement, name = 'certificat-de-sagesse-relative.png') { return new Promise<boolean>(r => c.toBlob(b => { if (!b) return r(false); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); r(true) }, 'image/png')) }

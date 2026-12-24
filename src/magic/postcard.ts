const T = '"Grenze Gotisch Variable", serif', B = '"Alegreya Sans", sans-serif'
/** A picture of this very tree, signed by the management. Drawn and saved on the visitor's machine. */
export function postcard(photo: HTMLCanvasElement, name: string, site: string) {
  const c = document.createElement('canvas'), W = c.width = 1080, H = c.height = 1350, x = c.getContext('2d')!, P = 54, ph = 1010; x.fillStyle = '#efe5cd'; x.fillRect(0, 0, W, H); x.drawImage(photo, P, P, W - 2 * P, ph - P); x.strokeStyle = '#2b2230'; x.lineWidth = 2; x.strokeRect(P, P, W - 2 * P, ph - P)
  x.fillStyle = '#A3101F'; x.textAlign = 'left'; x.font = `600 104px ${T}`; x.fillText(name ? `Joyeux Noël, ${name}` : 'Joyeux Noël', P, 1132, W - 2 * P); x.fillStyle = '#2b2230'; x.font = `500 44px ${B}`; x.fillText('Et surtout, reste sage. Je surveille.', P, 1200, 700); x.font = `600 58px ${T}`; x.fillText('P. Noël', P, 1276)
  x.save(); x.translate(888, 1218); x.rotate(-0.12); x.strokeStyle = x.fillStyle = '#C62939'; x.lineWidth = 7; x.beginPath(); x.arc(0, 0, 84, 0, 7); x.stroke(); x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 70, 0, 7); x.stroke(); x.textAlign = 'center'; x.font = `600 46px ${T}`; x.fillText('Recraché', 0, 2, 126); x.font = `500 25px ${B}`; x.fillText(new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }), 0, 34); x.restore()
  x.textAlign = 'left'; x.fillStyle = '#6a5548'; x.font = `500 25px ${B}`; x.fillText(`${site} · un conte de Malick K7`, P, 1322, 760); return c
}

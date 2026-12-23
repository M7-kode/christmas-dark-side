// Visual check in a real Chrome: node tests/shots.mjs <outDir> [name,name] [w] [h]
import puppeteer from 'puppeteer-core'
const [out, only = '', w = '1280', h = '720', extra = ''] = process.argv.slice(2)
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, protocolTimeout: 90000, args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', `--window-size=${w},${h}`] })
const p = await b.newPage(); await p.setViewport({ width: +w, height: +h })
p.on('console', m => ['error', 'warn'].includes(m.type()) && console.log('[' + m.type() + ']', m.text().slice(0, 700))); p.on('pageerror', e => console.log('[pageerror]', e.message))
const t0 = Date.now(); await p.goto(`http://localhost:5199/?${extra}`, { waitUntil: 'domcontentloaded' })
await p.waitForFunction(() => document.body.dataset.state === 'threshold' || document.querySelector('.oops'), { timeout: 60000 })
console.log('ready', Date.now() - t0, 'ms', await p.evaluate(() => JSON.stringify({ gpu: noel.gpu, tier: noel.q.tier, scale: noel.gov.scale })))
const S = {
  threshold: () => { noel.rig.mode = 'flight'; noel.rig.u = 0 },
  trail: () => { noel.rig.mode = 'flight'; noel.rig.u = 0.3; noel.U.glow.value = 0.6 },
  trail2: () => { noel.rig.mode = 'flight'; noel.rig.u = 0.55; noel.U.glow.value = 0.6 },
  reveal: () => { noel.rig.mode = 'flight'; noel.rig.u = 1; noel.U.glow.value = 1 },
  santa: () => { const s = noel.stage.santa.group.position; noel.U.glow.value = 1; noel.stage.santa.mood = 'tired'; noel.rig.to({ pos: new noel.THREE.Vector3(s.x + 1.35, s.y + 3.05, s.z + 4.7), look: new noel.THREE.Vector3(s.x + .35, s.y + 2.85, s.z), fov: 32 }) },
  duo: () => { noel.stage.settle(); noel.U.glow.value = 1; const s = noel.stage.santa.group.position; noel.stage.pignon.mood = 'panic'; noel.stage.pignon.flail = 1; noel.rig.to({ pos: new noel.THREE.Vector3(s.x + 2.0, s.y + 2.35, s.z + 7), look: new noel.THREE.Vector3(s.x + 1.2, s.y + 2.0, s.z + .3), fov: 36 }) },
  invite: () => { noel.stage.settle(); noel.U.glow.value = 1; noel.U.eyes.value = 1; noel.U.maw.value = .3; noel.rig.to({ pos: new noel.THREE.Vector3(1.2, 5, 27), look: new noel.THREE.Vector3(0, 11.3, 0), fov: 56 }) },
  maw: () => { noel.U.maw.value = 1; noel.rig.to({ pos: new noel.THREE.Vector3(0, 2.9, 19), look: new noel.THREE.Vector3(0, 2.9, 0), fov: 48 }) },
  elf: () => { noel.U.glow.value = 1; noel.stage.peek(true); const p = noel.stage.vinaigrette.group.position; noel.rig.to({ pos: new noel.THREE.Vector3(p.x * 1.55, p.y + 1.2, p.z * 1.55 + 1), look: new noel.THREE.Vector3(p.x, p.y + .9, p.z), fov: 36 }) },
  props: () => { noel.rig.to({ pos: new noel.THREE.Vector3(5, 3, 21), look: new noel.THREE.Vector3(6.2, 1.4, 12), fov: 45 }) },
  ...Object.fromEntries([0, 1, 2, 3, 4].map(i => [`orb${i}`, new Function(`noel.U.glow.value = 1; noel.dir.state = 'focus'; const w = noel.stage.worlds[${i}]; noel.stage.worlds.forEach(x => { x.hover.value = 0; x.found = false }); w.hover.value = 1; w.found = true; noel.dir.focused = ${i}; noel.rig.to({ pos: w.center.clone().addScaledVector(w.out, 4.2).add(new noel.THREE.Vector3(0, .42, 0)), look: w.center.clone().add(new noel.THREE.Vector3(0, -.12, 0)), fov: 36 })`)])),
}
for (const n of only ? only.split(',') : Object.keys(S)) {
  await p.evaluate(s => { document.getElementById('ui').style.opacity = s ? '' : '0' }, n === 'threshold'); await p.evaluate(S[n]); await p.evaluate(() => { noel.rig.snap(); for (let i = 0; i < 24; i++) noel.frame(0.05) }); await new Promise(r => setTimeout(r, 500))
  await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 86 }); console.log('shot', n)
}
console.log(await p.evaluate(async () => { const t = performance.now(); let n = 0; await new Promise(r => { const f = () => { if (++n > 40) r(); else requestAnimationFrame(f) }; requestAnimationFrame(f) }); const i = noel.renderer.info.render; return JSON.stringify({ ms: ((performance.now() - t) / 40).toFixed(1), scale: noel.gov.scale.toFixed(2), calls: i.calls, tris: i.triangles }) }))
await b.close()

// Frame time per quality tier at a fixed render scale: node tests/perf.mjs
import puppeteer from 'puppeteer-core'
for (const q of process.argv[2]?.split(',') ?? ['low', 'medium', 'high']) {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 })
  await p.goto(`http://localhost:5199/?qualite=${q}`, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => document.body.dataset.state === 'threshold', { timeout: 40000 })
  console.log(q, await p.evaluate(async () => { const o = {}; const go = async (n, f) => { f(); noel.rig.snap(); await new Promise(r => setTimeout(r, 5000)); const t = performance.now(); let k = 0; await new Promise(r => { const g = () => ++k > 60 ? r() : requestAnimationFrame(g); requestAnimationFrame(g) }); o[n] = `${((performance.now() - t) / 60).toFixed(1)}ms @${noel.gov.scale.toFixed(2)} ${noel.renderer.info.render.calls}calls ${(noel.renderer.info.render.triangles / 1e3) | 0}k` }
    await go('trail', () => { noel.rig.mode = 'flight'; noel.rig.u = 0.4 }); await go('tree', () => { noel.rig.mode = 'orbit'; noel.rig.aim(0, 8) }); return JSON.stringify(o) })); await b.close()
}

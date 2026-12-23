// Plays the whole act with real clicks: node tests/play.mjs <outDir> [w] [h] [mobile]
import puppeteer from 'puppeteer-core'
const [out, w = '1280', h = '720', mobile] = process.argv.slice(2), sleep = ms => new Promise(r => setTimeout(r, ms))
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true, args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--mute-audio'] })
const p = await b.newPage(); await p.setViewport({ width: +w, height: +h, isMobile: !!mobile, hasTouch: !!mobile, deviceScaleFactor: 1 })
const errs = []; p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 300))); p.on('pageerror', e => errs.push(e.message)); p.on('requestfailed', r => errs.push('404 ' + r.url()))
const state = () => p.evaluate(() => document.body.dataset.state), until = (s, t = 60000) => p.waitForFunction(s => document.body.dataset.state === s, { timeout: t }, s), pic = n => p.screenshot({ path: `${out}/p-${n}.jpg`, type: 'jpeg', quality: 84 })
const ok = (n, v) => console.log(v ? 'ok  ' : 'FAIL', n), sub = () => p.evaluate(() => document.querySelector('.sub.on')?.textContent?.trim() ?? '')
/** Real pointer click on the projected position of a 3D hotspot. */
const hit = async id => { const q = await p.evaluate(id => { const s = noel.stage.spots.find(s => s.id === id); if (id === 'star') s.p.copy(noel.stage.starWorld()); const v = s.p.clone().project(noel.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z] }, id); if (q[0] < 0 || q[1] < 0 || q[0] > w || q[1] > h) return ok(`${id} on screen ${q}`, false); mobile ? await p.touchscreen.tap(q[0], q[1]) : await p.mouse.click(q[0], q[1]) }
const aim = async (az, y) => { await p.evaluate((a, y) => noel.rig.aim(a, y), az, y); await sleep(2200) }
await p.goto('http://localhost:5199/', { waitUntil: 'domcontentloaded' }); await until('threshold'); await sleep(1200); await pic('0-threshold')
await p.click('[data-a=sound]'); await until('film'); await sleep(4000); await pic('1-trail')
if (!mobile && process.env.FULL) { for (const t of [10, 20, 27, 33, 40, 47, 54]) { await sleep(6500); await pic(`film-${t}`); console.log('    ', t, await sub()) } await until('invite', 60000) } else { await p.click('.skip'); await until('invite') }
ok('invite', true); if (process.env.FULL) { await sleep(1000); await pic('film-end'); console.log('errors', errs, 'audio ratés', await p.evaluate(() => noel.mixer.failed)); await b.close(); process.exit() } await sleep(1200); await pic('2-invite'); await p.click('.invite button'); await until('explore'); ok('explore', true); await sleep(2500); await pic('3-explore'); ok('line: ' + await sub(), !!(await sub()))
const ids = await p.evaluate(() => noel.stage.worlds.map(w => [Math.atan2(w.center.x, w.center.z), w.center.y]))
const part = process.env.PART // 1: pokes and secrets, 2: globes and ending, unset: both
if (part !== '2') {
await aim(0, 13); await hit('eye0'); await sleep(200); ok('eye reacts', await p.evaluate(() => noel.U.shake.value > 0.1))
await aim(0.35, 4.4); await hit('elf'); await sleep(900); ok('elf: ' + await sub(), /télétravaille/.test(await sub())); await pic('4-elf')
if (!mobile) { for (let i = 0; i < 8; i++) await p.mouse.move(i % 2 ? 300 : 900, 300, { steps: 2 }); await sleep(300); ok('shake', await p.evaluate(() => noel.dir.stats.shakes === 1)) }
await aim(0.25, 24); await hit('star'); await sleep(2900); await pic('5-star'); await sleep(1600); ok('blackout', await p.evaluate(() => noel.U.glow.value < 0.1)); await pic('6-blackout'); await sleep(5500); ok('power back', await p.evaluate(() => noel.U.glow.value > 0.9))
await aim(mobile ? -0.02 : -0.2, 14); for (let i = 0; i < 3; i++) { await hit('moon'); await sleep(600) } await sleep(14500); await pic('7-moon'); ok('cardboard moon', await p.evaluate(() => noel.stage.moon.card.visible))
}
if (part === '1') { console.log('errors:', JSON.stringify(errs)); await b.close(); process.exit() }
for (let i = 0; i < 5; i++) { await aim(ids[i][0], ids[i][1]); await hit('world' + i); await sleep(900); const s = await state(); ok(`world ${i} ${s}`, s === 'focus'); await sleep(1700); if (i < 4) { if (i === 1) await pic('8-focus'); await p.click('.caption button'); await sleep(300); ok('back', await state() === 'explore') } }
await p.waitForFunction(() => document.body.dataset.state === 'explore', { timeout: 15000 }); await sleep(3500); await pic('9-all'); ok('maw opened', await p.evaluate(() => noel.U.maw.value > 0.8)); await hit('maw'); await until('end', 15000); await sleep(1200); ok('end', true); await pic('10-end')
console.log(await p.evaluate(() => [...document.querySelectorAll('.end li')].map(l => l.textContent).join(' | ')))
if (process.env.NEXT) { const t = Date.now(); await p.click('[data-a=next]'); await p.waitForFunction(() => noel.w && noel.dir.scene === noel.w.scene && document.body.dataset.state === 'film', { timeout: 30000 }); ok(`workshop opens from the end screen in ${Date.now() - t} ms`, await p.evaluate(() => noel.stage.santa.group.parent === noel.w.scene)); await sleep(5000); await pic('11-bridge'); console.log('errors:', JSON.stringify(errs)); await b.close(); process.exit() }
await p.click('[data-a=again]'); await until('film'); ok('restart', true); console.log('errors:', JSON.stringify(errs)); await b.close()

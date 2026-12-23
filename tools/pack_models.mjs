// Scans -> as light as they can travel: node tools/pack_models.mjs <in.glb dir> <out dir> <dir holding node_modules>
// Needs @gltf-transform/{core,extensions,functions}, meshoptimizer and sharp (not project dependencies: this runs once per new model).
import { createRequire } from 'node:module'; import { readdirSync, statSync } from 'node:fs'; import { join, resolve } from 'node:path'; import { pathToFileURL } from 'node:url'
const [src, dst, mods] = process.argv.slice(2).map(p => resolve(p)), rq = createRequire(join(mods, 'x.js')), get = async n => import(pathToFileURL(rq.resolve(n)))
const { NodeIO } = await get('@gltf-transform/core'), { ALL_EXTENSIONS } = await get('@gltf-transform/extensions'), F = await get('@gltf-transform/functions'), { MeshoptEncoder, MeshoptDecoder } = await get('meshoptimizer'), sharp = rq('sharp')
await MeshoptEncoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }); let a = 0, b = 0
/** Texture size by how close the camera ever gets. */
const BIG = new Set(['wooden_lantern_01', 'wooden_crate_02', 'SchoolDesk_01', 'tree_stump_01', 'garden_gnome', 'rubber_duck_toy', 'alarm_clock_01', 'cardboard_box_01'])
for (const f of readdirSync(src).filter(f => f.endsWith('.glb'))) {
  const n = f.slice(0, -4), d = await io.read(join(src, f)), s = BIG.has(n) ? 512 : 320
  await d.transform(F.dedup(), F.prune(), F.weld(), F.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [s, s], quality: 74, slots: /^(?!normal)/ }), F.textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [s, s], quality: 80, slots: /^normal/ }), F.meshopt({ encoder: MeshoptEncoder, level: 'high' }))
  await io.write(join(dst, f), d); const x = statSync(join(src, f)).size, y = statSync(join(dst, f)).size; a += x; b += y; console.log(n.padEnd(30), (x / 1e3 | 0) + 'k ->', (y / 1e3 | 0) + 'k')
}
console.log((a / 1e6).toFixed(2), '->', (b / 1e6).toFixed(2), 'MB')

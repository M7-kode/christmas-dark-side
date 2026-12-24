import { existsSync, readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import dialogues from '../src/story/dialogues.json'
import { guessTier, Governor } from '../src/core/quality'
import { damp, rng } from '../src/core/shared'
import { EYES, GLOBES, globeCenter, radius, surface } from '../src/tree/shape'
import { fitFov } from '../src/story/camera'
import { ball, sculpt } from '../src/characters/sculpt'
import { groundY, trailX } from '../src/world/terrain'
import { itemPose, U_END, U_IN, U_OUT } from '../src/workshop/line'
import { HOLE, station, wallR } from '../src/workshop/room'

import { CATCH, LEGS, REACH, slots } from '../src/disaster/flight'
import { STOREYS, touchTree, TUNE, Veil } from '../src/magic/veil'
import { rampY, snowY } from '../src/disaster/runway'

describe('veil', () => {
  const sweep = (v: Veil, r: number) => { for (let y = 1; y < 27; y += r * 0.9) for (let x = -11; x <= 11; x += r * 0.4) v.brush(x, y, r) }
  it('starts dark, and only counts the tree', () => { const v = new Veil(); expect(v.progress).toBe(0); expect(v.brush(-12.5, 28, 1)).toBeGreaterThan(0); expect(v.progress).toBe(0) })
  it('can be finished by a hand or by four storeys of keyboard', () => {
    const v = new Veil(); sweep(v, 2.4); expect(v.progress).toBeGreaterThan(0.86)
    const k = new Veil(); STOREYS.forEach((y, i) => { for (let x = -1; x <= 1; x += 0.02) for (const dy of [-1.7, 1.7]) k.brush(x * (11 - i * 2.2), y + dy, 3.1) }); expect(k.progress).toBeGreaterThan(0.86) })
  it('never loses light, and spreads to the end', () => { const v = new Veil(); v.brush(0, 12, 3); const a = v.progress; v.brush(0, 12, 3, 0.2); expect(v.progress).toBe(a); let n = 0; while (!v.spread(0.016) && n++ < 500); expect(v.progress).toBe(1) })
  it('finds the tree under a finger', () => { const ray = (x: number, y: number) => new THREE.Ray(new THREE.Vector3(1.2, 5, 27), new THREE.Vector3(x - 1.2, y - 5, -27).normalize()); expect(touchTree(ray(0, 12))).not.toBeNull(); expect(touchTree(ray(26, 20))).toBeNull() })
  it('sings eleven notes', () => { expect(TUNE).toHaveLength(11) })
})
describe('flight', () => {
  it('puts every gift within reach, one side after the other', () => { const L = slots(14); expect(L).toHaveLength(14); L.forEach((s, i) => { expect(Math.abs(s.x)).toBeLessThanOrEqual(REACH.x); expect(Math.abs(s.y)).toBeLessThanOrEqual(REACH.y); expect(Math.sign(s.x)).toBe(i % 2 ? 1 : -1); if (i) expect(s.u).toBeGreaterThan(L[i - 1].u) }) })
  it('needs some steering: nobody catches everything by doing nothing', () => { expect(slots(14).filter(s => Math.hypot(s.x, s.y) < CATCH).length).toBeLessThan(9) })
  it('ends inside the mouth of the tree', () => { const p = LEGS.fall.getPointAt(1); expect(Math.abs(p.x)).toBeLessThan(0.5); expect(p.z).toBeLessThan(8); expect(p.y).toBeLessThan(5) })
  it('has a flat pad and a rising ramp', () => { expect(rampY(3)).toBeCloseTo(rampY(8)); expect(rampY(26)).toBeGreaterThan(rampY(15) + 3); expect(Math.abs(snowY(0, 0))).toBeLessThan(0.3) })
})
describe('quality', () => {
  it('picks a tier from the GPU name', () => {
    expect(guessTier('ANGLE (Intel(R) HD Graphics 4600)', 4, 8, false)).toBe('low')
    expect(guessTier('NVIDIA GeForce RTX 4070', 16, 32, false)).toBe('high')
    expect(guessTier('Apple GPU', 6, 4, true)).toBe('medium')
    expect(guessTier('Mali-G52', 8, 4, true)).toBe('mini')
    expect(guessTier('Adreno (TM) 610', 8, 4, true)).toBe('mini')
    expect(guessTier('Adreno (TM) 660', 8, 8, true)).toBe('low')
    expect(guessTier('Mali-G715', 8, 8, true)).toBe('low')
  })
  it('lowers resolution when slow, never below the floor, and ignores hitches', () => {
    const g = new Governor(0.5, 1); for (let i = 0; i < 600; i++) g.tick(0.030 + 0.05 * g.scale * g.scale); expect(g.scale).toBe(0.5)
    const c = new Governor(0.5, 1); for (let i = 0; i < 900; i++) c.tick(0.05); expect(c.scale).toBe(1) // slow for another reason: stay sharp
    const h = new Governor(0.5, 1); h.tick(3); expect(h.scale).toBe(1)
    for (let i = 0; i < 4000; i++) g.tick(0.016); expect(g.scale).toBe(1)
  })
})
describe('motion', () => {
  it('damping is frame-rate independent', () => { let a = 0, b = 0; for (let i = 0; i < 30; i++) a = damp(a, 1, 3, 1 / 30); for (let i = 0; i < 120; i++) b = damp(b, 1, 3, 1 / 120); expect(a).toBeCloseTo(b, 6) })
  it('widens the lens on portrait phones only', () => { expect(fitFov(40, 1.78)).toBe(40); expect(fitFov(40, 0.46)).toBeGreaterThan(55) })
  it('is deterministic', () => { expect(rng(5)()).toBe(rng(5)()) })
})
describe('set', () => {
  it('keeps globes apart from the eyes and from each other', () => {
    const c = GLOBES.map((_, i) => globeCenter(i)); c.forEach((a, i) => { c.forEach((b, j) => { if (i < j) expect(a.distanceTo(b)).toBeGreaterThan(2.6) }); EYES.forEach(e => expect(a.distanceTo(surface(e.t, e.a))).toBeGreaterThan(2.3)) })
  })
  it('narrows towards the tip', () => { expect(radius(0.05)).toBeGreaterThan(radius(0.5)); expect(radius(0.5)).toBeGreaterThan(radius(0.95)) })
  it('leaves the trail walkable', () => { for (let z = 26; z < 110; z += 2) expect(Math.abs(groundY(trailX(z), z) - groundY(trailX(z + 2), z + 2))).toBeLessThan(1.4) })
  it('sculpts a closed sphere with outward normals', () => {
    const g = sculpt(ball(0, 0, 0, 1), [-1.4, -1.4, -1.4], [1.4, 1.4, 1.4], 24), p = g.attributes.position, n = g.attributes.normal, ix = g.index!, edges = new Map<string, number>()
    for (let i = 0; i < p.count; i++) { expect(Math.hypot(p.getX(i), p.getY(i), p.getZ(i))).toBeCloseTo(1, 1); expect(p.getX(i) * n.getX(i) + p.getY(i) * n.getY(i) + p.getZ(i) * n.getZ(i)).toBeGreaterThan(0.9) }
    for (let i = 0; i < ix.count; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const k = [ix.getX(i + a), ix.getX(i + b)].sort((x, y) => x - y).join(); edges.set(k, (edges.get(k) ?? 0) + 1) }
    expect([...edges.values()].every(v => v === 2)).toBe(true)
  })
})
describe('script', () => {
  it('every line has a known speaker and fits a subtitle', () => { for (const [k, l] of Object.entries(dialogues.lines)) { expect(Object.keys(dialogues.voices), k).toContain(l.who); expect(l.text.length, k).toBeLessThan(100) } })
})
describe('workshop', () => {
  it('settles instead of oscillating: a raise never costs enough to trigger a drop', () => { expect(22 * 1.06 ** 2).toBeLessThan(27) })
  it('keeps the belt in order and feeds the pit', () => {
    expect(U_IN).toBeLessThan(U_OUT); expect(U_OUT).toBeLessThan(U_END); const a = new THREE.Vector3(), b = new THREE.Vector3()
    for (let u = 0.02; u < U_END - 0.01; u += 0.004) { itemPose(u, a); itemPose(u + 0.004, b); expect(a.distanceTo(b), `jump at ${u}`).toBeLessThan(u < 0.06 ? 1.4 : 0.6); expect(Math.hypot(a.x, a.z), `through the wall at ${u}`).toBeLessThan(wallR(Math.atan2(a.x, -a.z), Math.max(0, a.y))) }
    itemPose(0.999, b); expect(Math.hypot(b.x - HOLE.x, b.z - HOLE.z)).toBeLessThan(1.6)
  })
  it('stations face the visitor', () => { for (const az of [-1.2, 0, 0.83]) { const g = station(az, 8), f = new THREE.Vector3(0, 0, 1).applyEuler(g.rotation); expect(f.dot(g.position.clone().normalize())).toBeCloseTo(-1, 5) } })
  it('every line has its recording and lip envelope, and every line used exists', () => {
    for (const k of Object.keys(dialogues.lines)) expect(existsSync(`public/audio/voice/${k}.mp3`), k).toBe(true)
    for (const m of readFileSync('src/workshop/director.ts', 'utf8').matchAll(/'([wcdkoerbvlxp]_[a-z0-9]+)'/g)) expect(Object.keys(dialogues.lines)).toContain(m[1])
  })
})

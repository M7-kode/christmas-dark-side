import { describe, expect, it } from 'vitest'
import { cleanName, exhibits, mangle } from '../src/story/dossier'
const full = { name: 'Malick', act1: { shakes: 7, star: 1, moon: 1, pokes: 6, hidden: 0, worlds: 5 }, act2: { parcels: 41, hiccup: 1, pokes: 4 } }, none = { name: '', act1: null, act2: null }
describe('dossier', () => {
  it('always reads exactly four exhibits, even for a stranger', () => { for (const d of [full, none]) for (const h of [0, 9, 14, 23]) for (const s of [{ kind: 3, harsh: 0 }, { kind: 0, harsh: 3 }, { kind: 1, harsh: 2 }]) { const e = exhibits(d as never, h, s); expect(e).toHaveLength(4); for (const x of e) { expect(x.text.length).toBeGreaterThan(3); expect(x.line).toMatch(/^t[abcd]_/) } } })
  it('tells night from day', () => expect(exhibits(none as never, 23, { kind: 1, harsh: 2 })[2].line).not.toBe(exhibits(none as never, 14, { kind: 1, harsh: 2 })[2].line))
  it('bounds the name', () => { expect(cleanName('  Malick  ')).toBe('Malick'); expect(cleanName('x'.repeat(90)).length).toBeLessThanOrEqual(18); expect(cleanName('   ')).toBe('') })
  it('never spells a name right', () => { for (const n of ['Malick', 'Awa', 'Tom', 'Zoé', 'Jean-Paul', 'Li', 'X']) expect(mangle(n)).not.toBe(n) })
})

import type { LineId } from '../audio/mixer'

/** What the visitor really did, kept in their own browser and nowhere else. */
export interface Dossier { name: string; act1: { shakes: number; star: number; moon: number; pokes: number; hidden: number; worlds: number } | null; act2: { parcels: number; hiccup: number; pokes: number } | null; act4?: { gifts: number; thanks: boolean } | null }
const KEY = 'noel.dossier', EMPTY: Dossier = { name: '', act1: null, act2: null }
export function readDossier(): Dossier { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return { ...EMPTY } } }
export function record(p: Partial<Dossier>) { try { localStorage.setItem(KEY, JSON.stringify({ ...readDossier(), ...p })) } catch { /* private mode: the court will improvise */ } }

export const cleanName = (s: string) => [...s.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim()].slice(0, 18).join('')
/** Étiquette writes the name down. Two neighbouring letters always change places; the initial survives, so the victim can recognise themselves. */
export function mangle(name: string) {
  const c = [...cleanName(name)]; if (c.length < 3) return c.join('') + 'ouille'
  for (let i = Math.max(1, Math.floor(c.length / 2) - 1); i < c.length - 1; i++) if (c[i].toLowerCase() !== c[i + 1].toLowerCase() && c[i] !== ' ' && c[i + 1] !== ' ') { [c[i], c[i + 1]] = [c[i + 1], c[i]]; return c.join('') }
  return c.join('') + 'ette'
}

export interface Exhibit { line: LineId; text: string; art: string }
const X = (line: LineId, text: string, art: string): Exhibit => ({ line, text, art })
/** Four charges, each backed by something that happened. Pure, so it can be tested. */
export function exhibits(d: Dossier, hour: number, verdicts: { kind: number; harsh: number }): Exhibit[] {
  const a = d.act1, b = d.act2, L: Exhibit[] = []
  L.push(!a ? X('ta_absent', 'Entré sans passer par la forêt.', 'door') : a.moon ? X('ta_moon', 'A décroché la lune.', 'moon') : a.star ? X('ta_star', 'A touché l’étoile.', 'star') : a.shakes ? X('ta_shake', 'A secoué un arbre à jeun.', 'tree') : a.pokes ? X('ta_poke', 'A tapoté le Père Noël.', 'finger') : X('ta_calm', 'N’a rien touché. Suspect.', 'halo'))
  L.push(!b ? X('tb_absent', 'A grillé la file de l’atelier.', 'door') : b.hiccup ? X('tb_hiccup', 'A donné le hoquet à un arbre.', 'tree') : b.parcels ? X('tb_parcels', 'A éventré des cadeaux.', 'gift') : X('tb_elves', 'A déballé trois lutins.', 'gift'))
  L.push(hour >= 22 || hour < 6 ? X('tc_night', `Debout à ${hour} h. Ne dort pas.`, 'clock') : X('tc_day', `Venu à ${hour} h, en plein jour.`, 'clock'))
  L.push(!verdicts.harsh ? X('td_soft', 'A acquitté tout le monde.', 'heart') : !verdicts.kind ? X('td_hard', 'A condamné tout le monde.', 'gavel') : X('td_mixed', 'A jugé au hasard.', 'dice'))
  return L
}

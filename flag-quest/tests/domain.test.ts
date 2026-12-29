import { describe, expect, it } from 'vitest'
import { geoArea } from 'd3-geo'
import { BY_ID, CONTENT, CONTINENTS, GROUPS, LOOKALIKES, PLAYABLE, countriesOf, ofThe, the } from '../src/domain/countries'
import { WORLD, EUROPE_GEO, distanceTo, judgeLocation, shape } from '../src/domain/geo'
import { matchName } from '../src/domain/text'
import { LADDER, flagMastered, newSkill, review, startReviews, statusOf } from '../src/domain/srs'
import { MODES, buildGame, buildLesson, buildReview, aheadList, buildTest, isOpen, skipToProof, toCollect, dueList, options, unlockedGroups } from '../src/domain/questions'
import { advance, applyAnswer, closeSession, initialState, isOver, merge } from '../src/domain/progress'
import type { Ex, Outcome, State } from '../src/domain/types'
import fs from 'node:fs'

describe('données', () => {
  it('195 pays répartis en six continents', () => {
    expect(CONTINENTS.map(c => countriesOf(c.id).length)).toEqual([45, 47, 54, 23, 12, 14])
  })
  it('toute l’Europe a fiche, drapeau, forme et population datée', () => {
    expect(new Set(PLAYABLE)).toEqual(new Set(countriesOf('europe').map(c => c.id)))
    expect(PLAYABLE.length).toBe(45)
    for (const id of PLAYABLE) {
      expect(CONTENT[id], id).toBeTruthy(); expect(shape(id), id).toBeTruthy()
      expect(fs.existsSync(`src/data/flags/${id}.svg`), id).toBe(true)
      expect(BY_ID[id].pop, id).toBeGreaterThan(0); expect(BY_ID[id].popYear).toBeGreaterThan(2000)
    }
  })
  it('groupes et familles ne citent que des pays connus, frontières réciproques', () => {
    for (const id of [...GROUPS.flatMap(g => g.ids), ...LOOKALIKES.flat()]) expect(PLAYABLE).toContain(id)
    for (const a of PLAYABLE) for (const b of BY_ID[a].borders) expect(BY_ID[b].borders, `${b}/${a}`).toContain(a)
  })
  it('polygones orientés correctement', () => { for (const f of [...WORLD, ...EUROPE_GEO]) expect(geoArea(f), f.properties.id).toBeLessThan(3) })
  it('articles', () => {
    expect([the('FRA'), the('ESP'), the('NLD'), the('CYP'), the('VAT'), the('PRT'), ofThe('GBR'), ofThe('NLD')]).toEqual(['la France', 'l’Espagne', 'les Pays-Bas', 'Chypre', 'la Cité du Vatican', 'le Portugal', 'du Royaume-Uni', 'des Pays-Bas'])
  })
})
describe('localisation', () => {
  const caps: Record<string, [number, number]> = { FRA: [2.35, 48.85], DEU: [13.4, 52.52], PRT: [-9.1, 38.75], CHE: [7.45, 46.95], UKR: [30.5, 50.45], RUS: [37.6, 55.75], CYP: [33.3, 35.1], ISL: [-21.8, 64.1], VAT: [12.453, 41.903], MCO: [7.42, 43.74], SMR: [12.45, 43.94], AND: [1.52, 42.5], LIE: [9.52, 47.14], MLT: [14.4, 35.88] }
  for (const [id, p] of Object.entries(caps)) it(`capitale de ${id}`, () => expect(judgeLocation(id, ...p).ok).toBe(true))
  it('refuse le pays voisin et dit où aller', () => {
    const r = judgeLocation('FRA', -3.7, 40.4)
    expect(r.ok).toBe(false); expect(r.hit).toBe('ESP'); expect(r.km).toBeGreaterThan(250); expect(r.km).toBeLessThan(400); expect(r.direction).toMatch(/nord/)
  })
  it('accepte la mer Égée pour la Grèce, pas Bruxelles pour les Pays-Bas', () => {
    expect(judgeLocation('GRC', 25.2, 37.6).ok).toBe(true); expect(judgeLocation('NLD', 4.35, 50.85).ok).toBe(false)
  })
  it('distance plausible Londres → France', () => { const d = distanceTo('FRA', -0.12, 51.5).km; expect(d).toBeGreaterThan(100); expect(d).toBeLessThan(160) })
})
describe('saisie libre', () => {
  it('tolère accents, articles, fautes et variantes', () => {
    expect(matchName('belgique', 'BEL')).toBe('exact'); expect(matchName("L'Islande", 'ISL')).toBe('exact'); expect(matchName('pays bas', 'NLD')).toBe('exact')
    expect(matchName('Hollande', 'NLD')).toBe('exact'); expect(matchName('République tchèque', 'CZE')).toBe('exact'); expect(matchName('Alemagne', 'DEU')).toBe('typo'); expect(matchName('Lichtenstein', 'LIE')).toBe('typo')
  })
  it('ne confond pas Irlande/Islande ni Slovaquie/Slovénie', () => {
    expect(matchName('Irlande', 'ISL')).toBe('no'); expect(matchName('Slovaquie', 'SVN')).toBe('no'); expect(matchName('Slovénie', 'SVK')).toBe('no'); expect(matchName('', 'FRA')).toBe('no')
  })
})
describe('répétition espacée', () => {
  it('suit J+1, 3, 7, 14, 30 puis s’allonge', () => {
    let s = startReviews(newSkill(), 100); const got = [s.interval]
    for (let i = 0; i < 5; i++) { s = review(s, 'good', s.due!); got.push(s.interval) }
    expect(got.slice(0, 5)).toEqual(LADDER); expect(got[5]).toBe(75)
  })
  it('un échec ramène à demain, une réponse fragile espace moins', () => {
    let s = startReviews(newSkill(), 0); for (let i = 0; i < 3; i++) s = review(s, 'good', s.due!)
    const good = review(s, 'good', 50), hard = review(s, 'hard', 50), fail = review(s, 'fail', 50)
    expect(hard.interval).toBeLessThan(good.interval); expect(fail.due).toBe(51); expect(fail.step).toBe(1); expect(fail.delayed).toBe(0)
  })
})
const OK: Outcome = { ok: true, quality: 'good' }, KO: Outcome = { ok: false, quality: 'fail' }
const ses = (s: State, kind: 'lesson' | 'review' | 'game' | 'test', items: Ex[]): State => ({ ...s, session: { kind, title: '', items, i: 0, right: 0, total: 0, xp: 0, misses: [], pending: {} } })
const play = (s: State, day: number, f: (e: Ex) => Outcome) => { let g = 0; while (!isOver(s.session!) && g++ < 400) { const e = s.session!.items[s.session!.i]; s = advance(applyAnswer(s, e, f(e), 2000, day * 864e5 + g, day)) } expect(g).toBeLessThan(400); return closeSession(s, day * 864e5) }
describe('parcours complet', () => {
  it('découverte → … → révision J+1 → collection, puis perte de maîtrise sans perdre le pays', () => {
    let s = play(ses(initialState(), 'lesson', buildLesson(initialState(), ['FRA', 'ESP'])), 10, () => OK)
    expect(s.countries.FRA.flag.due).toBe(11); expect(s.countries.FRA.collectedAt).toBeNull(); expect(statusOf(s.countries.FRA)).toBe('reviser')
    expect(dueList(s, 10)).toHaveLength(0)
    const due = dueList(s, 11); expect(due).toHaveLength(4)
    s = play(ses(s, 'review', buildReview(due)), 11, () => OK)
    expect(s.countries.FRA.collectedAt).toBeTruthy(); expect(statusOf(s.countries.FRA)).toBe('collectionne'); expect(s.unlocks).toEqual(expect.arrayContaining(['FRA', 'ESP']))
    expect(s.countries.FRA.flag.due).toBe(14); expect(s.badges.plante).toBeTruthy()
    s = play(ses(s, 'review', buildReview(dueList(s, 14).filter(d => d.id === 'FRA'))), 14, e => e.retry ? OK : KO)
    expect(statusOf(s.countries.FRA)).toBe('reviser'); expect(s.countries.FRA.collectedAt).toBeTruthy(); expect(s.countries.FRA.flag.due).toBe(15); expect(flagMastered(s.countries.FRA.flag)).toBe(false)
    expect(statusOf(s.countries.ESP)).toBe('collectionne')
  })
  it('connaître le drapeau ne suffit pas', () => {
    let s = play(ses(initialState(), 'lesson', buildLesson(initialState(), ['ITA'])), 1, () => OK)
    s = play(ses(s, 'review', buildReview(dueList(s, 2).filter(d => d.kind === 'flag'))), 2, () => OK)
    expect(flagMastered(s.countries.ITA.flag)).toBe(true); expect(s.countries.ITA.collectedAt).toBeNull()
  })
  it('une erreur revient dans la leçon', () => {
    const seen = new Set<string>()
    const s = play(ses(initialState(), 'lesson', buildLesson(initialState(), ['ITA', 'FRA', 'DEU'])), 1, e => { const k = e.target + e.type; if (e.type === 'discover' || seen.has(k)) return OK; seen.add(k); return KO })
    expect(s.countries.ITA.flag.learned && s.countries.ITA.geo.learned).toBe(true)
  })
  it('le groupe suivant s’ouvre à 7 pays sur 10', () => {
    let s = initialState(); expect(unlockedGroups(s)).toBe(1)
    s = play(ses(s, 'lesson', buildLesson(s, GROUPS[0].ids.slice(0, 7))), 1, () => OK); expect(unlockedGroups(s)).toBe(2)
  })
  it('collectionne le jour même par une révision anticipée, sans gonfler les intervalles', () => {
    let s = play(ses(initialState(), 'lesson', buildLesson(initialState(), ['FRA'])), 10, () => OK)
    expect(toCollect(s)).toEqual(['FRA']); const due = s.countries.FRA.flag.due
    s = play(ses(s, 'review', buildReview(aheadList(s, 10))), 10, () => OK)
    expect(s.countries.FRA.collectedAt).toBeTruthy(); expect(s.countries.FRA.flag.due).toBe(due)
  })
  it('test de niveau : valide les pays connus, laisse les autres, ouvre les groupes', () => {
    const miss = ['BEL', 'CHE']
    let s = initialState(); s = ses(s, 'test', buildTest(s)); s.session!.adaptive = true
    s = play(s, 5, e => miss.includes(e.target) ? KO : OK)
    expect(Object.values(s.countries).filter(c => c.collectedAt)).toHaveLength(43); expect(s.unlocks).toHaveLength(0); expect(isOpen(s, 4)).toBe(true)
    for (const id of miss) expect(statusOf(s.countries[id])).toBe('decouvrir')
    expect(dueList(s, 11)).toHaveLength(0); expect(dueList(s, 12)).toHaveLength(86)
  })
  it('le test s’arrête après un groupe raté', () => {
    let s = initialState(); s = ses(s, 'test', buildTest(s)); s.session!.adaptive = true
    s = play(s, 5, e => GROUPS[0].ids.includes(e.target) ? OK : KO); expect(s.answers).toHaveLength(18)
  })
  it('« je le connais déjà » : deux preuves suffisent, un échec remet le parcours', () => {
    const run = (f: (e: Ex) => Outcome) => { const it0 = buildLesson(initialState(), ['ITA']); const s = ses(initialState(), 'lesson', skipToProof(it0, 0, 'ITA')); return play(s, 1, f) }
    const a = run(() => OK); expect(a.countries.ITA.collectedAt).toBeTruthy(); expect(a.answers).toHaveLength(2)
    const b = run(e => e.proof ? KO : OK); expect(b.countries.ITA.collectedAt).toBeNull(); expect(b.countries.ITA.flag.learned && b.countries.ITA.geo.learned).toBe(true)
  })
  it('chaque bonne réponse en jeu rapporte des XP, sans plafond quotidien', () => {
    const e: Ex = { uid: 'a', type: 'qcm', target: 'FRA', options: ['FRA'] }
    let s = play(ses(initialState(), 'game', [e, { ...e, uid: 'b' }]), 1, () => OK); expect(s.xp).toBe(8)
  })
  it('fusion de deux appareils', () => {
    const a = play(ses(initialState(), 'lesson', buildLesson(initialState(), ['ITA'])), 1, () => OK), b = play(ses(initialState(), 'lesson', buildLesson(initialState(), ['FRA'])), 2, () => OK)
    const m = merge(a, b); expect(Object.keys(m.countries).sort()).toEqual(['FRA', 'ITA'])
  })
})
describe('questions', () => {
  it('quatre options distinctes avec la bonne réponse', () => { for (const id of PLAYABLE) for (const h of [0, 1, 3]) { const o = options(id, GROUPS[0].ids, h); expect(new Set(o).size).toBe(4); expect(o).toContain(id) } })
  it('tous les modes produisent des questions à chaque niveau', () => { for (const m of MODES) for (const l of m.levels) { const g = buildGame(initialState(), m, l); expect(g.length, m.id).toBe(m.time ? 1 : m.count); for (const e of g) expect(e.target, m.id + l).toBeTruthy() } })
})

import type { InstrumentSpec, P } from '../types';
import { paint, wood } from '../style';

const metal = paint('#e8eaec', 'chrome');
const gold = paint('#e2b659', 'chrome');
const DOTS = [3, 5, 7, 9, 12, 15, 17];

// Moitiés droites, du cordier vers le talon.
const DREAD: P[] = [[0, -208], [60, -206], [128, -190], [178, -148], [198, -88], [190, -24], [160, 36], [139, 88], [138, 134], [146, 186], [147, 232], [128, 270], [80, 286], [0, 288]];
const FOLK: P[] = [[0, -196], [58, -194], [126, -176], [174, -132], [191, -76], [180, -14], [146, 42], [121, 92], [121, 140], [136, 190], [141, 232], [122, 270], [72, 286], [0, 288]];
const JUMBO: P[] = [[0, -228], [66, -226], [146, -204], [198, -152], [216, -86], [202, -16], [160, 44], [126, 92], [124, 138], [144, 190], [155, 236], [136, 278], [80, 294], [0, 296]];
const CLASSIC: P[] = [[0, -166], [56, -164], [122, -148], [170, -106], [186, -50], [176, 10], [144, 66], [119, 118], [117, 166], [132, 218], [140, 260], [124, 300], [76, 322], [0, 326]];
const UKE: P[] = [[0, -118], [34, -117], [72, -106], [98, -78], [105, -42], [97, -6], [78, 30], [66, 62], [67, 92], [76, 122], [76, 146], [62, 164], [34, 171], [0, 172]];
const GUARD = (dx: number): P[] => [[46, 98], [34, 70], [44, 34], [78, 10], [112 + dx, 22], [120 + dx, 56], [104 + dx, 92], [94 + dx, 128], [80, 142], [62, 132], [54, 112]];

const folkDefaults = {
  binding: paint('#f3e7c8', 'gloss'), neck: wood('mahogany', 'satin'), fretboard: wood('rosewood', 'satin'),
  frets: paint('#dfe1e2', 'chrome'), inlays: paint('#f2ead8', 'pearl'), nut: paint('#f3ecd9', 'satin'),
  bridge: wood('rosewood', 'satin'), pins: paint('#f3ecd9', 'satin'), rosette: paint('#2b2522', 'gloss'),
  tuners: metal, 'tuner-buttons': metal, hardware: metal, strings: paint('#c99b5e', 'brushed'),
};
const guitarNeck = { nut: 43.5, end: 56, depth: 18, join: 286 };

export const ACOUSTICS: InstrumentSpec[] = [
  {
    id: 'rivage', name: 'Rivage', category: 'acoustic', shape: 'Folk, format OM',
    description: 'Taille marquée et caisse équilibrée. La table claire se prête aux illustrations posées autour de la rosace.',
    facts: [['Diapason', '645 mm'], ['Frettes', '20'], ['Jonction', '14e case'], ['Cordes', '6 acier']],
    source: { type: 'parametric', build: {
      scale: 645, strings: 6, frets: 20,
      body: { kind: 'hollow', outline: FOLK, mirror: true, thickness: 105, heelThickness: 86, edge: 1.2, binding: true, soundhole: { y: 148, r: 50 } },
      neck: guitarNeck, board: { thickness: 6.5, radius: 400, inlay: 'dots', markers: DOTS },
      head: { shape: 'crown', angle: 14, size: 1.02 }, bridge: 'pin', bridgeSpacing: 54, pickups: [],
      pickguard: GUARD(-8), knobs: [], jack: 'none', gauge: [0.6, 1.5],
    } },
    defaults: { ...folkDefaults, top: wood('spruce', 'gloss'), body: wood('rosewood', 'gloss'), headstock: wood('rosewood', 'gloss'), pickguard: paint('#5a1f12', 'gloss') },
  },
  {
    id: 'veillee', name: 'Veillée', category: 'acoustic', shape: 'Dreadnought',
    description: 'Épaules larges et grande table : la plus grande surface de création parmi les acoustiques.',
    facts: [['Diapason', '645 mm'], ['Frettes', '20'], ['Jonction', '14e case'], ['Cordes', '6 acier']],
    source: { type: 'parametric', build: {
      scale: 645, strings: 6, frets: 20,
      body: { kind: 'hollow', outline: DREAD, mirror: true, thickness: 122, heelThickness: 100, edge: 1.2, binding: true, soundhole: { y: 148, r: 50 } },
      neck: guitarNeck, board: { thickness: 6.5, radius: 400, inlay: 'dots', markers: DOTS },
      head: { shape: 'crown', angle: 14, size: 1.02 }, bridge: 'pin', bridgeSpacing: 54, pickups: [],
      pickguard: GUARD(0), knobs: [], jack: 'none', gauge: [0.6, 1.5],
    } },
    defaults: { ...folkDefaults, binding: paint('#17181a', 'gloss'), top: wood('cedar', 'satin'), body: wood('mahogany', 'satin'), headstock: wood('mahogany', 'satin'), pickguard: paint('#17181a', 'gloss') },
  },
  {
    id: 'cavale', name: 'Cavale', category: 'acoustic', shape: 'Jumbo',
    description: 'Hanches très rondes et taille serrée. Un format de scène, spectaculaire en noir laqué et accastillage doré.',
    facts: [['Diapason', '645 mm'], ['Frettes', '20'], ['Jonction', '14e case'], ['Cordes', '6 acier']],
    source: { type: 'parametric', build: {
      scale: 645, strings: 6, frets: 20,
      body: { kind: 'hollow', outline: JUMBO, mirror: true, thickness: 124, heelThickness: 100, edge: 1.2, binding: true, soundhole: { y: 150, r: 51 } },
      neck: { ...guitarNeck, join: 292 }, board: { thickness: 6.5, radius: 400, inlay: 'blocks', markers: [1, ...DOTS] },
      head: { shape: 'crown', angle: 14, size: 1.08 }, bridge: 'pin', bridgeSpacing: 54, pickups: [],
      pickguard: GUARD(4), knobs: [], jack: 'none', gauge: [0.6, 1.5],
    } },
    defaults: { ...folkDefaults, top: paint('#131315', 'gloss'), body: paint('#131315', 'gloss'), headstock: paint('#131315', 'gloss'), pickguard: paint('#ece8dc', 'pearl'), rosette: paint('#e2b659', 'metallic'), tuners: gold, 'tuner-buttons': gold, hardware: gold },
  },
];

export const CLASSICALS: InstrumentSpec[] = [
  {
    id: 'serenade', name: 'Sérénade', category: 'classical', shape: 'Classique à cordes nylon',
    description: 'Touche large et plate, tête ajourée et chevalet à cordes nouées. Sans pickguard, toute la table reste libre pour un visuel.',
    facts: [['Diapason', '650 mm'], ['Frettes', '19'], ['Jonction', '12e case'], ['Cordes', '6 nylon']],
    source: { type: 'parametric', build: {
      scale: 650, strings: 6, frets: 19,
      body: { kind: 'hollow', outline: CLASSIC, mirror: true, thickness: 98, heelThickness: 90, edge: 1.2, binding: true, soundhole: { y: 172, r: 43 } },
      neck: { nut: 52, end: 63, depth: 18, join: 324 }, board: { thickness: 6.5, radius: 0, inlay: 'none', markers: [] },
      head: { shape: 'slotted', angle: 14, size: 1 }, bridge: 'tie', bridgeSpacing: 59, pickups: [], knobs: [], jack: 'none', gauge: [0.8, 1.3],
    } },
    defaults: {
      top: wood('spruce', 'gloss'), body: wood('rosewood', 'gloss'), binding: wood('mahogany', 'gloss'), rosette: paint('#8a3a22', 'gloss'),
      neck: wood('cedar', 'satin'), headstock: wood('rosewood', 'gloss'), fretboard: wood('ebony', 'satin'), frets: paint('#dfe1e2', 'chrome'),
      nut: paint('#f3ecd9', 'satin'), bridge: wood('rosewood', 'satin'), tuners: gold, 'tuner-buttons': paint('#efe9da', 'pearl'),
      strings: paint('#e8e3d4', 'gloss'), hardware: gold,
    },
  },
];

export const UKULELES: InstrumentSpec[] = [
  {
    id: 'lagon', name: 'Lagon', category: 'ukulele', shape: 'Ukulélé concert',
    description: 'Quatre cordes et un petit format très graphique. Parfait pour des motifs répétés et des couleurs vives.',
    facts: [['Diapason', '380 mm'], ['Frettes', '18'], ['Jonction', '14e case'], ['Cordes', '4 nylon']],
    source: { type: 'parametric', build: {
      scale: 380, strings: 4, frets: 18,
      body: { kind: 'hollow', outline: UKE, mirror: true, thickness: 68, heelThickness: 60, edge: 1, binding: true, soundhole: { y: 84, r: 29 } },
      neck: { nut: 36, end: 44, depth: 15, join: 170 }, board: { thickness: 4.5, radius: 0, inlay: 'dots', markers: [5, 7, 10, 12, 15] },
      head: { shape: 'crown', angle: 12, size: 0.78 }, bridge: 'tie', bridgeSpacing: 42, pickups: [], knobs: [], jack: 'none', gauge: [0.7, 1],
    } },
    defaults: {
      top: wood('koa', 'gloss'), body: wood('koa', 'gloss'), binding: paint('#f3e7c8', 'gloss'), rosette: paint('#f2ead8', 'pearl'),
      neck: wood('mahogany', 'satin'), headstock: wood('koa', 'gloss'), fretboard: wood('rosewood', 'satin'), frets: paint('#dfe1e2', 'chrome'),
      inlays: paint('#f2ead8', 'pearl'), nut: paint('#f3ecd9', 'satin'), bridge: wood('rosewood', 'satin'), tuners: metal,
      'tuner-buttons': paint('#efe9da', 'pearl'), strings: paint('#efeee9', 'gloss'), hardware: metal,
    },
  },
];

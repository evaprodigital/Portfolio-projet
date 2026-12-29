import type { InstrumentSpec, P } from '../types';
import { paint, pattern, wood } from '../style';

const DOTS = [3, 5, 7, 9, 12, 15, 17, 19, 21];
const metal = paint('#e8eaec', 'chrome');
const common = {
  frets: paint('#dfe1e2', 'chrome'),
  poles: metal, tuners: metal, bridge: metal, hardware: metal,
  strings: paint('#d9dadb', 'brushed'),
  nut: paint('#f3ecd9', 'satin'),
};

const S_BODY: P[] = [
  [0, -136], [80, -131], [136, -97], [159, -40], [148, 16], [120, 62], [108, 104], [114, 150], [126, 196],
  [134, 240], [128, 268], [110, 268], [92, 238], [72, 208], [52, 194], [36, 204], [28, 232], [0, 242], [-28, 241], [-44, 234],
  [-62, 244], [-82, 276], [-102, 316], [-122, 328], [-138, 306], [-138, 252], [-124, 190], [-110, 138], [-106, 96], [-116, 54],
  [-142, 8], [-157, -44], [-138, -97], [-80, -131],
];
const S_GUARD: P[] = [
  [26, 230], [42, 192], [64, 188], [88, 212], [106, 240], [117, 234], [110, 180], [97, 128], [100, 84], [120, 44],
  [130, 6], [122, -38], [100, -62], [80, -48], [60, -20], [46, 18], [10, 22], [-40, 22], [-62, 40], [-70, 80],
  [-76, 130], [-90, 180], [-100, 226], [-90, 244], [-62, 230], [-28, 230],
];
const T_BODY: P[] = [
  [0, -130], [84, -126], [142, -92], [160, -32], [146, 30], [118, 80], [112, 124], [126, 170], [134, 212], [120, 246],
  [96, 250], [74, 226], [54, 208], [36, 214], [28, 238], [0, 246], [-30, 246], [-60, 256], [-98, 268], [-130, 252],
  [-140, 212], [-130, 166], [-114, 122], [-118, 78], [-145, 28], [-160, -32], [-143, -92], [-84, -126],
];
const T_GUARD: P[] = [
  [26, 234], [42, 202], [62, 200], [88, 222], [108, 216], [112, 180], [100, 130], [104, 84], [62, 58], [0, 56], [-60, 58],
  [-96, 76], [-102, 120], [-114, 170], [-112, 218], [-82, 232], [-28, 234],
];
const L_BODY: P[] = [
  [0, -148], [78, -144], [142, -112], [166, -52], [152, 12], [120, 62], [108, 106], [118, 150], [132, 188], [132, 222],
  [114, 238], [92, 226], [72, 202], [52, 190], [36, 198], [28, 232], [0, 252], [-30, 258], [-64, 280], [-104, 276],
  [-134, 244], [-138, 196], [-122, 148], [-108, 106], [-120, 62], [-152, 12], [-166, -52], [-142, -112], [-78, -144],
];
const L_GUARD: P[] = [[34, 168], [34, 46], [52, 30], [74, 34], [84, 60], [80, 100], [84, 140], [70, 172], [50, 182]];
const G_BODY: P[] = [
  [0, -140], [72, -138], [136, -116], [164, -66], [152, -8], [118, 42], [104, 84], [112, 130], [132, 178], [148, 222],
  [142, 244], [122, 238], [96, 204], [66, 184], [38, 190], [28, 214], [0, 220], [-28, 214], [-38, 194], [-66, 190],
  [-98, 212], [-126, 250], [-148, 258], [-154, 234], [-136, 182], [-114, 130], [-105, 84], [-118, 42], [-152, -8],
  [-164, -66], [-136, -116], [-72, -138],
];
const G_GUARD: P[] = [
  [28, 178], [64, 166], [92, 178], [110, 200], [114, 180], [94, 128], [88, 84], [92, 40], [70, 22], [0, 18], [-60, 22],
  [-82, 46], [-84, 86], [-92, 130], [-110, 176], [-116, 206], [-96, 188], [-62, 172], [-28, 178],
];
const O_BODY: P[] = [
  [-10, -150], [76, -152], [146, -124], [174, -62], [162, 6], [132, 62], [124, 110], [138, 160], [150, 206], [146, 248],
  [124, 260], [100, 240], [76, 212], [52, 202], [36, 212], [28, 238], [0, 244], [-28, 243], [-48, 244], [-70, 262],
  [-98, 290], [-126, 290], [-146, 252], [-146, 200], [-130, 150], [-118, 104], [-124, 56], [-152, 4], [-170, -54],
  [-152, -108], [-90, -140],
];
const O_GUARD: P[] = [
  [26, 232], [44, 198], [72, 198], [100, 224], [122, 238], [134, 220], [126, 170], [112, 118], [118, 66], [142, 20],
  [146, -26], [124, -70], [92, -80], [70, -56], [56, -20], [44, 20], [0, 24], [-48, 22], [-84, 40], [-92, 84], [-92, 128],
  [-112, 180], [-122, 226], [-104, 246], [-74, 230], [-28, 232],
];

export const ELECTRICS: InstrumentSpec[] = [
  {
    id: 'solstice', name: 'Solstice', category: 'electric', shape: 'Double échancrure, type Strat',
    description: 'Corps galbé à deux cornes, trois micros simples et vibrato. La plus polyvalente pour tester des visuels : le pickguard offre une deuxième grande surface.',
    facts: [['Diapason', '648 mm'], ['Frettes', '22'], ['Micros', '3 simples'], ['Chevalet', 'Vibrato']],
    source: { type: 'parametric', build: {
      scale: 648, strings: 6, frets: 22,
      body: { kind: 'solid', outline: S_BODY, thickness: 44, edge: 11, contour: true },
      neck: { nut: 42.5, end: 56.5, depth: 17, join: 236 },
      board: { thickness: 6, radius: 240, inlay: 'dots', markers: DOTS },
      head: { shape: 'inline', angle: 0, size: 1 },
      bridge: 'tremolo', bridgeSpacing: 52.5,
      pickups: [{ type: 'single', y: 42, angle: 10 }, { type: 'single', y: 98 }, { type: 'single', y: 154 }],
      pickguard: S_GUARD, knobs: [[84, 10], [99, -22], [110, -52]].map(([x, y]) => [x - 4, y + 4]) as P[],
      switch: [94, 58], jack: 'side', gauge: [0.6, 1.4],
    } },
    defaults: {
      ...common,
      body: paint('#8fcdbb', 'gloss'), pickguard: paint('#f4efe2', 'satin'),
      neck: wood('maple', 'satin'), headstock: wood('maple', 'satin'), fretboard: wood('rosewood', 'satin'),
      inlays: paint('#f2ead8', 'pearl'), pickups: paint('#f7f2e6', 'satin'), knobs: paint('#f7f2e6', 'satin'),
      'tuner-buttons': metal,
    },
  },
  {
    id: 'telegraphe', name: 'Télégraphe', category: 'electric', shape: 'Simple échancrure, type Tele',
    description: 'Planche de bois franche, bords nets et plaque de chevalet. Sa grande face plane est idéale pour une illustration pleine surface.',
    facts: [['Diapason', '648 mm'], ['Frettes', '22'], ['Micros', '2 simples'], ['Chevalet', 'Plaque fixe']],
    source: { type: 'parametric', build: {
      scale: 648, strings: 6, frets: 22,
      body: { kind: 'solid', outline: T_BODY, thickness: 44, edge: 4 },
      neck: { nut: 42.5, end: 56.5, depth: 18, join: 238 },
      board: { thickness: 6, radius: 240, inlay: 'dots', markers: DOTS },
      head: { shape: 'inline', angle: 0, size: 0.94 },
      bridge: 'plate', bridgeSpacing: 54,
      pickups: [{ type: 'single', y: 30, angle: 13 }, { type: 'single', y: 150, poles: 'hidden' }],
      pickguard: T_GUARD, knobs: [[104, 8], [108, -30]], switch: [100, 46], jack: 'side', gauge: [0.6, 1.4],
    } },
    defaults: {
      ...common,
      body: wood('ash', 'gloss', '#e9a23b', 0.55), pickguard: paint('#17181a', 'satin'),
      neck: wood('maple', 'gloss'), headstock: wood('maple', 'gloss'), fretboard: wood('maple', 'gloss'),
      inlays: paint('#17181a', 'matte'), pickups: paint('#1a1a1c', 'satin'), knobs: metal, 'tuner-buttons': metal,
    },
  },
  {
    id: 'comete', name: 'Comète', category: 'electric', shape: 'Simple échancrure bombée, type Les Paul',
    description: 'Table galbée bordée de filets, deux doubles bobinages et tête à trois mécaniques par côté. Le relief met en valeur les finitions nacrées et pailletées.',
    facts: [['Diapason', '628 mm'], ['Frettes', '22'], ['Micros', '2 doubles'], ['Chevalet', 'Tune-o-matic']],
    source: { type: 'parametric', build: {
      scale: 628, strings: 6, frets: 22,
      body: { kind: 'solid', outline: L_BODY, thickness: 52, edge: 2.5, carve: 11, binding: true },
      neck: { nut: 43, end: 57, depth: 19, join: 240 },
      board: { thickness: 6.5, radius: 305, inlay: 'blocks', markers: [1, ...DOTS.filter((n) => n < 21)] },
      head: { shape: 'crown', angle: 14, size: 1 },
      bridge: 'tom', bridgeSpacing: 51,
      pickups: [{ type: 'humbucker', y: 34 }, { type: 'humbucker', y: 146 }],
      pickguard: L_GUARD, knobs: [[92, 0], [128, -28], [72, -50], [108, -80]], switch: [-92, 214], jack: 'side', gauge: [0.6, 1.4],
    } },
    defaults: {
      ...common,
      body: wood('flame', 'gloss', '#d2571f', 0.75, pattern('sunburst', '#2a0c06')), binding: paint('#f3e7c8', 'gloss'),
      pickguard: paint('#f1e3bf', 'satin'), neck: wood('mahogany', 'gloss'), headstock: paint('#121214', 'gloss'),
      fretboard: wood('rosewood', 'satin'), inlays: paint('#ece8dc', 'pearl'), pickups: metal,
      'pickup-rings': paint('#f1e3bf', 'satin'), knobs: paint('#d49a3a', 'gloss'), 'tuner-buttons': paint('#e9dcc0', 'pearl'),
    },
  },
  {
    id: 'diablesse', name: 'Diablesse', category: 'electric', shape: 'Double corne fine, type SG',
    description: 'Corps mince à cornes pointues, presque symétrique. Son grand pickguard encadre les deux micros.',
    facts: [['Diapason', '628 mm'], ['Frettes', '22'], ['Micros', '2 doubles'], ['Chevalet', 'Tune-o-matic']],
    source: { type: 'parametric', build: {
      scale: 628, strings: 6, frets: 22,
      body: { kind: 'solid', outline: G_BODY, thickness: 35, edge: 6 },
      neck: { nut: 43, end: 57, depth: 18, join: 210 },
      board: { thickness: 6.5, radius: 305, inlay: 'blocks', markers: DOTS.filter((n) => n < 21) },
      head: { shape: 'crown', angle: 14, size: 1 },
      bridge: 'tom', bridgeSpacing: 51,
      pickups: [{ type: 'humbucker', y: 36 }, { type: 'humbucker', y: 140 }],
      pickguard: G_GUARD, knobs: [[96, 6], [126, -22], [78, -42], [108, -72]], switch: [136, -50], jack: 'side', gauge: [0.6, 1.4],
    } },
    defaults: {
      ...common,
      body: wood('mahogany', 'gloss', '#b3121a', 0.8), pickguard: paint('#141416', 'gloss'),
      neck: wood('mahogany', 'gloss', '#b3121a', 0.8), headstock: paint('#121214', 'gloss'), fretboard: wood('ebony', 'satin'),
      inlays: paint('#ece8dc', 'pearl'), pickups: metal, 'pickup-rings': paint('#141416', 'satin'),
      knobs: paint('#1a1a1c', 'gloss'), 'tuner-buttons': paint('#e9dcc0', 'pearl'),
    },
  },
  {
    id: 'derive', name: 'Dérive', category: 'electric', shape: 'Taille décalée, type offset',
    description: 'Caisse asymétrique et large pickguard, deux micros plats. Une silhouette qui appelle les couleurs pastel et les tirages décalés.',
    facts: [['Diapason', '648 mm'], ['Frettes', '21'], ['Micros', '2 soapbars'], ['Chevalet', 'Vibrato']],
    source: { type: 'parametric', build: {
      scale: 648, strings: 6, frets: 21,
      body: { kind: 'solid', outline: O_BODY, thickness: 42, edge: 11, contour: true },
      neck: { nut: 42.5, end: 56, depth: 17, join: 236 },
      board: { thickness: 6, radius: 240, inlay: 'dots', markers: DOTS },
      head: { shape: 'inline', angle: 0, size: 1.06 },
      bridge: 'tremolo', bridgeSpacing: 52.5,
      pickups: [{ type: 'soapbar', y: 46 }, { type: 'soapbar', y: 148 }],
      pickguard: O_GUARD, knobs: [[98, 12], [108, -28]], switch: [106, 176], jack: 'side', gauge: [0.6, 1.4],
    } },
    defaults: {
      ...common,
      body: paint('#e79aa5', 'metallic'), pickguard: paint('#8c2f1c', 'gloss', pattern('tortoise', '#2b0f08')),
      neck: wood('maple', 'satin'), headstock: paint('#e79aa5', 'metallic'), fretboard: wood('rosewood', 'satin'),
      inlays: paint('#f2ead8', 'pearl'), pickups: paint('#f7f2e6', 'satin'), knobs: paint('#f7f2e6', 'satin'), 'tuner-buttons': metal,
    },
  },
];

const B_BODY: P[] = [
  [0, -170], [84, -166], [146, -130], [168, -66], [154, 2], [126, 58], [118, 110], [134, 170], [150, 226], [150, 276],
  [130, 294], [108, 274], [84, 244], [60, 230], [40, 242], [32, 272], [0, 280], [-32, 278], [-50, 278], [-70, 296],
  [-92, 336], [-118, 366], [-142, 356], [-152, 306], [-144, 240], [-126, 176], [-116, 116], [-122, 60], [-148, 0],
  [-164, -64], [-144, -126], [-84, -164],
];
const B_GUARD: P[] = [
  [30, 264], [50, 230], [80, 232], [108, 260], [130, 270], [134, 236], [118, 176], [106, 120], [114, 66], [128, 20],
  [130, -30], [108, -62], [88, -46], [72, -4], [60, 36], [40, 56], [-30, 58], [-60, 90], [-76, 150], [-98, 210],
  [-112, 262], [-96, 276], [-64, 258], [-30, 264],
];

export const BASSES: InstrumentSpec[] = [
  {
    id: 'abysse', name: 'Abysse', category: 'bass', shape: 'Basse 4 cordes à micro divisé',
    description: 'Diapason long, quatre cordes filées et micro divisé. Le manche étiré et la tête en ligne laissent de la place pour un logo.',
    facts: [['Diapason', '864 mm'], ['Frettes', '20'], ['Micros', '1 divisé'], ['Cordes', '4']],
    source: { type: 'parametric', build: {
      scale: 864, strings: 4, frets: 20,
      body: { kind: 'solid', outline: B_BODY, thickness: 45, edge: 11, contour: true },
      neck: { nut: 42, end: 63, depth: 19, join: 270 },
      board: { thickness: 6, radius: 240, inlay: 'dots', markers: [3, 5, 7, 9, 12, 15, 17, 19] },
      head: { shape: 'inline', angle: 0, size: 1.3 },
      bridge: 'bass', bridgeSpacing: 57,
      pickups: [{ type: 'split', y: 122 }],
      pickguard: B_GUARD, knobs: [[98, 34], [106, -8]], jack: 'side', gauge: [1.2, 2.7],
    } },
    defaults: {
      ...common,
      body: paint('#1f4e8c', 'gloss'), pickguard: paint('#f4efe2', 'satin'),
      neck: wood('maple', 'satin'), headstock: wood('maple', 'satin'), fretboard: wood('rosewood', 'satin'),
      inlays: paint('#f2ead8', 'pearl'), pickups: paint('#17181a', 'satin'), knobs: metal, 'tuner-buttons': metal,
    },
  },
];

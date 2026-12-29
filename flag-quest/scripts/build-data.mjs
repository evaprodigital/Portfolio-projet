// Construit les données géographiques et les drapeaux à partir de sources ouvertes :
// Natural Earth 10m (domaine public), world-countries (ISO 3166-1, ODbL), svg-country-flags (domaine public).
// Fichiers attendus dans raw/ : ne10_fra.geojson et ne10_ukr.geojson (voir README).
import fs from 'node:fs'
import mapshaper from 'mapshaper'
import { optimize } from 'svgo'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const wc = require('world-countries')
const read = f => JSON.parse(fs.readFileSync(f))
const fra = read('raw/ne10_fra.geojson'), alt = read('raw/ne10_ukr.geojson')
const a3 = p => ({ KOS: 'UNK' })[p.ADM0_A3] ?? (p.ISO_A3_EH !== '-99' ? p.ISO_A3_EH : p.ADM0_A3)

// Frontières : version « point de vue français » de Natural Earth, sauf Maroc / Sahara occidental,
// repris séparément car l'ONU classe ce dernier comme territoire non autonome.
let feats = fra.features.filter(f => a3(f.properties) !== 'MAR')
feats = feats.concat(alt.features.filter(f => ['MAR', 'ESH'].includes(a3(f.properties))))

const CONT = { Europe: 'europe', Asia: 'asie', Africa: 'afrique', 'North America': 'amerique-nord', 'South America': 'amerique-sud', Oceania: 'oceanie', Antarctica: 'antarctique' }
const CONT_FIX = { RUS: 'europe', CYP: 'europe', MUS: 'afrique', SYC: 'afrique', MDV: 'asie', SHN: 'afrique', IOT: 'asie' }
const info = new Map()
for (const f of feats) {
  const p = f.properties, id = a3(p)
  const c = CONT_FIX[id] ?? CONT[p.CONTINENT] ?? 'autre'
  if (!info.has(id)) info.set(id, { pop: p.POP_EST, popYear: p.POP_YEAR, label: [p.LABEL_X, p.LABEL_Y], c, nameFr: p.NAME_FR })
  f.properties = { id }
}
const countries = wc.map(c => {
  const i = info.get(c.cca3)
  const sovereign = c.unMember || ['VAT', 'PSE'].includes(c.cca3)
  return {
    id: c.cca3, iso2: c.cca2, isoNum: c.ccn3, fr: c.translations.fra.common, en: c.name.common,
    continent: CONT_FIX[c.cca3] ?? i?.c ?? null, sovereign, borders: c.borders, latlng: c.latlng, area: c.area,
    landlocked: c.landlocked, pop: i?.pop ?? null, popYear: i?.popYear ?? null, label: i?.label ?? [c.latlng[1], c.latlng[0]],
  }
})
fs.writeFileSync('src/data/generated/countries.json', '[\n' + countries.map(c => JSON.stringify(c)).join(',\n') + '\n]')

const simplify = async (features, pct, q) => {
  const out = await mapshaper.applyCommands(
    `-i in.json -clean -dissolve id -simplify weighted ${pct}% keep-shapes -clean -o out.json format=topojson quantization=${q}`,
    { 'in.json': JSON.stringify({ type: 'FeatureCollection', features }) })
  const t = JSON.parse(out['out.json'])
  return { ...t, objects: { countries: Object.values(t.objects)[0] } }
}
const world = await simplify(feats.filter(f => f.properties.id !== 'ATA' || true), 4, 2e4)
fs.writeFileSync('src/data/generated/world.topo.json', JSON.stringify(world))
const around = new Set(['MAR','DZA','TUN','LBY','EGY','TUR','SYR','LBN','ISR','PSE','JOR','IRQ','IRN','SAU','GEO','ARM','AZE','KAZ','GRL','FRO','GGY','JEY','IMN','GIB','ALA','UNK','TKM','UZB','KWT','WSB','ESB'])
const euSet = new Set(countries.filter(c => c.continent === 'europe').map(c => c.id))
const europe = await simplify(feats.filter(f => euSet.has(f.properties.id) || around.has(f.properties.id)), 14, 1e5)
fs.writeFileSync('src/data/generated/europe.topo.json', JSON.stringify(europe))

const tinyIds = new Set(countries.filter(c => c.continent === 'europe' && c.sovereign && c.area < 3000).map(c => c.id))
const round = x => Array.isArray(x) ? x.map(round) : +x.toFixed(4)
// Les tracés GeoJSON sont orientés à l'inverse de ce qu'attend d3-geo.
const flip = g => ({ type: g.type, coordinates: g.type === 'Polygon' ? g.coordinates.map(r => [...r].reverse()) : g.coordinates.map(p => p.map(r => [...r].reverse())) })
const tiny = feats.filter(f => tinyIds.has(f.properties.id)).map(f => { const g = flip(f.geometry); return { type: 'Feature', properties: f.properties, geometry: { ...g, coordinates: round(g.coordinates) } } })
fs.writeFileSync('src/data/generated/tiny.geo.json', JSON.stringify({ type: 'FeatureCollection', features: tiny }))

for (const c of countries.filter(c => c.continent === 'europe' && (c.sovereign || c.id === 'UNK'))) {
  const src = fs.readFileSync(`node_modules/svg-country-flags/svg/${c.iso2.toLowerCase()}.svg`, 'utf8')
  const out = optimize(src, { multipass: true, floatPrecision: 2, plugins: ['preset-default'] }).data
  fs.writeFileSync(`src/data/flags/${c.id}.svg`, out)
}
const by = {}
for (const c of countries) { const k = (c.sovereign ? '' : 'terr:') + c.continent; (by[k] ??= []).push(c.id) }
for (const k in by) console.log(k, by[k].length, by[k].length < 80 ? by[k].join(' ') : '')

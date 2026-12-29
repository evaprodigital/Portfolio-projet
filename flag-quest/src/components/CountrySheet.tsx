import { useMemo, useState } from 'react'
import { BY_ID, CONTENT, continentName, name, ofThe, the, isTiny, groupOf } from '../domain/countries'
import { flagLevel, geoLevel, statusOf, newCountry } from '../domain/srs'
import { isUnlocked, pathDone } from '../domain/questions'
import { actions, useGame } from '../state/store'
import { dateOfDay, today } from '../domain/clock'
import type { Id, Skill } from '../domain/types'
import { Fact, borderText, popText } from './Exercise'
import { Flag } from './Flag'
import { GeoMap, Silhouette } from './GeoMap'
import { Bar, Icon, Modal, fmtDate } from './ui'

export const STATUS = { decouvrir: 'À découvrir', reviser: 'À réviser', collectionne: 'Collectionné' } as const
export function StatusChip({ st }: { st: keyof typeof STATUS }) {
  return <span className={`chip ${st === 'collectionne' ? 'bg-safran text-nuit' : st === 'reviser' ? 'bg-[#cfdcff] text-nuit' : 'bg-nuit text-ciel'}`}><Icon n={st === 'collectionne' ? 'check' : st === 'reviser' ? 'repeat' : 'lock'} s={15} />{STATUS[st]}</span>
}
const when = (k: Skill) => { if (k.due === null) return 'pas encore commencé'; const d = k.due - today(); return d <= 0 ? 'à réviser aujourd’hui' : d === 1 ? 'prochaine révision demain' : `prochaine révision le ${new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(dateOfDay(k.due))}` }
export function CountrySheet({ id, onClose }: { id: Id; onClose: () => void }) {
  const s = useGame(), c = s.countries[id] ?? newCountry(), st = statusOf(c), x = CONTENT[id], open = c.discovered || !!c.collectedAt, free = isUnlocked(s, id)
  const fill = useMemo(() => (q: Id) => q === id ? 'f-ok' : BY_ID[id].borders.includes(q) ? '' : 'f-dim', [id]), [names] = useState(() => [id, ...BY_ID[id].borders])
  const begin = () => { onClose(); actions.lesson([id]) }
  return <Modal label={`Fiche ${ofThe(id)}`} onClose={onClose}>
    <div className="grid gap-6 md:grid-cols-[300px_1fr]">
      <div className="grid place-items-center rounded-2xl bg-[#dfe6f8] p-5 text-[#9fb0de]">{open ? <Flag id={id} h={180} named /> : <Silhouette id={id} size={190} />}</div>
      <div><StatusChip st={st} /><h2 className="mt-2 text-[clamp(28px,4vw,40px)]">{name(id)}</h2>
        {c.collectedAt ? <p className="soft">Collectionné le {fmtDate(c.collectedAt)}</p> : <p className="soft">{open ? 'Retrouve son drapeau et sa place sans indice pour le collectionner.' : free ? 'Suis son parcours pour découvrir le drapeau.' : `S’ouvre avec le groupe « ${groupOf(id).title} ».`}</p>}
        <dl className="mt-5 grid gap-4">{([['Drapeau', flagLevel(c.flag), c.flag], ['Localisation', geoLevel(c.geo), c.geo]] as const).map(([t, v, k]) => <div key={t}><div className="mb-1 flex justify-between gap-3"><dt className="font-semibold">{t}</dt><dd className="num">{v} %, <span className="soft">{when(k)}</span></dd></div><Bar v={v} max={100} label={`Maîtrise : ${t}`} gold={v >= 80} /></div>)}</dl>
      </div>
    </div>
    {open && <div className="mt-6 grid gap-6 md:grid-cols-2">
      <GeoMap scope="europe" label={`Position ${ofThe(id)}`} fill={fill} names={names} focus={{ key: id, center: BY_ID[id].label, zoom: isTiny(id) ? 8 : BY_ID[id].area < 60000 ? 3.5 : id === 'RUS' ? 1 : 2 }} className="h-[300px] rounded-2xl" />
      <dl className="grid content-start gap-3"><Fact t="Capitale">{x.capital}</Fact><Fact t="Continent">{continentName(BY_ID[id].continent)}</Fact><Fact t="Langues officielles">{x.languages}</Fact><Fact t="Population">{popText(id)}</Fact><Fact t="Pays frontaliers">{borderText(id)}</Fact><Fact t="Codes ISO 3166-1">{BY_ID[id].iso2}, {id}, {BY_ID[id].isoNum}</Fact></dl>
      <div><h3 className="text-[18px]">Couleurs et symboles</h3><p className="mt-1">{x.symbol}</p></div><div><h3 className="text-[18px]">À retenir</h3><p className="mt-1">{x.story}</p></div>
      <div className="md:col-span-2"><h3 className="text-[18px]">Sur la carte</h3><p className="mt-1">{x.geo}</p>{x.note && <p className="soft mt-2 text-[15px]">{x.note}</p>}
        <p className="mt-3"><a className="font-semibold text-cobalt-fonce underline underline-offset-4" target="_blank" rel="noopener noreferrer" href={`https://fr.wikipedia.org/wiki/${encodeURIComponent(x.wiki.replace(/ /g, '_'))}`}>Lire l’histoire de ce drapeau sur Wikipédia</a></p></div>
    </div>}
    {free && <div className="mt-6"><button className="btn" onClick={begin}>{pathDone(s, id) ? 'Refaire le parcours' : `Découvrir ${the(id)}`}</button></div>}
  </Modal>
}

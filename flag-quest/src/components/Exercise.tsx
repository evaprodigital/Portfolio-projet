import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { BY_ID, CONTENT, CONTINENTS, continentName, name, isTiny, neighbours, ofThe, the, The, isPlayable, BY_ID as B } from '../domain/countries'
import { judgeLocation, type Located } from '../domain/geo'
import { requiredNeighbours, shuffle } from '../domain/questions'
import { matchName } from '../domain/text'
import type { Ex, Id, Outcome } from '../domain/types'
import { actions } from '../state/store'
import { Flag, WavingFlag } from './Flag'
import { GeoMap, type Focus } from './GeoMap'
import { Icon, plural, useReduced } from './ui'

interface P { ex: Ex; done: Outcome | null; onAnswer: (o: Outcome, note?: ReactNode) => void; fast: boolean }
export function Exercise(p: P) {
  switch (p.ex.type) {
    case 'discover': return <Discover {...p} />
    case 'qcm': return <Choice {...p} />
    case 'inverse': return <Inverse {...p} />
    case 'free': return <Free {...p} />
    case 'locate': case 'locateFlag': return <Locate {...p} />
    case 'blank': return <Blank {...p} />
    case 'continent': return <ContinentQ {...p} />
    case 'neighbours': return <Neighbours {...p} />
    case 'match': return <Match {...p} />
    case 'memory': return <Memory {...p} />
  }
}
const Q = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => <div className="mb-5 text-center"><h1 className="text-[clamp(25px,3.6vw,38px)]">{children}</h1>{sub && <p className="soft mt-1">{sub}</p>}</div>
const speed = (t0: number, lim: number) => performance.now() - t0 < lim ? 'easy' as const : 'good' as const
const useT0 = () => useRef(performance.now()).current
/** Ce qui distingue deux drapeaux proches, en une phrase. */
const about = (id: Id) => isPlayable(id) ? CONTENT[id].symbol : ''

function Options({ options, target, done, onPick, render, flags }: { options: string[]; target: string; done: Outcome | null; onPick: (o: string) => void; render: (o: string) => ReactNode; flags?: boolean }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => { const i = +e.key - 1; if (!done && options[i]) onPick(options[i]) }
    addEventListener('keydown', f); return () => removeEventListener('keydown', f)
  })
  return <div className={`mx-auto grid w-full max-w-[760px] gap-4 ${flags ? 'grid-cols-2' : 'sm:grid-cols-2'}`}>
    {options.map((o, i) => {
      const state = !done ? '' : o === target ? 'good' : o === done.given ? 'bad' : 'mute'
      return <button key={o} className={`opt ${flags ? 'opt-flag' : ''} ${state}`} disabled={!!done} onClick={() => onPick(o)}>
        {!flags && <kbd aria-hidden="true" className="max-sm:hidden">{i + 1}</kbd>}{render(o)}
        {state === 'good' && <span className={flags ? 'absolute right-2 top-2' : 'ml-auto'}><Icon n="check" /><span className="sr-only">Bonne réponse</span></span>}
        {state === 'bad' && <span className={flags ? 'absolute right-2 top-2' : 'ml-auto'}><Icon n="x" /><span className="sr-only">Ta réponse</span></span>}
      </button>
    })}
  </div>
}
export function Fact({ t, children }: { t: string; children: ReactNode }) { return <div><dt className="soft text-[14px]">{t}</dt><dd className="font-semibold leading-snug">{children}</dd></div> }
export const popText = (id: Id) => { const c = B[id]; return c.pop ? `${new Intl.NumberFormat('fr-FR', { maximumSignificantDigits: 3 }).format(c.pop)} hab. (estimation ${c.popYear})` : 'Non renseignée' }
export const borderText = (id: Id) => {
  const n = neighbours(id); const extra = B[id].borders.filter(b => !n.includes(b))
  if (!n.length && !extra.length) return 'Aucune frontière terrestre'
  return [...n.map(name), ...extra.map(b => b === 'UNK' ? 'Kosovo (statut contesté)' : name(b))].join(', ')
}

function Discover({ ex, onAnswer }: P) {
  const id = ex.target, c = CONTENT[id], reduced = useReduced()
  const fill = useMemo(() => (x: Id) => x === id ? 'f-ok' : 'f-dim', [id])
  const focus = useMemo<Focus>(() => isTiny(id) ? { key: id, center: BY_ID[id].label, zoom: 9 } : { key: id, center: BY_ID[id].label, zoom: BY_ID[id].area < 60000 ? 3 : id === 'RUS' ? 1 : 1.7 }, [id])
  return (
    <article className="paper turn grid overflow-hidden lg:grid-cols-[1.05fr_1fr]">
      <div className="flex flex-col">
        <div className="grid flex-1 place-items-center bg-[#dfe6f8] px-8 py-10"><WavingFlag id={id} named still={reduced} /></div>
        <GeoMap scope="europe" fill={fill} focus={focus} names={[id]} label={`Carte : ${the(id)} en Europe`} className="h-[210px] lg:h-[250px]" />
      </div>
      <div className="flex flex-col p-5 md:p-8">
        <h1 className="text-[clamp(32px,4vw,46px)]">{name(id)}</h1>
        <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3">
          <Fact t="Capitale">{c.capital}</Fact><Fact t="Continent">{continentName(B[id].continent)}</Fact>
          <Fact t="Langues officielles">{c.languages}</Fact><Fact t="Population">{popText(id)}</Fact>
        </dl>
        <h2 className="mt-5 text-[18px]">Couleurs et symboles</h2>
        <p className="mt-1"><span className="font-semibold">{c.colors.join(', ').replace(/^./, x => x.toUpperCase())}.</span> {c.symbol}</p>
        <h2 className="mt-4 text-[18px]">À retenir</h2><p className="mt-1">{c.story}</p>
        <h2 className="mt-4 text-[18px]">Sur la carte</h2><p className="mt-1">{c.geo}</p>
        {c.note && <p className="soft mt-3 text-[14px]">{c.note}</p>}
        <div className="mt-auto pt-6"><button autoFocus className="btn btn-xl w-full" onClick={() => onAnswer({ ok: true, quality: 'good' })}>J’ai bien observé</button>
          <button className="btn btn-quiet mt-3 w-full" onClick={() => actions.know(id)}>Je le connais déjà, passer aux preuves</button></div>
      </div>
    </article>
  )
}
function Choice({ ex, done, onAnswer }: P) {
  const t0 = useT0()
  return <div className="turn"><Q>À quel pays appartient ce drapeau ?</Q>
    <div className="mb-8 flex justify-center"><Flag id={ex.target} h={210} className="shadow-2xl" /></div>
    <Options options={ex.options!} target={ex.target} done={done} render={o => name(o)} onPick={o => onAnswer({ ok: o === ex.target, quality: o === ex.target ? speed(t0, 4000) : 'fail', given: o }, o === ex.target ? about(ex.target) : <WrongFlag given={o} target={ex.target} />)} /></div>
}
function WrongFlag({ given, target }: { given: Id; target: Id }) {
  return <span className="flex flex-wrap items-center gap-x-4 gap-y-2"><span className="inline-flex items-center gap-2"><Flag id={given} h={28} />{name(given)}</span><span className="inline-flex items-center gap-2 font-bold"><Flag id={target} h={28} />{name(target)}</span><span className="basis-full">{about(target)}</span></span>
}
function Inverse({ ex, done, onAnswer }: P) {
  const t0 = useT0()
  return <div className="turn"><Q>Quel est le drapeau {ofThe(ex.target)} ?</Q>
    <Options flags options={ex.options!} target={ex.target} done={done} render={o => <Flag id={o} h={96} />} onPick={o => onAnswer({ ok: o === ex.target, quality: o === ex.target ? speed(t0, 4000) : 'fail', given: o }, o === ex.target ? about(ex.target) : <WrongFlag given={o} target={ex.target} />)} /></div>
}
function Free({ ex, done, onAnswer }: P) {
  const t0 = useT0(), [v, setV] = useState(''), [hint, setHint] = useState(false), n = name(ex.target)
  const submit = (give = false) => {
    if (done || (!give && !v.trim())) return
    const m = give ? 'no' : matchName(v, ex.target)
    onAnswer({ ok: m !== 'no', quality: m === 'no' ? 'fail' : hint ? 'hard' : m === 'typo' ? 'good' : speed(t0, 8000), hint, given: v },
      m === 'typo' ? <>Attention à l’orthographe : <b>{n}</b>.</> : m === 'no' ? <><b>{n}</b>. {about(ex.target)}</> : about(ex.target))
  }
  return <div className="turn"><Q sub="Écris son nom. Les accents ne comptent pas.">Quel est ce pays ?</Q>
    <div className="mb-8 flex justify-center"><Flag id={ex.target} h={220} className="shadow-2xl" /></div>
    <form className="mx-auto flex max-w-[560px] flex-col gap-3" onSubmit={e => { e.preventDefault(); submit() }}>
      <div className="flex gap-3"><label className="sr-only" htmlFor="pays">Nom du pays</label>
        <input id="pays" autoFocus autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done" value={v} disabled={!!done} onChange={e => setV(e.target.value)} placeholder="Nom du pays"
          className="paper min-h-[60px] w-full !rounded-2xl px-5 text-[20px] font-semibold placeholder:text-encre-2" />
        <button className="btn btn-xl" disabled={!!done || !v.trim()}>Valider</button></div>
      {!done && <div className="flex flex-wrap items-center justify-center gap-2">
        {ex.proof ? null : hint ? <p className="soft px-3 py-2">Commence par « {n[0]} » et compte {n.replace(/[^\p{L}]/gu, '').length} lettres.</p> : <button type="button" className="btn btn-quiet" onClick={() => setHint(true)}><Icon n="bulb" />Un indice</button>}
        <button type="button" className="btn btn-quiet" onClick={() => submit(true)}>Je ne sais pas</button></div>}
    </form></div>
}
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
function Locate({ ex, done, onAnswer, fast }: P) {
  const id = ex.target, t0 = useT0(), [res, setRes] = useState<(Located & { from: [number, number] }) | null>(null), [hint, setHint] = useState(false)
  // Petits pays : on part d'un plan rapproché, décalé pour que le centre ne donne pas la réponse.
  const start = useMemo<Focus>(() => {
    const a = BY_ID[id].area, h = hash(ex.uid), [x, y] = BY_ID[id].label
    if (a >= 35000 || (ex.proof && !isTiny(id) && innerWidth >= 700)) return { key: ex.uid, all: true }
    const z = isTiny(id) ? 6 : 2.6, s = 14 / z, ang = h % 628 / 100
    return { key: ex.uid, center: [x + Math.cos(ang) * s * 1.3, y + Math.sin(ang) * s * .75], zoom: z }
  }, [ex.uid, id])
  const [lon, lat] = BY_ID[id].label
  const focus: Focus = done && !fast ? { key: ex.uid + 'done', center: res && !res.ok ? [(res.from[0] + lon) / 2, (res.from[1] + lat) / 2] : [lon, lat], zoom: res && !res.ok && res.km > 900 ? 1.2 : isTiny(id) ? 7 : BY_ID[id].area < 120000 ? 2.6 : 1.5 } : start
  const fill = useMemo(() => (x: Id) => done && x === id ? 'f-ok' : done && res && !res.ok && x === res.hit ? 'f-bad' : '', [done, id, res])
  const answer = (r: Located | null, from?: [number, number]) => {
    if (r && from) setRes({ ...r, from })
    const geo = <>{CONTENT[id].geo} <span className="soft">{continentName(BY_ID[id].continent)}. Frontières : {borderText(id)}.</span></>
    if (!r) return onAnswer({ ok: false, quality: 'fail' }, <><b>{The(id)} est ici.</b> {geo}</>)
    const touched = r.hit && r.hit !== id ? `Tu as touché ${the(r.hit)}. ` : r.ok ? '' : 'Tu as touché la mer. '
    onAnswer({ ok: r.ok, km: r.km, hint, quality: !r.ok ? 'fail' : hint ? 'hard' : r.exact ? speed(t0, 6000) : 'good' },
      r.exact ? geo : r.ok ? <>À {r.km} km près, c’est validé. {geo}</> : <><b>{touched}{The(id)} {id === 'NLD' ? 'sont' : 'est'} à {Math.max(1, r.km)} km {r.direction}.</b> {geo}</>)
  }
  return <div className="turn flex min-h-0 flex-1 flex-col">
    <div className="mb-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-center">
      {ex.type === 'locateFlag' ? <><h1 className="text-[clamp(22px,3vw,32px)]">Où se trouve ce pays ?</h1><Flag id={id} h={58} /></> : <h1 className="text-[clamp(24px,3.4vw,36px)]">Où {id === 'NLD' ? 'se trouvent' : 'se trouve'} {the(id)} ?</h1>}
    </div>
    <GeoMap scope="europe" label={ex.type === 'locate' ? `Carte muette. Trouve ${the(id)}` : 'Carte muette. Trouve le pays du drapeau'} fill={fill} focus={focus} names={done ? [id, ...(res?.hit && res.hit !== id ? [res.hit] : []), ...neighbours(id).filter(n => BY_ID[n].area > 20000)] : 'none'}
      marks={res ? { from: res.from, to: res.ok && !res.exact ? res.nearest : res.ok ? undefined : [lon, lat], ok: res.ok } : done ? { to: [lon, lat] } : undefined}
      onPick={done ? undefined : p => { const r = judgeLocation(id, p.lon, p.lat); /* ce que l'on voit fait foi : toucher le tracé du pays est juste, même à un pixel de la frontière */ answer(p.id === id ? { ...r, ok: true, exact: true, km: 0, hit: id } : r, [p.lon, p.lat]) }} className="min-h-[340px] flex-1 rounded-[20px]">
      {!done && (!fast || ex.proof) && <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-start justify-between gap-2 *:pointer-events-auto">
        {ex.review || ex.proof ? <span className="chip bg-nuit/85">Sans indice</span> : hint ? <span className="paper !rounded-xl px-4 py-2 text-[15px] font-semibold">{CONTENT[id].hint}</span> : <button className="btn btn-nuit !min-h-11" onClick={() => setHint(true)}><Icon n="bulb" />Un indice</button>}
        <button className="btn btn-nuit !min-h-11" onClick={() => answer(null)}>Je ne sais pas</button></div>}
    </GeoMap></div>
}
function Blank({ ex, done, onAnswer }: P) {
  const id = ex.target, t0 = useT0(), [v, setV] = useState('')
  const fill = useMemo(() => (x: Id) => x === id ? (done ? 'f-ok' : 'f-ask') : '', [id, done])
  const [lon, lat] = BY_ID[id].label
  const focus = useMemo<Focus>(() => ({ key: ex.uid, center: [lon, lat], zoom: isTiny(id) ? 10 : BY_ID[id].area < 60000 ? 2.8 : 1.4 }), [ex.uid])
  const note = <><b>{name(id)}.</b> {CONTENT[id].geo}</>
  return <div className="turn flex min-h-0 flex-1 flex-col"><Q>Quel est le pays en bleu ?</Q>
    <GeoMap scope="europe" label="Carte muette avec un pays en évidence" fill={fill} focus={focus} names={done ? [id] : 'none'} marks={isTiny(id) ? { to: [lon, lat] } : undefined} className="mb-5 min-h-[260px] flex-1 rounded-[20px]" />
    {ex.options ? <Options options={ex.options} target={id} done={done} render={o => name(o)} onPick={o => onAnswer({ ok: o === id, quality: o === id ? speed(t0, 4000) : 'fail', given: o }, note)} />
      : <form className="mx-auto flex w-full max-w-[560px] gap-3" onSubmit={e => { e.preventDefault(); if (done || !v.trim()) return; const m = matchName(v, id); onAnswer({ ok: m !== 'no', quality: m === 'no' ? 'fail' : 'good', given: v }, note) }}>
        <label className="sr-only" htmlFor="pays">Nom du pays</label><input id="pays" autoFocus autoComplete="off" spellCheck={false} value={v} disabled={!!done} onChange={e => setV(e.target.value)} placeholder="Nom du pays" className="paper min-h-[60px] w-full !rounded-2xl px-5 text-[20px] font-semibold placeholder:text-encre-2" />
        <button className="btn btn-xl" disabled={!!done}>{v.trim() ? 'Valider' : 'Écris'}</button></form>}
  </div>
}
function ContinentQ({ ex, done, onAnswer }: P) {
  const id = ex.target, c = BY_ID[id].continent!, t0 = useT0()
  const fill = useMemo(() => (x: Id) => done && x === id ? 'f-ok' : done && BY_ID[x]?.continent === c ? '' : 'f-dim', [done, id, c])
  return <div className="turn flex min-h-0 flex-1 flex-col"><Q sub="Dans quel continent se trouve ce pays ?">{name(id)}</Q>
    <GeoMap scope="world" label="Carte du monde" fill={fill} names={done ? [id] : 'none'} focus={done ? { key: id, center: BY_ID[id].label, zoom: 2.6 } : undefined} marks={done ? { to: BY_ID[id].label } : undefined} className="mb-5 min-h-[230px] flex-1 rounded-[20px]" />
    <div className="[&>div]:sm:grid-cols-3 [&>div]:grid-cols-2 [&>div]:gap-3"><Options options={ex.options!} target={c} done={done} render={o => continentName(o)} onPick={o => onAnswer({ ok: o === c, quality: o === c ? speed(t0, 4000) : 'fail', given: o }, <><b>{name(id)}</b> se trouve {CONTINENTS.find(k => k.id === c)!.in}.</>)} /></div>
  </div>
}
function Neighbours({ ex, done, onAnswer }: P) {
  const id = ex.target, need = useMemo(() => requiredNeighbours(id), [id]), [sel, setSel] = useState<Id[]>([])
  const fine = (x: Id) => BY_ID[id].borders.includes(x)
  const fill = useMemo(() => (x: Id) => x === id ? 'f-ask' : !done ? (sel.includes(x) ? 'f-sel' : '') : fine(x) ? 'f-ok' : sel.includes(x) ? 'f-bad' : '', [sel, done, id])
  const focus = useMemo<Focus>(() => ({ key: ex.uid, ids: id === 'RUS' ? ['FIN', 'UKR', 'NOR'] : [id, ...need] }), [ex.uid])
  const check = () => { const bad = sel.filter(x => !fine(x)), miss = need.filter(x => !sel.includes(x)); const ok = !bad.length && !miss.length; onAnswer({ ok, quality: ok ? 'good' : 'fail' }, <>{miss.length > 0 && <b>Il manquait : {miss.map(name).join(', ')}. </b>}{bad.length > 0 && <b>Sans frontière commune : {bad.map(name).join(', ')}. </b>}Frontières {ofThe(id)} : {borderText(id)}.</>) }
  return <div className="turn flex min-h-0 flex-1 flex-col"><Q sub={`${neighbours(id).some(n => !isTiny(n) && !need.includes(n)) ? 'Au moins ' : ''}${plural(need.length, 'pays', 'pays')} à toucher. Les micro-États ne comptent pas.`}>Quels sont les voisins {ofThe(id)} ?</Q>
    <GeoMap scope="europe" label={`Sélectionne les voisins ${ofThe(id)}`} fill={fill} focus={focus} names={done ? [id, ...neighbours(id), ...sel] : 'none'} onPick={done ? undefined : p => p.id && p.id !== id && setSel(s => s.includes(p.id!) ? s.filter(x => x !== p.id) : [...s, p.id!])} className="min-h-[320px] flex-1 rounded-[20px]" />
    {!done && <div className="mt-5 text-center"><button className="btn btn-xl" disabled={!sel.length} onClick={check}>{sel.length ? `Valider ${plural(sel.length, 'pays', 'pays')}` : 'Touche les voisins sur la carte'}</button></div>}
  </div>
}
function Match({ ex, done, onAnswer }: P) {
  const ids = ex.options!, left = useMemo(() => shuffle(ids), [ex.uid]), right = useMemo(() => shuffle(ids), [ex.uid])
  const [a, setA] = useState<Id | null>(null), [b, setB] = useState<Id | null>(null), [ok, setOk] = useState<Id[]>([]), [bad, setBad] = useState<[Id, Id] | null>(null), miss = useRef(0)
  useEffect(() => {
    if (!a || !b) return
    if (a === b) { const n = [...ok, a]; setOk(n); if (n.length === ids.length) onAnswer({ ok: miss.current <= 1, quality: miss.current ? 'hard' : 'good' }, miss.current ? `${plural(miss.current, 'erreur')} avant de tout relier.` : 'Toutes les paires du premier coup.') }
    else { miss.current++; setBad([a, b]); setTimeout(() => setBad(null), 700) }
    setA(null); setB(null)
  }, [a, b])
  const cls = (id: Id, side: 0 | 1, sel: boolean) => ok.includes(id) ? 'good' : bad?.[side] === id ? 'bad' : sel ? 'sel' : ''
  return <div className="turn"><Q sub="Touche un drapeau, puis son nom.">Relie les paires</Q>
    <div className="mx-auto grid max-w-[700px] grid-cols-2 gap-x-5 gap-y-4">{left.map((l, i) => [
      <button key={'f' + l} aria-pressed={a === l} disabled={!!done || ok.includes(l)} onClick={() => setA(l)} className={`opt !min-h-[84px] justify-center !py-2 ${cls(l, 0, a === l)}`}><Flag id={l} h={56} />{ok.includes(l) && <Icon n="check" />}</button>,
      <button key={'n' + right[i]} aria-pressed={b === right[i]} disabled={!!done || ok.includes(right[i])} onClick={() => setB(right[i])} className={`opt !min-h-[84px] max-sm:!px-3 max-sm:!text-[16px] ${cls(right[i], 1, b === right[i])}`}>{name(right[i])}{ok.includes(right[i]) && <span className="ml-auto"><Icon n="check" /></span>}</button>,
    ])}</div></div>
}
function Memory({ ex, done, onAnswer }: P) {
  const ids = ex.options!, cards = useMemo(() => shuffle(ids.flatMap(id => [{ id, k: 'f' }, { id, k: 'n' }])), [ex.uid])
  const [up, setUp] = useState<number[]>([]), [found, setFound] = useState<Id[]>([]), [turns, setTurns] = useState(0)
  const flip = (i: number) => {
    if (up.length === 2 || up.includes(i)) return
    const n = [...up, i]; setUp(n)
    if (n.length < 2) return
    const T = turns + 1; setTurns(T)
    const same = cards[n[0]].id === cards[n[1]].id
    setTimeout(() => {
      setUp([])
      if (same) { const f = [...found, cards[i].id]; setFound(f); if (f.length === ids.length) { const ok = T <= ids.length * 2.5; onAnswer({ ok, quality: ok ? 'good' : 'hard' }, `${ids.length} paires en ${T} coups.${ok ? '' : ` Vise ${Math.floor(ids.length * 2.5)} coups ou moins.`}`) } }
    }, same ? 550 : 1100)
  }
  return <div className="turn"><Q sub={<span className="num">{plural(found.length, 'paire')} sur {ids.length}, {plural(turns, 'coup')}</span>}>Retrouve chaque drapeau et son pays</Q>
    <div className="mx-auto grid grid-cols-4 gap-2.5 sm:gap-4" style={{ maxWidth: ids.length > 6 ? 600 : 720, ...(ids.length === 10 && innerWidth > 700 ? { gridTemplateColumns: 'repeat(5,minmax(0,1fr))', maxWidth: 740 } : {}) }}>{cards.map((c, i) => {
      const open = up.includes(i) || found.includes(c.id)
      return <button key={i} onClick={() => flip(i)} disabled={!!done || found.includes(c.id)} aria-label={open ? (c.k === 'f' ? `Drapeau aux couleurs ${CONTENT[c.id].colors.join(', ')}` : name(c.id)) : `Carte ${i + 1}, face cachée`} className="scene relative aspect-[5/4] border-0 bg-transparent p-0">
        <span className={`flip block h-full w-full ${open ? 'up' : ''}`}>
          <span className="grid place-items-center rounded-xl bg-cobalt shadow-[0_5px_0_var(--color-cobalt-fonce)]"><Icon n="pin" s={30} /></span>
          <span className={`front paper grid place-items-center !rounded-xl p-1.5 text-center text-[clamp(11px,2.6vw,17px)] font-semibold leading-tight [overflow-wrap:anywhere] ${found.includes(c.id) ? '!bg-safran !shadow-[0_5px_0_var(--color-safran-fonce)]' : ''}`}>{c.k === 'f' ? <Flag id={c.id} h={62} /> : name(c.id)}</span>
        </span></button>
    })}</div></div>
}

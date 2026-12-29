import { useEffect, useRef, useState } from 'react'
import { useGame } from './state/store'
import { dueList } from './domain/questions'
import { today } from './domain/clock'
import { levelOf } from './domain/rewards'
import { SessionPlayer } from './components/SessionPlayer'
import { Unlock } from './components/Unlock'
import { Settings } from './components/Settings'
import { Icon, useReduced } from './components/ui'
import { Home } from './pages/Home'
import { Explore } from './pages/Explore'
import { Learn } from './pages/Learn'
import { Play } from './pages/Play'
import { Collection } from './pages/Collection'
import { Stats } from './pages/Stats'
import { Reviews } from './pages/Reviews'

const PAGES = [
  ['accueil', 'Accueil', 'home', Home], ['explorer', 'Explorer', 'map', Explore], ['apprendre', 'Apprendre', 'learn', Learn], ['jouer', 'Jouer', 'play', Play],
  ['collection', 'Collection', 'book', Collection], ['revisions', 'Révisions', 'repeat', Reviews], ['statistiques', 'Statistiques', 'chart', Stats],
] as const
const current = () => { const h = location.hash.slice(1); return PAGES.some(p => p[0] === h) ? h : 'accueil' }
export function App() {
  const s = useGame(), [page, setPage] = useState(current), [paused, setPaused] = useState(false), [settings, setSettings] = useState(false), reduced = useReduced()
  const prev = useRef(s.session?.items), due = dueList(s, today()).length
  useEffect(() => { const f = () => { setPage(current()); scrollTo(0, 0) }, p = () => setPaused(true), r = () => setPaused(false); addEventListener('hashchange', f); addEventListener('fq-pause', p); addEventListener('fq-resume', r); return () => { removeEventListener('hashchange', f); removeEventListener('fq-pause', p); removeEventListener('fq-resume', r) } }, [])
  // Une nouvelle session (première question) s'ouvre toujours, même si la précédente était en pause.
  if (s.session?.items !== prev.current) { prev.current = s.session?.items; if (paused) setPaused(false) }
  useEffect(() => { document.documentElement.classList.toggle('reduce', reduced) }, [reduced])
  const playing = !!s.session && !paused
  useEffect(() => { document.body.style.overflow = playing ? 'hidden' : '' }, [playing])
  const Page = PAGES.find(p => p[0] === page)![3], lvl = levelOf(s.xp)
  return <>
    <a href="#contenu" onClick={e => { e.preventDefault(); document.getElementById('contenu')?.focus() }} className="btn sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50">Aller au contenu</a>
    <div inert={playing}>
      <header className="sticky top-0 z-30 bg-nuit/95"><div className="wrap flex h-[68px] items-center gap-3">
        <a href="#accueil" className="mr-auto flex items-center gap-2.5 text-[22px] font-extrabold no-underline" aria-label="Flag Quest, accueil"><Logo /><span className="max-[360px]:hidden">Flag Quest</span></a>
        <nav aria-label="Navigation principale" className="hidden gap-1 lg:flex">{PAGES.map(([id, t]) => <a key={id} href={'#' + id} aria-current={page === id ? 'page' : undefined} className={`flex min-h-11 items-center gap-2 rounded-xl px-3 font-semibold no-underline ${page === id ? 'bg-cobalt text-white' : 'text-ciel hover:bg-mer hover:text-white'}`}>{t}{id === 'revisions' && due > 0 && <Count n={due} />}</a>)}</nav>
        <nav aria-label="Suivi" className="flex lg:hidden">{PAGES.slice(5).map(([id, t, ic]) => <a key={id} href={'#' + id} aria-label={id === 'revisions' && due ? `${t}, ${due} à faire` : t} aria-current={page === id ? 'page' : undefined} className={`relative grid size-11 place-items-center rounded-xl ${page === id ? 'bg-cobalt' : 'text-ciel'}`}><Icon n={ic} />{id === 'revisions' && due > 0 && <span className="absolute -right-0.5 -top-0.5"><Count n={due} /></span>}</a>)}</nav>
        <span className="num hidden rounded-xl bg-mer px-3 py-2 font-semibold sm:block" title={lvl.title}>Niveau {lvl.n}</span>
        <button className="grid size-11 place-items-center rounded-xl border-0 bg-transparent text-ciel hover:bg-mer hover:text-white" onClick={() => setSettings(true)} aria-label="Réglages"><Icon n="gear" /></button>
      </div></header>
      <main id="contenu" tabIndex={-1} className="min-h-[70vh] pb-28 outline-none lg:pb-16">{!playing && <Page />}</main>
      <footer className="wrap soft pb-28 text-[14px] lg:pb-10"><p>Frontières : Natural Earth, version française. Codes : ISO 3166-1. Populations indicatives et datées. Les tracés ne valent pas prise de position sur les territoires contestés.</p></footer>
      <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 bg-abysse pb-[env(safe-area-inset-bottom)] lg:hidden">{PAGES.slice(0, 5).map(([id, t, ic]) => <a key={id} href={'#' + id} aria-current={page === id ? 'page' : undefined} className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-[13px] font-semibold no-underline ${page === id ? 'text-white' : 'text-ciel'}`}><span className={`rounded-full px-4 py-1 ${page === id ? 'bg-cobalt' : ''}`}><Icon n={ic} /></span>{t}</a>)}</nav>
    </div>
    {playing && <SessionPlayer />}
    {settings && <Settings onClose={() => setSettings(false)} />}
    {s.unlocks.length > 0 && <Unlock key={s.unlocks[0]} id={s.unlocks[0]} more={s.unlocks.length - 1} />}
  </>
}
const Count = ({ n }: { n: number }) => <span className="num grid h-5 min-w-5 place-items-center rounded-full bg-safran px-1 text-[13px] font-bold text-nuit">{n}</span>
/** Un fanion planté sur l'arc d'un globe. */
const Logo = () => <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><path d="M2 32a15 15 0 0 1 30 0z" fill="#2f5bff" /><path d="M7 25c3-2 5 1 8-1s5-1 6-4" stroke="#a9c4ff" strokeWidth="2" fill="none" /><path d="M16 18V2" stroke="#f5f3ea" strokeWidth="2.6" strokeLinecap="round" /><path d="M17 3h13l-4 4.500 4 4.500H17z" fill="#ffad33" /></svg>

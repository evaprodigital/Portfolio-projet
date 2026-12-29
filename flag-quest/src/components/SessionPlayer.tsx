import { useEffect, useRef, useState, type ReactNode } from 'react'
import { actions, getState, useGame } from '../state/store'
import { isOver } from '../domain/progress'
import { STEPS, aheadList, nextLesson, dueList, toCollect } from '../domain/questions'
import { dateOfDay, today } from '../domain/clock'
import { name } from '../domain/countries'
import type { Outcome } from '../domain/types'
import { Exercise } from './Exercise'
import { Flag } from './Flag'
import { Bar, Icon, Modal, plural } from './ui'

const GOOD = ['Exact', 'Bien vu', 'C’est ça', 'Juste']
export function SessionPlayer() {
  const s = useGame(), ses = s.session!, ex = ses.items[ses.i], over = isOver(ses), timed = ses.timeLeft !== undefined, fast = timed || ses.kind === 'test'
  const [done, setDone] = useState<Outcome | null>(null), [note, setNote] = useState<ReactNode>(null), [quit, setQuit] = useState(false)
  const t0 = useRef(performance.now()), main = useRef<HTMLDivElement>(null), answered = useRef(false)
  useEffect(() => { t0.current = performance.now(); answered.current = false; setDone(null); setNote(null); main.current?.scrollTo(0, 0); if (!main.current?.contains(document.activeElement)) main.current?.focus() }, [ex?.uid])
  useEffect(() => { if (!timed || over || quit) return; const i = setInterval(() => actions.tick(1), 1000); return () => clearInterval(i) }, [timed, over, quit])
  if (over) return <Results />
  const next = () => { setDone(null); actions.next() }
  const answer = (o: Outcome, n?: ReactNode) => {
    if (answered.current) return; answered.current = true
    const ms = performance.now() - t0.current
    if (ex.type === 'discover') { actions.answer(ex, o, ms); actions.next(); return }
    setDone(o); setNote(n); actions.answer(ex, o, ms)
    if (fast) setTimeout(() => { if (getState().session && !isOver(getState().session!)) next() }, o.ok ? 450 : ses.kind === 'test' ? 1900 : 1300)
  }
  const step = ses.kind === 'lesson' ? STEPS.findIndex(x => x.type.includes(ex.type)) : -1
  return (
    <div ref={main} tabIndex={-1} className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-nuit outline-none">
      <header className="wrap sticky top-0 z-20 flex items-center gap-4 bg-nuit py-3">
        <button className="btn btn-quiet !px-2" onClick={() => setQuit(true)} aria-label="Quitter la session"><Icon n="x" s={26} /></button>
        {step >= 0 ? <ol className="grid flex-1 grid-cols-5 gap-2" aria-label="Étapes du parcours">{STEPS.map((x, i) => {
          const all = ses.items.filter(e => x.type.includes(e.type)), n = ses.items.slice(0, ses.i).filter(e => x.type.includes(e.type)).length
          return <li key={x.name} aria-current={i === step ? 'step' : undefined}><Bar v={i < step ? 1 : i > step ? 0 : n} max={i === step ? all.length : 1} label={x.name} /><span className={`mt-1 block truncate text-[14px] max-md:hidden ${i === step ? 'font-bold' : 'soft'}`}>{x.name}</span></li>
        })}</ol>
          : timed ? <div className="flex flex-1 items-center justify-center gap-6 text-[22px] font-bold num"><span className="inline-flex items-center gap-2" role="timer"><Icon n="clock" />{ses.timeLeft} s</span><span className="inline-flex items-center gap-2 text-safran"><Icon n="check" />{ses.right}</span></div>
            : <div className="flex-1"><Bar v={ses.i} max={ses.items.length} label="Progression de la session" /></div>}
        {ses.kind === 'test' ? <><span className="num inline-flex items-center gap-1.5 font-bold text-safran"><Icon n="check" />{ses.right}<span className="sr-only"> pays validés</span></span><button className="btn btn-quiet" onClick={() => actions.stop()}><span>Terminer<span className="max-sm:hidden"> le test</span></span></button></> : <span className="num w-16 text-right font-bold">{ses.xp} XP</span>}
      </header>
      {step >= 0 && <p className="wrap soft pb-1 text-[14px] md:hidden">Étape {step + 1} sur 5 : {STEPS[step].name}</p>}
      <main className="wrap scene flex flex-1 flex-col py-4 md:py-6">
        {ex.retry && !done && <p className="soft mb-2 text-center">On réessaie celui-ci</p>}
        <div key={ex.uid} className="flex flex-1 flex-col justify-center"><Exercise ex={ex} done={done} onAnswer={answer} fast={fast} /></div>
      </main>
      <div aria-live="polite" className="sticky bottom-0 z-20">{done && !fast && (
        <div className={`rise ${done.ok ? 'bg-safran' : 'bg-[#ffd9d9]'} on-light text-nuit`}><div className="wrap flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
          <span className={`grid size-12 shrink-0 place-items-center rounded-full ${done.ok ? 'bg-nuit text-safran' : 'bg-corail-fonce text-white'}`}><Icon n={done.ok ? 'check' : 'x'} s={28} /></span>
          <div className="min-w-0 flex-1 basis-[240px]"><p className="text-[20px] font-bold">{done.ok ? GOOD[ses.i % GOOD.length] : ses.kind === 'game' ? 'Pas cette fois' : 'Pas encore. On y reviendra dans un instant.'}</p>{note && <div className="max-w-[78ch] text-[16px] leading-snug">{note}</div>}</div>
          <button autoFocus className="btn btn-xl max-sm:w-full" onClick={next}>Continuer</button></div></div>)}
        {done && fast && <p className={ses.kind === 'test' ? `rise on-light py-3 text-center text-[19px] font-bold text-nuit ${done.ok ? 'bg-safran' : 'bg-[#ffd9d9]'}` : 'sr-only'}>{ses.kind === 'test' ? (done.ok ? `${name(ex.target)} : validé` : `${name(ex.target)} : à apprendre`) : done.ok ? 'Juste' : `Faux : ${name(ex.target)}`}</p>}</div>
      {quit && <Modal label="Quitter la session" onClose={() => setQuit(false)}><h2 className="h-sec pr-10">Faire une pause ?</h2><p className="mt-2">Ta session reste enregistrée à la question {ses.i + 1}. Tu pourras la reprendre depuis l’accueil.</p>
        <div className="mt-6 flex flex-wrap gap-4"><a className="btn" href="#accueil" onClick={() => dispatchEvent(new CustomEvent('fq-pause'))}>Reprendre plus tard</a><button className="btn btn-paper" onClick={() => setQuit(false)}>Continuer à jouer</button><button className="btn btn-quiet" onClick={() => actions.close()}>Arrêter la session</button></div></Modal>}
    </div>
  )
}
function Results() {
  const s = useGame(), ses = s.session!, r = ses.total ? ses.right / ses.total : 1
  const lesson = nextLesson(s), due = dueList(s, today()), test = ses.kind === 'test', won = ses.won ?? [], wait = toCollect(s), ahead = aheadList(s, today())
  const nextDue = Math.min(...Object.values(s.countries).flatMap(c => [c.flag, c.geo]).map(k => k.due ?? Infinity))
  return <div className="fixed inset-0 z-40 grid overflow-y-auto bg-nuit py-8"><div className="wrap m-auto max-w-[760px]">
    <div className="paper turn p-6 text-center md:p-10">
      <h1 className="text-[clamp(30px,5vw,46px)]">{test ? (won.length ? `${plural(won.length, 'pays validé', 'pays validés')}` : 'On part de zéro, et c’est très bien') : ses.timeLeft !== undefined ? `${plural(ses.right, 'bonne réponse', 'bonnes réponses')}` : r === 1 ? 'Sans une erreur' : r >= .7 ? 'Belle traversée' : 'La mer était agitée'}</h1>
      <p className="soft mt-2 text-[18px]">{test ? (won.length ? 'Ils sont dans ta collection. Tu n’auras pas à les réapprendre.' : 'Les leçons t’attendent, quatre pays à la fois.') : `${ses.title} : ${ses.right} sur ${ses.total} du premier coup`}</p>
      {test && won.length > 0 && <ul className="mt-6 flex flex-wrap justify-center gap-2.5">{won.map(id => <li key={id}><Flag id={id} h={won.length > 16 ? 26 : 38} named /></li>)}</ul>}
      <p className="num mx-auto mt-6 w-fit rounded-2xl bg-safran px-6 py-2 text-[26px] font-bold shadow-[0_5px_0_var(--color-safran-fonce)]">+{ses.xp} XP</p>
      {ses.misses.length > 0 && <div className="mt-8"><h2 className="text-[18px]">{test ? 'À apprendre' : 'À revoir'}</h2><ul className="mt-3 flex flex-wrap justify-center gap-3">{ses.misses.slice(0, 10).map(id => <li key={id} className="inline-flex items-center gap-2 rounded-xl bg-[#dfe6f8] px-3 py-2 font-semibold">{id in s.countries && <Flag id={id} h={24} />}{name(id)}</li>)}</ul></div>}
      {ses.kind === 'lesson' && wait.length > 0 ? <p className="mx-auto mt-8 max-w-[52ch]">Pour les collectionner, réponds encore une fois sans indice : tout de suite, ou demain pour mieux les ancrer.</p> : ses.kind !== 'game' && Number.isFinite(nextDue) && nextDue > today() && <p className="mx-auto mt-8 max-w-[52ch]">Prochaine révision conseillée le <b>{new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(dateOfDay(nextDue))}</b>.</p>}
      <div className="mt-8 flex flex-wrap justify-center gap-4">
        {ses.kind === 'lesson' && wait.length > 0 && <button autoFocus className="btn btn-xl" onClick={() => { actions.close(); actions.ahead() }}>Les collectionner maintenant</button>}
        {(ses.kind === 'lesson' || test) && lesson.length > 0 && <button className="btn btn-paper btn-xl" onClick={() => { actions.close(); actions.lesson() }}>{test ? 'Apprendre la suite' : 'Leçon suivante'}</button>}
        {ses.kind === 'review' && !due.length && (wait.length > 0 && ahead.length > 0 ? <button className="btn btn-paper btn-xl" onClick={() => { actions.close(); actions.ahead() }}>Valider la suite</button> : lesson.length > 0 && <button className="btn btn-paper btn-xl" onClick={() => { actions.close(); actions.lesson() }}>Leçon suivante</button>)}
        {ses.kind !== 'lesson' && !test && due.length > 0 && <button className="btn btn-paper btn-xl" onClick={() => { actions.close(); actions.review() }}>{ses.kind === 'review' ? 'Continuer les révisions' : 'Réviser'}</button>}
        <button autoFocus={ses.kind !== 'lesson' || !wait.length} className={`btn btn-xl ${ses.kind === 'lesson' && wait.length ? 'btn-paper' : ''}`} onClick={() => actions.close()}>Terminer</button>
      </div></div></div></div>
}

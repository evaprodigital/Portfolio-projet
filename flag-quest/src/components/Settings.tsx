import { useState } from 'react'
import { actions, getState, useGame, useSync } from '../state/store'
import { now } from '../domain/clock'
import { Modal, fmtDate, plural } from './ui'
export function Settings({ onClose }: { onClose: () => void }) {
  const s = useGame(), sync = useSync(), [msg, setMsg] = useState(''), [txt, setTxt] = useState(''), [sure, setSure] = useState(false)
  const set = s.settings
  return <Modal label="Réglages" onClose={onClose}><h2 className="text-[30px]">Réglages</h2>
    <div className="mt-6 grid gap-x-10 gap-y-7 md:grid-cols-2">
      <Radio legend="Objectif quotidien" value={set.goal} onChange={goal => actions.settings({ goal })} list={[[10, '10 bonnes réponses'], [20, '20 bonnes réponses'], [40, '40 bonnes réponses']]} />
      <Radio legend="Animations" value={set.motion} onChange={motion => actions.settings({ motion })} list={[['auto', 'Suivre mon appareil'], ['reduced', 'Réduire les animations']]} />
      <section><h3 className="text-[18px]">Mode test</h3><p className="soft mt-1">Avance le calendrier du jeu pour essayer les révisions sans attendre. Le jeu se croit le <b>{fmtDate(now())}</b>{set.dayOffset > 0 && `, soit ${plural(set.dayOffset, 'jour')} d’avance`}.</p>
        <div className="mt-3 flex flex-wrap gap-3"><button className="btn" onClick={() => actions.settings({ dayOffset: set.dayOffset + 1 })}>Avancer d’un jour</button>{set.dayOffset > 0 && <button className="btn btn-quiet" onClick={() => actions.settings({ dayOffset: 0 })}>Revenir à aujourd’hui</button>}</div></section>
      <section><h3 className="text-[18px]">Sauvegarde</h3><p className="soft mt-1">{sync === 'synchro' ? 'Ta progression est enregistrée sur ton compte et te suit d’un appareil à l’autre.' : sync === 'connexion' ? 'Connexion à ta sauvegarde…' : 'Ta progression est enregistrée dans ce navigateur.'}</p>
        <button className="btn btn-quiet mt-2 !px-0" onClick={async () => { const j = JSON.stringify(getState()); try { await navigator.clipboard.writeText(j); setMsg('Sauvegarde copiée. Garde-la dans un fichier texte.') } catch { setTxt(j); setMsg('Copie bloquée par le navigateur : le texte est affiché ci-dessous.') } }}>Copier ma sauvegarde</button>
        <label className="block font-semibold" htmlFor="sauv">Restaurer une sauvegarde</label><div className="mt-1 flex gap-2"><input id="sauv" className="min-h-12 w-full rounded-xl border-2 border-papier-bord bg-white px-3" value={txt} onChange={e => setTxt(e.target.value)} placeholder="Colle le texte ici" /><button className="btn" disabled={!txt.trim()} onClick={() => setMsg(actions.import(txt) ? 'Sauvegarde restaurée.' : 'Ce texte n’est pas une sauvegarde Flag Quest.')}>Restaurer</button></div>
        <p className="mt-2 min-h-6 font-semibold" role="status">{msg}</p></section>
    </div>
    <div className="mt-4 border-t-2 border-papier-bord pt-4">{sure ? <div className="flex flex-wrap items-center gap-3"><p className="font-semibold">Effacer toute la progression ? C’est définitif.</p><button className="btn !bg-corail-fonce [--edge:#7c1126]" onClick={() => { actions.reset(); onClose() }}>Tout effacer</button><button className="btn btn-quiet" onClick={() => setSure(false)}>Garder</button></div> : <button className="btn btn-quiet !px-0" onClick={() => setSure(true)}>Recommencer à zéro</button>}</div>
  </Modal>
}
function Radio<T extends string | number>({ legend, value, list, onChange }: { legend: string; value: T; list: [T, string][]; onChange: (v: T) => void }) {
  return <fieldset><legend className="text-[18px] font-bold">{legend}</legend>{list.map(([v, t]) => <label key={v} className="mt-1 flex min-h-11 cursor-pointer items-center gap-3"><input type="radio" className="size-5 accent-cobalt" name={legend} checked={v === value} onChange={() => onChange(v)} />{t}</label>)}</fieldset>
}

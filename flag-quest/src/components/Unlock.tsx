import { useEffect, useRef } from 'react'
import { actions } from '../state/store'
import { CONTENT, name } from '../domain/countries'
import type { Id } from '../domain/types'
import { Flag } from './Flag'
export function Unlock({ id, more }: { id: Id; more: number }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} aria-label={`${name(id)} rejoint ta collection`} onCancel={e => { e.preventDefault(); actions.seenUnlock() }} className="!overflow-visible">
    <div className="relative mx-auto max-w-[430px] px-3">
      <div className="rays pointer-events-none absolute left-1/2 top-1/2 -z-10 -ml-[360px] -mt-[360px] size-[720px] rounded-full" />
      <div className="unlock-card paper p-7 text-center">
        <div className="grid min-h-[210px] place-items-center rounded-2xl bg-[#dfe6f8] p-6"><Flag id={id} h={160} named /></div>
        <h2 className="mt-5 text-[38px]">{name(id)}</h2><p className="soft text-[18px]">{CONTENT[id].capital}</p>
        <p className="mx-auto mt-3 w-fit rounded-xl bg-safran px-4 py-1.5 font-bold">Drapeau planté, +100 XP</p>
        <button autoFocus className="btn btn-xl mt-6 w-full" onClick={() => actions.seenUnlock()}>{more ? `Suivant (encore ${more})` : 'Ajouter à ma collection'}</button>
      </div></div></dialog>
}

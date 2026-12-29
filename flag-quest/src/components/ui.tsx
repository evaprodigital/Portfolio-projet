import { useEffect, useRef, type ReactNode } from 'react'
import { useGame } from '../state/store'

const P: Record<string, string> = {
  home: 'M3 11.5 12 4l9 7.5M6 10v10h12V10', map: 'M9 4 3 6.5v13.5L9 17.5l6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20', learn: 'M6 21V4M6 5h12l-3 4 3 4H6',
  play: 'M8 5.5v13l11-6.5z', book: 'M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v6H4zM13 14h7v6h-7z', chart: 'M4 20h16M7 16v-5M12 16V6M17 16v-8', repeat: 'M4 11a8 8 0 0 1 14-4l2 2M20 4v5h-5M20 13a8 8 0 0 1-14 4l-2-2M4 20v-5h5',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', x: 'M6 6l12 12M18 6 6 18', check: 'M5 12.5l4.5 4.5L19 7.5', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', bulb: 'M9 18h6M10 21h4M8.5 14.5A6 6 0 1 1 15.500 14.5L15 16H9z', flame: 'M12 3c1 4 5 5.500 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 1.500 1.500 2 2 2 .5-3-.5-5 1-8z', star: 'M12 4l2.400 5.200 5.600.600-4.200 3.800 1.200 5.600L12 16.400 7 19.200l1.200-5.600L4 9.800l5.600-.600z', clock: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.500l3 2', next: 'M9 5l7 7-7 7', prev: 'M15 5l-7 7 7 7', pin: 'M12 21s6.500-6 6.500-11a6.500 6.500 0 0 0-13 0c0 5 6.500 11 6.500 11zM12 12.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', cup: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4c0 3 1.500 5 4 5M16 6h4c0 3-1.500 5-4 5M12 14v4M8 20h8',
}
export const Icon = ({ n, s = 22 }: { n: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d={P[n]} /></svg>
)
export function Bar({ v, max = 1, label, gold }: { v: number; max?: number; label: string; gold?: boolean }) {
  const p = max ? Math.min(100, v / max * 100) : 0
  return <div className={`track ${gold ? 'gold' : ''}`} role="progressbar" aria-label={label} aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: p + '%' }} /></div>
}
export function useReduced() {
  const m = useGame().settings.motion
  return m === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches
}
export function Modal({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return (
    <dialog ref={ref} aria-label={label} onCancel={e => { e.preventDefault(); onClose() }} onClick={e => { if (e.target === ref.current) onClose() }}>
      <div className="paper relative mb-2 p-5 md:p-8">
        <button className="btn btn-quiet absolute right-2 top-2 z-10 !px-3" onClick={onClose} aria-label="Fermer"><Icon n="x" /></button>
        {children}
      </div>
    </dialog>
  )
}
export const pct = (x: number) => `${Math.round(x * 100)} %`
export const plural = (n: number, one: string, many = one + 's') => `${n} ${Math.abs(n) < 2 ? one : many}`
export const fmtDate = (t: number) => new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }).format(t)

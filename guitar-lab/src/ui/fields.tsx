import { useEffect, useState, type ReactNode } from 'react';
import { useEditor } from '../store/editor';

export function Slider({ label, value, min, max, step = 1, unit = '', onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  return <label className="slider"><span>{label}</span><output>{Number(value.toFixed(step < 1 ? 1 : 0)).toLocaleString('fr-FR')}{unit}</output>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} onPointerUp={() => useEditor.getState().endGesture()} /></label>;
}
export function Num({ label, value, unit, min, disabled, onChange }: { label: string; value: number; unit: string; min?: number; disabled?: boolean; onChange: (v: number) => void }) {
  const [t, setT] = useState(''), [on, setOn] = useState(false), shown = String(Math.round(value * 10) / 10);
  useEffect(() => { if (!on) setT(shown); }, [shown, on]);
  return <label className="num"><span>{label}</span><input type="number" step={1} min={min} disabled={disabled} value={on ? t : shown} onFocus={() => { setT(shown); setOn(true); }} onBlur={() => setOn(false)}
    onChange={(e) => { setT(e.target.value); const v = parseFloat(e.target.value); if (Number.isFinite(v) && (min === undefined || v >= min)) onChange(v); }} /><em>{unit}</em></label>;
}
export const Section = ({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) => <section className="sec"><div className="row"><h3>{title}</h3>{action}</div>{children}</section>;
export function Segments<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string; disabled?: boolean }[]; onChange: (v: T) => void; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{options.map((o) => <button key={o.id} aria-pressed={o.id === value} disabled={o.disabled} onClick={() => onChange(o.id)}>{o.label}</button>)}</div>;
}
export function Ib({ label, children, ...p }: { label: string; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className="ib" aria-label={label} title={label} {...p}>{children}</button>;
}

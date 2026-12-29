import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Plus, Star, Trash2 } from 'lucide-react';
import { PALETTES } from '../catalog/presets';
import { hexRgb } from '../engine/noise';
import { useEditor } from '../store/editor';
import { useUi } from '../store/ui';

const toHex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
function toHsv(hex: string): [number, number, number] {
  const [r, g, b] = hexRgb(hex).map((v) => v / 255), M = Math.max(r, g, b), d = M - Math.min(r, g, b);
  const h = !d ? 0 : M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, M ? d / M : 0, M];
}
function fromHsv(h: number, s: number, v: number) {
  const f = (n: number) => { const k = (n + h / 60) % 6; return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255; };
  return toHex(f(5), f(3), f(1));
}

export function ColorPicker({ value, onChange, label = 'Couleur' }: { value: string; onChange: (c: string) => void; label?: string }) {
  const [hsv, setHsv] = useState(() => toHsv(value)), [hex, setHex] = useState(value), pad = useRef<HTMLDivElement>(null);
  const { favorites, palettes, toggleFavorite, setPalettes } = useUi();
  useEffect(() => { setHex(value); setHsv((h) => (fromHsv(...h) === value ? h : ((n) => [n[1] && n[2] ? n[0] : h[0], n[1], n[2]] as [number, number, number])(toHsv(value)))); }, [value]);
  const push = (h: [number, number, number]) => { setHsv(h); onChange(fromHsv(...h)); };
  const drag = (e: PointerEvent) => {
    if (e.type === 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId); else if (!e.buttons) return;
    const r = pad.current!.getBoundingClientRect();
    push([hsv[0], Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]);
  };
  const done = () => useEditor.getState().endGesture();
  const rgb = hexRgb(value), starred = favorites.includes(value);
  const Sw = ({ c, onRemove }: { c: string; onRemove?: () => void }) => (
    <button className="sw" aria-label={`Couleur ${c}`} title={onRemove ? `${c} (Suppr pour retirer)` : c} aria-pressed={c === value} style={{ background: c }} onClick={() => { onChange(c); done(); }} onKeyDown={(e) => { if (onRemove && (e.key === 'Delete' || e.key === 'Backspace')) { e.stopPropagation(); onRemove(); } }} onContextMenu={(e) => { if (onRemove) { e.preventDefault(); onRemove(); } }} />
  );
  return (
    <div className="picker">
      <div ref={pad} className="pad" role="slider" tabIndex={0} aria-label={`${label} : saturation et luminosité`} aria-valuetext={value} aria-valuenow={Math.round(hsv[2] * 100)} style={{ background: `linear-gradient(#0000,#000),linear-gradient(90deg,#fff,hsl(${hsv[0]} 100% 50%))` }}
        onPointerDown={drag} onPointerMove={drag} onPointerUp={done}
        onKeyDown={(e) => { const d = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, 0.02], ArrowDown: [0, -0.02] }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); push([hsv[0], Math.min(1, Math.max(0, hsv[1] + d[0])), Math.min(1, Math.max(0, hsv[2] + d[1]))]); } }}>
        <i style={{ left: `${hsv[1] * 100}%`, top: `${100 - hsv[2] * 100}%`, background: value }} />
      </div>
      <input className="hue" type="range" min={0} max={359} value={Math.round(hsv[0])} aria-label={`${label} : teinte`} onChange={(e) => push([+e.target.value, hsv[1] || 0.7, hsv[2] || 0.8])} onPointerUp={done} />
      <div className="codes">
        <label><span>HEX</span><input id={`hex-${label}`} value={hex} maxLength={7} spellCheck={false} onChange={(e) => { const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`; setHex(v); if (/^#[\da-f]{6}$/i.test(v)) onChange(v.toLowerCase()); }} onBlur={() => setHex(value)} /></label>
        {(['R', 'V', 'B'] as const).map((n, i) => <label key={n}><span>{n}</span><input type="number" min={0} max={255} value={rgb[i]} aria-label={['Rouge', 'Vert', 'Bleu'][i]} onChange={(e) => { const q = [...rgb]; q[i] = +e.target.value; onChange(toHex(q[0], q[1], q[2])); }} /></label>)}
        <button className="ib" aria-pressed={starred} aria-label={starred ? 'Retirer des favoris' : 'Ajouter aux favoris'} title={starred ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={() => toggleFavorite(value)}><Star size={17} fill={starred ? 'currentColor' : 'none'} /></button>
      </div>
      {favorites.length > 0 && <div className="pal"><span>Favoris</span><div className="sws">{favorites.map((c) => <Sw key={c} c={c} onRemove={() => toggleFavorite(c)} />)}</div></div>}
      {PALETTES.map((p) => <div className="pal" key={p.name}><span>{p.name}</span><div className="sws">{p.colors.map((c) => <Sw key={c} c={c} />)}</div></div>)}
      {palettes.map((p, i) => (
        <div className="pal" key={i}>
          <div className="row"><input className="ghost" aria-label="Nom de la palette" value={p.name} onChange={(e) => setPalettes(palettes.map((q, j) => (j === i ? { ...q, name: e.target.value } : q)))} />
            <button className="ib s" aria-label={`Supprimer la palette ${p.name}`} title="Supprimer la palette" onClick={() => setPalettes(palettes.filter((_, j) => j !== i))}><Trash2 size={15} /></button></div>
          <div className="sws">{p.colors.map((c) => <Sw key={c} c={c} onRemove={() => setPalettes(palettes.map((q, j) => (j === i ? { ...q, colors: q.colors.filter((x) => x !== c) } : q)))} />)}
            <button className="sw add" aria-label={`Ajouter la couleur actuelle à ${p.name}`} title="Ajouter la couleur actuelle" onClick={() => setPalettes(palettes.map((q, j) => (j === i && !q.colors.includes(value) ? { ...q, colors: [...q.colors, value] } : q)))}><Plus size={15} /></button></div>
        </div>
      ))}
      <button className="link" onClick={() => setPalettes([...palettes, { name: `Ma palette ${palettes.length + 1}`, colors: [value] }])}><Plus size={15} /> Créer une palette avec cette couleur</button>
    </div>
  );
}

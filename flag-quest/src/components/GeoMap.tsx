import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { geoAzimuthalEqualArea, geoDistance, geoNaturalEarth1, geoPath, geoArea } from 'd3-geo'
import { select } from 'd3-selection'
import 'd3-transition'
import { easeCubicInOut } from 'd3-ease'
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom'
import type { GeoPermissibleObjects } from 'd3-geo'
import { EUROPE_GEO, TINY, WORLD, type Geo } from '../domain/geo'
import { BY_ID, isTiny, name } from '../domain/countries'
import type { Id } from '../domain/types'
import { Icon, useReduced } from './ui'

export interface Pick { lon: number; lat: number; id: Id | null }
export type Focus = { key: string } & ({ ids: Id[] } | { center: [number, number]; zoom: number } | { box: [number, number, number, number] } | { all: true })
interface Props {
  scope: 'europe' | 'world'
  fill: (id: Id) => string
  label: string
  onPick?: (p: Pick) => void
  onHover?: (id: Id | null) => void
  names?: 'none' | 'auto' | Id[]
  focus?: Focus
  marks?: { from?: [number, number]; to?: [number, number]; ok?: boolean }
  className?: string
  children?: ReactNode
}
const SEAS: Record<string, [string, number, number, number][]> = {
  europe: [['Océan Atlantique', -18, 47, 0], ['Mer Méditerranée', 18, 34.6, 0], ['Mer du Nord', 2.9, 56.6, 1.2], ['Mer Baltique', 19.4, 56.6, 1.6], ['Mer Noire', 34.5, 43.3, 0], ['Mer de Norvège', 1, 66.5, 0], ['Mer Adriatique', 16, 42.6, 2.5], ['Mer Égée', 25, 38.6, 3]],
  world: [['Océan Pacifique', -135, 5, 0], ['Océan Atlantique', -35, 28, 0], ['Océan Indien', 78, -25, 0], ['Océan Austral', 20, -62, 0]],
}
/** Plus grand polygone : évite que les territoires lointains faussent le cadrage. */
const mainland = (f: Geo): GeoPermissibleObjects => f.geometry.type === 'Polygon' ? f : {
  type: 'Polygon', coordinates: f.geometry.coordinates.reduce((a, b) => geoArea({ type: 'Polygon', coordinates: a }) > geoArea({ type: 'Polygon', coordinates: b }) ? a : b),
}
const Land = memo(function Land({ paths, all, fill, k }: { paths: { id: Id; d: string }[]; all: string; fill: (id: Id) => string; k: number }) {
  return <>
    <path className="relief" d={all} transform={`translate(0 ${5 / k})`} />
    {paths.map(p => <path key={p.id} data-id={p.id} d={p.d} className={`c ${fill(p.id)}`} />)}
  </>
})

export function GeoMap({ scope, fill, label, onPick, onHover, names = 'none', focus, marks, className = '', children }: Props) {
  const box = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null)
  const [[w, h], setSize] = useState([0, 0])
  const [t, setT] = useState<ZoomTransform>(zoomIdentity)
  const [kb, setKb] = useState(false)
  const reduced = useReduced()
  const zb = useRef<ZoomBehavior<SVGSVGElement, unknown>>(null)
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize([Math.round(e.contentRect.width), Math.round(e.contentRect.height)]))
    ro.observe(box.current!); return () => ro.disconnect()
  }, [])
  const geo = scope === 'world' ? WORLD : EUROPE_GEO
  const { proj, path, paths, all } = useMemo(() => {
    const pad = 12
    const proj = scope === 'world'
      ? geoNaturalEarth1().fitExtent([[pad, pad], [Math.max(w, 40) - pad, Math.max(h, 40) - pad]], { type: 'MultiPoint', coordinates: [[-179, 0], [179, 0], [0, 83], [0, -58]] })
      : geoAzimuthalEqualArea().rotate([-13, -52]).clipAngle(100).fitExtent([[pad, pad], [Math.max(w, 40) - pad, Math.max(h, 40) - pad]], { type: 'MultiPoint', coordinates: [[-23, 64], [-10, 36], [27, 34.6], [41, 45], [30, 71], [5, 71], [40, 60]] })
    proj.precision(0.4)
    const path = geoPath(proj).digits(1)
    const paths = w ? geo.map(f => ({ id: f.properties.id, d: path(f) ?? '' })).filter(p => p.d) : []
    return { proj, path, paths, all: paths.map(p => p.d).join('') }
  }, [scope, w, h, geo])

  useEffect(() => {
    if (!w) return
    const z = d3zoom<SVGSVGElement, unknown>().scaleExtent([1, scope === 'world' ? 14 : 60]).extent([[0, 0], [w, h]])
      .translateExtent(scope === 'world' ? [[-w * .1, -h * .1], [w * 1.1, h * 1.1]] : [[-w * .5, -h * .6], [w * 2.2, h * 1.5]])
      .on('zoom', e => setT(e.transform))
    zb.current = z
    const s = select(svg.current!)
    s.call(z).on('dblclick.zoom', null)
    return () => { s.on('.zoom', null) }
  }, [w, h, scope])

  const go = useCallback((to: ZoomTransform, ms = 900) => {
    if (!zb.current || !svg.current) return
    const s = select(svg.current)
    if (reduced || !ms) s.call(zb.current.transform, to)
    else s.transition().duration(ms).ease(easeCubicInOut).call(zb.current.transform, to)
  }, [reduced])
  const first = useRef(true)
  useEffect(() => {
    if (!w) return
    let to = zoomIdentity
    if (focus && 'center' in focus) {
      const p = proj(focus.center)!
      to = zoomIdentity.translate(w / 2, h / 2).scale(focus.zoom).translate(-p[0], -p[1])
    } else if (focus && ('ids' in focus || 'box' in focus)) {
      let b = [[Infinity, Infinity], [-Infinity, -Infinity]]
      const add = (c: [[number, number], [number, number]]) => { b = [[Math.min(b[0][0], c[0][0]), Math.min(b[0][1], c[0][1])], [Math.max(b[1][0], c[1][0]), Math.max(b[1][1], c[1][1])]] }
      if ('box' in focus) { const [x0, y0, x1, y1] = focus.box; add(path.bounds({ type: 'MultiPoint', coordinates: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [(x0 + x1) / 2, y1]] })) }
      else for (const id of focus.ids) { const f = geo.find(g => g.properties.id === id); if (f) add(path.bounds(mainland(f))) }
      const k = Math.max(1, Math.min(scope === 'world' ? 8 : 26, .82 / Math.max((b[1][0] - b[0][0]) / w, (b[1][1] - b[0][1]) / h)))
      to = zoomIdentity.translate(w / 2, h / 2).scale(k).translate(-(b[0][0] + b[1][0]) / 2, -(b[0][1] + b[1][1]) / 2)
    }
    go(to, first.current ? 0 : 900); first.current = false
    // eslint-disable-next-line
  }, [focus?.key, w, h, scope])

  const pickAt = (x: number, y: number, id: Id | null) => {
    const [px, py] = t.invert([x, y]); const c = proj.invert?.([px, py])
    if (c && onPick) onPick({ lon: c[0], lat: c[1], id })
  }
  const idAt = (x: number, y: number) => {
    const r = svg.current!.getBoundingClientRect()
    return (document.elementFromPoint(r.left + x, r.top + y) as HTMLElement | null)?.dataset?.id ?? null
  }
  const key = (e: React.KeyboardEvent) => {
    const z = zb.current, s = select(svg.current!); if (!z) return
    const step = 46 / t.k, mv: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
    if (mv[e.key]) { s.call(z.translateBy, ...mv[e.key]); setKb(true) }
    else if (e.key === '+' || e.key === '=') { s.call(z.scaleBy, 1.5); setKb(true) }
    else if (e.key === '-') { s.call(z.scaleBy, 1 / 1.5); setKb(true) }
    else if (e.key === 'Enter' && onPick) pickAt(w / 2, h / 2, idAt(w / 2, h / 2))
    else return
    e.preventDefault(); e.stopPropagation()
  }
  const visible = (c: [number, number]) => { const r = proj.rotate(); return scope === 'world' || geoDistance([-r[0], -r[1]], c) < 1.4 }
  const at = (c: [number, number]) => { const p = proj(c); return p && visible(c) ? t.apply(p) : null }

  const labels = useMemo(() => {
    if (names === 'none' || !w) return []
    const list = names === 'auto' ? geo.map(f => f.properties.id) : names
    const placed: [number, number, number][] = []
    const sorted = names === 'auto' ? [...list].sort((a, b) => (BY_ID[b]?.area ?? 0) - (BY_ID[a]?.area ?? 0)) : [...new Set(list)]
    return sorted.flatMap((id, i) => {
      const c = BY_ID[id]; if (!c || (names === 'auto' && !c.sovereign && t.k < 6 && c.area < 1e5)) return []
      const p = at(c.label); if (!p) return []
      const [x, y] = p
      if (x < -60 || y < -20 || x > w + 60 || y > h + 20) return []
      const n = name(id), half = n.length * 3.7
      const px = Math.sqrt(c.area) / 6371 * proj.scale() * t.k
      if (names === 'auto' && px < (isTiny(id) ? 0.9 : half * 1.25)) return []
      if (i > 0 && placed.some(q => Math.abs(q[0] - x) < q[2] + half && Math.abs(q[1] - y) < 15)) return []
      placed.push([x, y, half]); return [{ id, n, x, y: isTiny(id) ? y - 13 : marks?.to && i === 0 ? y - 16 : y + 4 }]
    })
    // eslint-disable-next-line
  }, [names, t, w, h, proj, marks])
  const A = marks?.from && at(marks.from), B = marks?.to && at(marks.to)

  return (
    <div ref={box} className={`map ${onPick ? 'pick' : ''} ${className}`}>
      <svg ref={svg} tabIndex={0} role="application" aria-label={`${label}. Flèches pour se déplacer, plus et moins pour zoomer${onPick ? ', Entrée pour valider le point au centre de la mire' : ''}.`}
        onKeyDown={key} onPointerDown={() => setKb(false)}
        onPointerMove={onHover ? e => { if (e.pointerType === 'mouse') onHover((e.target as SVGElement).dataset?.id ?? null) } : undefined} onPointerLeave={() => onHover?.(null)}
        onClick={e => { const r = svg.current!.getBoundingClientRect(); if (e.detail === 0) return; pickAt(e.clientX - r.left, e.clientY - r.top, (e.target as SVGElement).dataset?.id ?? null) }}>
        {SEAS[scope].map(([n, x, y, min]) => { const p = at([x, y]); return p && t.k >= min && (w > 560 || t.k > 1.5) && <text key={n} className="sea" x={p[0]} y={p[1]}>{n}</text> })}
        <g transform={t.toString()}><Land paths={paths} all={all} fill={fill} k={scope === 'world' ? t.k * 1.8 : t.k} /></g>
        {scope === 'europe' && t.k > 1.8 && paths.filter(p => isTiny(p.id) && BY_ID[p.id].sovereign).map(p => { const q = at(BY_ID[p.id].label); return q && <circle key={p.id} className="tiny" cx={q[0]} cy={q[1]} r={Math.max(8, Math.sqrt(BY_ID[p.id].area) / 6371 * proj.scale() * t.k * .8)} /> })}
        {labels.map(l => <text key={l.id} x={l.x} y={l.y}>{l.n}</text>)}
        {A && B && <line x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} stroke="#0b1a4d" strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round" />}
        {B && <><circle className="ping" cx={B[0]} cy={B[1]} r="13" fill="none" stroke="#0b1a4d" strokeWidth="2.5" /><circle cx={B[0]} cy={B[1]} r="5" fill="#0b1a4d" stroke="#fff" strokeWidth="2" /></>}
        {A && <g transform={`translate(${A[0]} ${A[1]})`}><path d="M0 0C-11-13-12-19-12-23a12 12 0 0 1 24 0c0 4-1 10-12 23z" fill={marks?.ok ? '#ffad33' : '#b3203a'} stroke="#fff" strokeWidth="2" /><path d={marks?.ok ? 'M-5-23l4 4 7-8' : 'M-4-27l8 8M4-27l-8 8'} stroke={marks?.ok ? '#0b1a4d' : '#fff'} strokeWidth="2.5" fill="none" strokeLinecap="round" /></g>}
        {kb && onPick && <g stroke="#0b1a4d" strokeWidth="3" fill="none"><circle cx={w / 2} cy={h / 2} r="15" /><path d={`M${w / 2 - 24} ${h / 2}h16M${w / 2 + 8} ${h / 2}h16M${w / 2} ${h / 2 - 24}v16M${w / 2} ${h / 2 + 8}v16`} /></g>}
      </svg>
      {children}
      <div className="map-ctl">
        <button onClick={() => select(svg.current!).transition().duration(reduced ? 0 : 250).call(zb.current!.scaleBy, 1.8)} aria-label="Zoomer"><Icon n="plus" /></button>
        <button onClick={() => select(svg.current!).transition().duration(reduced ? 0 : 250).call(zb.current!.scaleBy, 1 / 1.8)} aria-label="Dézoomer"><Icon n="minus" /></button>
        <button onClick={() => go(zoomIdentity, 500)} aria-label="Voir toute la carte"><Icon n="full" /></button>
      </div>
    </div>
  )
}
/** Silhouette d'un pays, pour les cartes verrouillées. */
export const Silhouette = memo(function Silhouette({ id, size = 90 }: { id: Id; size?: number }) {
  const d = useMemo(() => {
    const f = (TINY.find(g => g.properties.id === id) ?? EUROPE_GEO.find(g => g.properties.id === id))!
    const m = id === 'RUS' || id === 'MLT' ? f : mainland(f), c = BY_ID[id].label
    return geoPath(geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).fitSize([size, size], m)).digits(1)(m) ?? ''
  }, [id, size])
  return <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true"><path d={d} fill="currentColor" /></svg>
})

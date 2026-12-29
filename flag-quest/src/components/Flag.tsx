import { CONTENT, the } from '../domain/countries'
import type { Id } from '../domain/types'
const files = import.meta.glob('../data/flags/*.svg', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>
interface F { url: string; ratio: number }
export const FLAGS: Record<Id, F> = Object.fromEntries(Object.entries(files).map(([p, svg]) => {
  const [, W, H] = svg.match(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+) ([\d.]+)"/)!.map(Number)
  // Largeur et hauteur explicites : nécessaires pour dessiner le SVG dans un canvas.
  const sized = svg.replace('<svg ', `<svg width="${Math.round(W / H * 400)}" height="400" `)
  return [p.match(/(\w+)\.svg$/)![1], { url: `data:image/svg+xml,${encodeURIComponent(sized)}`, ratio: W / H }]
}))
/** Description sans le nom du pays : le texte alternatif ne doit pas donner la réponse pendant un quiz. */
export const describeFlag = (id: Id) => `Drapeau aux couleurs ${CONTENT[id]?.colors.join(', ') ?? ''}`
export function Flag({ id, h = 80, named, className = '' }: { id: Id; h?: number; named?: boolean; className?: string }) {
  const f = FLAGS[id]
  return <img className={`flag ${className}`} src={f.url} alt={named ? `Drapeau : ${the(id)}` : describeFlag(id)} width={Math.round(h * f.ratio)} height={h} style={{ height: 'auto', maxWidth: '100%', aspectRatio: f.ratio }} draggable={false} />
}
/** Drapeau qui flotte : découpé en bandes verticales décalées dans le temps. */
export function WavingFlag({ id, named, still }: { id: Id; named?: boolean; still?: boolean }) {
  const f = FLAGS[id], N = 22
  if (still) return <Flag id={id} h={260} named={named} />
  return (
    <div className="wave mx-auto" role="img" aria-label={named ? `Drapeau : ${the(id)}` : describeFlag(id)} style={{ aspectRatio: f.ratio, width: `min(100%, ${Math.round(260 * f.ratio)}px)` }}>
      {Array.from({ length: N }, (_, i) => <i key={i} style={{ ['--i' as string]: i, backgroundImage: `url("${f.url}")`, backgroundSize: `${N * 100}% 100%`, backgroundPosition: `${i / (N - 1) * 100}% 0` }} />)}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { geoEquirectangular, geoGraticule10, geoOrthographic, geoPath } from 'd3-geo'
import { AmbientLight, BufferGeometry, CanvasTexture, DirectionalLight, Group, Line, LineBasicMaterial, Mesh, MeshLambertMaterial, MeshPhongMaterial, PerspectiveCamera, Scene, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, WebGLRenderer } from 'three'
import { WORLD } from '../domain/geo'
import { BY_ID, GROUPS } from '../domain/countries'
import { FLAGS } from './Flag'
import type { Id } from '../domain/types'
import { useReduced } from './ui'

interface Props { won: Id[]; learning: Id[]; targets: Id[] }
const color = (id: Id, p: Props) => p.won.includes(id) ? '#ffad33' : p.learning.includes(id) ? '#7ea6ff' : '#f5f3ea'

function paint(p: Props, W: number) {
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = W / 2; return c }
  const proj = geoEquirectangular().scale(W / 2 / Math.PI).translate([W / 2, W / 4])
  const top = mk(), edge = mk(), sea = mk()
  const a = top.getContext('2d')!, b = edge.getContext('2d')!, c = sea.getContext('2d')!
  const pa = geoPath(proj, a), pb = geoPath(proj, b), pc = geoPath(proj, c)
  for (const f of WORLD) { a.beginPath(); pa(f); a.fillStyle = a.strokeStyle = color(f.properties.id, p); a.lineWidth = 1.5; a.fill(); a.stroke() }
  a.strokeStyle = '#8ea2dc'; a.lineWidth = W / 2400
  a.beginPath(); for (const f of WORLD) pa(f); a.stroke()
  b.fillStyle = '#7f96dd'; b.beginPath(); for (const f of WORLD) pb(f); b.fill()
  c.fillStyle = '#1d42a8'; c.fillRect(0, 0, W, W / 2); c.strokeStyle = 'rgba(169,196,255,.28)'; c.lineWidth = W / 1800; c.beginPath(); pc(geoGraticule10()); c.stroke()
  return { top, edge, sea }
}
const pos = (lon: number, lat: number, r: number) => {
  const l = lon * Math.PI / 180, p = lat * Math.PI / 180
  return new Vector3(Math.cos(p) * Math.cos(l) * r, Math.sin(p) * r, -Math.cos(p) * Math.sin(l) * r)
}
function flagCanvas(id: Id | null): Promise<{ c: HTMLCanvasElement; ratio: number }> {
  const ratio = id ? FLAGS[id].ratio : 1.4, H = 96, pad = 5, c = document.createElement('canvas')
  c.height = H; c.width = Math.round((H - 2 * pad) * ratio + 2 * pad)
  const g = c.getContext('2d')!
  g.fillStyle = id ? '#fff' : '#2f5bff'; g.fillRect(0, 0, c.width, H)
  if (!id) { g.strokeStyle = '#fff'; g.lineWidth = 12; g.strokeRect(6, 6, c.width - 12, H - 12); return Promise.resolve({ c, ratio: c.width / H }) }
  return new Promise(ok => { const im = new Image(); im.onload = () => { g.drawImage(im, pad, pad, c.width - 2 * pad, H - 2 * pad); ok({ c, ratio: c.width / H }) }; im.onerror = () => ok({ c, ratio: c.width / H }); im.src = FLAGS[id].url })
}

export function Globe(props: Props) {
  const host = useRef<HTMLDivElement>(null)
  const reduced = useReduced()
  const [flat, setFlat] = useState(false)
  const sig = props.won.join() + '|' + props.learning.join()
  useEffect(() => {
    const el = host.current!
    if (flat) return
    const small = Math.min(innerWidth, innerHeight) < 600 || (navigator.hardwareConcurrency ?? 8) <= 2
    let r: WebGLRenderer
    try { r = new WebGLRenderer({ antialias: !small, alpha: true, powerPreference: 'low-power' }) } catch { setFlat(true); return }
    r.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2))
    el.append(r.domElement); r.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab'
    const scene = new Scene(), cam = new PerspectiveCamera(30, 1, .1, 20), tilt = new Group(), globe = new Group()
    tilt.add(globe); scene.add(tilt)
    const texs = paint(props, small ? 2048 : 4096)
    const tx = (c: HTMLCanvasElement) => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t }
    const seg = small ? 48 : 80
    globe.add(new Mesh(new SphereGeometry(1, seg, seg), new MeshPhongMaterial({ map: tx(texs.sea), shininess: 22, specular: 0x24408f })))
    // Relief : des couches de « papier » empilées, la dernière porte les pays.
    const edge = tx(texs.edge), N = small ? 4 : 8
    for (let i = 0; i < N; i++) globe.add(new Mesh(new SphereGeometry(1.003 + i * .016 / N, seg, seg), new MeshLambertMaterial({ map: edge, alphaTest: .5 })))
    globe.add(new Mesh(new SphereGeometry(1.02, seg, seg), new MeshLambertMaterial({ map: tx(texs.top), alphaTest: .5 })))
    scene.add(new AmbientLight(0xd5e0ff, 2.1)); const sun = new DirectionalLight(0xffffff, 2.2); sun.position.set(-2.2, 2.4, 3); scene.add(sun)
    let alive = true
    for (const id of new Set([...props.won, ...props.targets])) {
      const won = props.won.includes(id), [lon, lat] = BY_ID[id].label, hgt = won ? 1.11 : 1.07
      globe.add(new Line(new BufferGeometry().setFromPoints([pos(lon, lat, 1.02), pos(lon, lat, hgt + .03)]), new LineBasicMaterial({ color: won ? 0xffffff : 0x0b1a4d })))
      void flagCanvas(won ? id : null).then(({ c, ratio }) => {
        if (!alive) return
        const s = new Sprite(new SpriteMaterial({ map: tx(c) })), n = props.won.length, k = won ? (n > 24 ? .034 : n > 10 ? .052 : .078) : n > 10 ? .026 : .042
        s.center.set(0, 0); s.scale.set(k * ratio, k, 1); s.position.copy(pos(lon, lat, hgt)); globe.add(s); if (still) draw()
      })
    }
    let lon = 14, lat = 40, vx = 0, drag: [number, number] | null = null, idle = 0, raf = 0, seen = true
    const still = reduced
    const size = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; cam.position.z = w < h * .95 ? 3.95 * Math.min(1.25, h / w) : 3.95; cam.updateProjectionMatrix(); if (still) draw() }
    const draw = () => { globe.rotation.y = -Math.PI / 2 - lon * Math.PI / 180; tilt.rotation.x = lat * Math.PI / 180; r.render(scene, cam) }
    const t0 = performance.now(); let last = t0
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop); if (!seen || document.hidden) { last = t; return }
      const dt = Math.min(.05, (t - last) / 1000); last = t
      if (!drag) { lon += vx * dt; vx *= .95; idle += dt; if (idle > 2.5) { const aim = 14 + Math.sin((t - t0) / 9000) * 26; const gap = ((aim - lon + 540) % 360) - 180; lon += gap * dt * .6; lat += (40 - lat) * dt * .6 } }
      draw()
    }
    const c = r.domElement
    const down = (e: PointerEvent) => { drag = [e.clientX, e.clientY]; vx = 0; idle = 0; c.setPointerCapture(e.pointerId); c.style.cursor = 'grabbing' }
    const move = (e: PointerEvent) => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; lon -= dx * .28; vx = -dx * 10; if (e.pointerType === 'mouse') lat = Math.max(-60, Math.min(75, lat + dy * .25)); drag = [e.clientX, e.clientY]; if (still) draw() }
    const up = () => { drag = null; idle = 0; c.style.cursor = 'grab' }
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up)
    c.addEventListener('webglcontextlost', () => setFlat(true))
    const ro = new ResizeObserver(size); ro.observe(el); size()
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting }); io.observe(el)
    if (!still) raf = requestAnimationFrame(loop); else draw()
    return () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); scene.traverse(o => { const m = o as Mesh; m.geometry?.dispose?.(); const mat = m.material as MeshLambertMaterial | undefined; mat?.map?.dispose(); mat?.dispose?.() }); r.dispose(); c.remove() }
    // eslint-disable-next-line
  }, [sig, reduced, flat])
  return <div ref={host} className="h-full w-full" role="img" aria-label={`Globe terrestre. ${props.won.length ? `Drapeaux plantés : ${props.won.map(id => BY_ID[id].fr).join(', ')}` : `Dix drapeaux vierges attendent sur ${GROUPS[0].ids.length} pays d’Europe`}`}>{flat && <FlatGlobe {...props} />}</div>
}
/** Repli 2D quand WebGL est indisponible. */
function FlatGlobe(p: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!, S = 900; c.width = c.height = S
    const path = geoPath(geoOrthographic().rotate([-14, -34]).scale(S / 2 - 8).translate([S / 2, S / 2]), g)
    g.beginPath(); path({ type: 'Sphere' }); g.fillStyle = '#1d42a8'; g.fill(); g.strokeStyle = 'rgba(169,196,255,.28)'; g.beginPath(); path(geoGraticule10()); g.stroke()
    for (const f of WORLD) { g.beginPath(); path(f); g.fillStyle = color(f.properties.id, p); g.fill(); g.strokeStyle = '#8ea2dc'; g.stroke() }
  })
  return <canvas ref={ref} className="mx-auto block h-full max-w-full object-contain" />
}

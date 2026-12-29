/** Poignées 3D du visuel sélectionné : déplacer, redimensionner, pivoter directement sur l'instrument. */
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { getInstrument } from '../models3d';
import { useEditor } from '../store/editor';
import type { Layer } from '../store/types';

const ACCENT = '#e8452c';
type Mode = 'move' | 'rotate' | [number, number];

export function LayerGizmo({ layer, modelId }: { layer: Layer; modelId: string }) {
  const face = useRef<THREE.Group>(null), handles = useRef<THREE.Group>(null);
  const { camera, gl, controls, size } = useThree();
  const { w, h } = layer;
  const z = useMemo(() => {
    const boxes = layer.parts.map((p) => getInstrument(modelId).parts[p]?.box).filter(Boolean);
    return layer.face === 'front' ? Math.max(...boxes.map((b) => b.max.z), 0) + 0.5 : Math.max(...boxes.map((b) => -b.min.z), 0) + 0.5;
  }, [layer.parts, layer.face, modelId]);

  // Poignées de taille constante à l'écran
  useFrame(() => {
    if (!handles.current || !face.current) return;
    const p = handles.current.getWorldPosition(new THREE.Vector3());
    const mm = (2 * camera.position.distanceTo(p) * Math.tan(((camera as THREE.PerspectiveCamera).fov * Math.PI) / 360)) / size.height / face.current.getWorldScale(new THREE.Vector3()).x;
    for (const c of handles.current.children) { if (c.userData.grip) c.scale.setScalar(mm); if (c.userData.top) { c.position.y = h / 2 + 30 * mm; } if (c.userData.stem) { c.position.y = h / 2; c.scale.set(mm, 30 * mm, 1); } }
  });

  const start = (mode: Mode) => (e: ThreeEvent<PointerEvent>) => {
    if (e.button !== 0 || layer.locked) return;
    e.stopPropagation();
    const ctl = controls as unknown as { enabled: boolean } | null, key = `g:${layer.id}:${Date.now()}`, el = gl.domElement;
    if (ctl) ctl.enabled = false;
    const toFace = (ev: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect(), ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2), camera);
      const R = ray.ray.applyMatrix4(face.current!.matrixWorld.clone().invert());
      return R.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Vector3());
    };
    const p0 = toFace(e.nativeEvent), l0 = layer, a = (l0.rotation * Math.PI) / 180;
    const rot = (x: number, y: number, t: number) => [x * Math.cos(t) + y * Math.sin(t), -x * Math.sin(t) + y * Math.cos(t)];
    const move = (ev: PointerEvent) => {
      const p = toFace(ev); if (!p || !p0) return;
      const set = useEditor.getState().setLayer;
      if (mode === 'move') set(l0.id, { x: l0.x + p.x - p0.x, y: l0.y + p.y - p0.y }, key);
      else if (mode === 'rotate') {
        let d = 90 - (Math.atan2(p.y - l0.y, p.x - l0.x) * 180) / Math.PI; d = ((d + 540) % 360) - 180;
        set(l0.id, { rotation: ev.shiftKey ? Math.round(d / 15) * 15 : Math.round(d * 10) / 10 }, key);
      } else {
        const [sx, sy] = mode, [ax, ay] = rot((-sx * l0.w) / 2, (-sy * l0.h) / 2, a), [ux, uy] = rot(p.x - l0.x - ax, p.y - l0.y - ay, -a);
        let nw = Math.max(4, ux * sx), nh = Math.max(4, uy * sy);
        if (!ev.shiftKey) { const k = Math.max(0.02, (ux * sx * l0.w + uy * sy * l0.h) / (l0.w ** 2 + l0.h ** 2)); nw = Math.max(4, l0.w * k); nh = (nw * l0.h) / l0.w; }
        const [cx, cy] = rot((sx * nw) / 2, (sy * nh) / 2, a);
        set(l0.id, { w: nw, h: nh, x: l0.x + ax + cx, y: l0.y + ay + cy }, key);
      }
    };
    const end = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); if (ctl) ctl.enabled = true; useEditor.getState().endGesture(); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  };
  const cur = (c: string) => ({ onPointerOver: () => { gl.domElement.style.cursor = c; }, onPointerOut: () => { gl.domElement.style.cursor = ''; } });
  const m = { depthTest: false, depthWrite: false, transparent: true, toneMapped: false };

  return (
    <group ref={face} position-z={layer.face === 'front' ? z : -z} rotation-y={layer.face === 'front' ? 0 : Math.PI} userData={{ helper: true }}>
      <group position={[layer.x, layer.y, 0]} rotation-z={(-layer.rotation * Math.PI) / 180} ref={handles}>
        <mesh onPointerDown={start('move')} onClick={(e) => e.stopPropagation()} {...cur('move')}><planeGeometry args={[w, h]} /><meshBasicMaterial {...m} opacity={0} side={THREE.DoubleSide} /></mesh>
        <Line points={[[-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], [-w / 2, -h / 2, 0]]} color={ACCENT} lineWidth={1.75} {...m} renderOrder={998} raycast={() => null} />
        {!layer.locked && <>
          <mesh userData={{ stem: true }} renderOrder={998} raycast={() => null}><planeGeometry args={[1.75, 1]} onUpdate={(g) => { if (!g.userData.up) { g.translate(0, 0.5, 0); g.userData.up = 1; } }} /><meshBasicMaterial {...m} color={ACCENT} side={THREE.DoubleSide} /></mesh>
          {([[-1, -1], [1, -1], [1, 1], [-1, 1]] as [number, number][]).map(([x, y]) => (
            <Grip key={`${x}${y}`} pos={[(x * w) / 2, (y * h) / 2]} onDown={start([x, y])} m={m} c={cur(x * y > 0 ? 'nesw-resize' : 'nwse-resize')} />
          ))}
          <Grip top pos={[0, h / 2]} onDown={start('rotate')} m={m} c={cur('grab')} />
        </>}
      </group>
    </group>
  );
}

function Grip({ pos, onDown, m, c, top }: { pos: [number, number]; onDown: (e: ThreeEvent<PointerEvent>) => void; m: object; c: object; top?: boolean }) {
  return (
    <group position={[pos[0], pos[1], 0]} userData={{ grip: true, top }}>
      <mesh onPointerDown={onDown} onClick={(e) => e.stopPropagation()} {...c} position-z={2}><circleGeometry args={[16, 16]} /><meshBasicMaterial {...m} opacity={0} side={THREE.DoubleSide} /></mesh>
      <mesh renderOrder={999} raycast={() => null}><circleGeometry args={[7.5, 28]} /><meshBasicMaterial {...m} color={ACCENT} side={THREE.DoubleSide} /></mesh>
      <mesh renderOrder={1000} raycast={() => null}><circleGeometry args={[5.3, 28]} /><meshBasicMaterial {...m} color={top ? ACCENT : '#fff'} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

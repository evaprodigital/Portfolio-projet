import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bvh, CameraControls, CameraControlsImpl, Environment, Lightformer } from '@react-three/drei';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { getSpec } from '../catalog';
import { getInstrument } from '../models3d';
import { useEditor } from '../store/editor';
import { useUi } from '../store/ui';
import { Guitar, toPick } from './Guitar';
import { LayerGizmo } from './LayerGizmo';
import { stage, type CaptureOptions, type ViewId } from './stageApi';

const FOV = 24, S = 0.01, { ACTION } = CameraControlsImpl;

function Studio() {
  return <>
    <Environment resolution={512} frames={1} environmentIntensity={0.85}>
      <color attach="background" args={['#8d8e90']} />
      <Lightformer form="rect" intensity={5} position={[-5, 7, 5]} scale={[9, 2.2, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={2.6} position={[7, 2, 5]} scale={[2, 8, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={1.8} position={[-8, 0, 1]} scale={[2, 9, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={2.4} position={[2, -7, 3]} scale={[8, 1.2, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={3.4} position={[0, 4, -8]} scale={[10, 2.4, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={0.95} position={[-3, 1.5, 9]} scale={[7, 5, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" color="#1c1d1f" intensity={1} position={[5, -2.5, 9]} scale={[5, 3, 1]} target={[0, 0, 0]} />
    </Environment>
    <directionalLight position={[-4, 7, 11]} intensity={1.7} castShadow shadow-mapSize={[2048, 2048]} shadow-normalBias={0.012} shadow-bias={-0.0002} shadow-radius={2.5}>
      <orthographicCamera attach="shadow-camera" args={[-7, 7, 7, -7, 1, 30]} />
    </directionalLight>
    <directionalLight position={[5, 3, -9]} intensity={1.1} />
  </>;
}

function Rig() {
  const { gl, scene, camera, size, invalidate } = useThree();
  const ctl = useRef<CameraControlsImpl>(null);
  const modelId = useEditor((s) => s.doc.modelId);
  const { orientation, tool, spin } = useUi();

  const framing = useMemo(() => {
    const inst = getInstrument(modelId), B = inst.bounds, c = B.getCenter(new THREE.Vector3());
    const toWorld = (v: THREE.Vector3) => { const p = v.clone().sub(c).multiplyScalar(S); return orientation === 'h' ? new THREE.Vector3(p.y, -p.x, p.z) : p; };
    return (view: ViewId, aspect: number) => {
      const ids = view === 'body' ? ['body', 'top'] : view === 'head' ? ['headstock', 'tuner-buttons', 'nut-'] : null;
      const b = ids ? ids.reduce((a, i) => (inst.parts[i] ? a.union(inst.parts[i].box) : a), new THREE.Box3()) : B.clone();
      if (b.isEmpty()) b.copy(B);
      const e = b.getSize(new THREE.Vector3()).multiplyScalar(S), target = toWorld(b.getCenter(new THREE.Vector3()));
      const [w, h] = view === 'side' ? (orientation === 'h' ? [e.y, e.z] : [e.z, e.y]) : orientation === 'h' ? [e.y, e.x] : [e.x, e.y];
      const t = Math.tan((FOV * Math.PI) / 360), depth = view === 'side' ? e.x : e.z;
      const dist = Math.max(h / 2 / t, w / 2 / (t * aspect)) * (view === 'hero' ? 1.2 : view === 'body' ? 1.28 : 1.1) + depth / 2;
      const az = { front: 0, body: 0, head: 0, back: Math.PI, hero: -0.42, side: orientation === 'h' ? 0 : Math.PI / 2 }[view];
      const pol = view === 'side' && orientation === 'h' ? Math.PI - 1e-4 : view === 'hero' ? Math.PI / 2 - 0.3 : Math.PI / 2;
      return { target, dist, az, pol };
    };
  }, [modelId, orientation]);

  useEffect(() => {
    const go = (v: ViewId, animate = true) => {
      const c = ctl.current; if (!c) return;
      const f = framing(v, size.width / size.height), still = !animate || matchMedia('(prefers-reduced-motion: reduce)').matches;
      c.normalizeRotations();
      void c.rotateTo(f.az, f.pol, !still); void c.moveTo(f.target.x, f.target.y, f.target.z, !still); void c.dollyTo(f.dist, !still); void c.setFocalOffset(0, 0, 0, !still);
      invalidate();
    };
    const ray = new THREE.Raycaster();
    stage.current = {
      view: go,
      zoom: (k) => { const c = ctl.current; if (c) { void c.dollyTo(c.distance / k, true); invalidate(); } },
      pick: (x, y) => {
        const r = gl.domElement.getBoundingClientRect();
        ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), camera);
        const meshes: THREE.Object3D[] = []; scene.getObjectByName('instrument')?.traverse((o) => { if (o.userData.part) meshes.push(o); });
        const hits = ray.intersectObjects(meshes, false), hit = hits.find((h) => !['strings', 'frets', 'poles', 'hardware'].includes(h.object.userData.part)) ?? hits[0];
        return hit ? toPick(hit.object.userData.part, hit) : null;
      },
      project: (x, y, z) => {
        const r = gl.domElement.getBoundingClientRect(), p = scene.getObjectByName('instrument')!.localToWorld(new THREE.Vector3(x, y, z)).project(camera);
        return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
      },
      capture: (o) => capture(o),
      exportGlb: async () => {
        const src = scene.getObjectByName('instrument')!, root = new THREE.Group(); root.name = useEditor.getState().doc.name;
        root.scale.setScalar(0.001); // mm → m
        src.traverse((m) => { if (m.userData.part && m instanceof THREE.Mesh) { const mat = m.material.clone(); mat.emissiveIntensity = 0; const c = new THREE.Mesh(m.geometry, mat); c.name = m.name; root.add(c); } });
        return (await new GLTFExporter().parseAsync(root, { binary: true, maxTextureSize: 2048 })) as ArrayBuffer;
      },
    };
    function capture({ view, size: px, background }: CaptureOptions) {
      const cam = (camera as THREE.PerspectiveCamera).clone();
      let aspect = size.width / size.height;
      if (view !== 'current') {
        const probe = framing(view, 1), e = getInstrument(modelId).bounds.getSize(new THREE.Vector3());
        const long = e.y, across = view === 'side' ? e.z * 2.2 : e.x, m = 1.1;
        aspect = view === 'body' || view === 'head' ? 1 : view === 'hero' ? (orientation === 'h' ? 1.9 : 0.6) : orientation === 'h' ? (long * m) / (across * m + 60) : (across * m + 60) / (long * m);
        const f = view === 'body' || view === 'head' ? probe : framing(view, aspect);
        cam.position.setFromSphericalCoords(f.dist, f.pol, f.az).add(f.target); cam.up.set(0, 1, 0);
        if (view === 'side' && orientation === 'h') cam.up.set(0, 0, 1);
        cam.lookAt(f.target);
      }
      const max = Math.min(gl.capabilities.maxTextureSize, 8192), L = Math.min(px, max);
      const w = Math.round(aspect >= 1 ? L : L * aspect), h = Math.round(aspect >= 1 ? L / aspect : L);
      const old = gl.getSize(new THREE.Vector2()), pr = gl.getPixelRatio(), hidden: THREE.Object3D[] = [];
      scene.traverse((x) => { if (x.userData.helper && x.visible) { x.visible = false; hidden.push(x); } if (x instanceof THREE.Mesh && x.userData.part) x.material.emissiveIntensity = 0; });
      const out = document.createElement('canvas'); out.width = w; out.height = h;
      const ctx = out.getContext('2d')!;
      try {
        cam.aspect = w / h; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
        gl.setPixelRatio(1); gl.setSize(w, h, false); gl.setScissorTest(false); gl.render(scene, cam);
        paintBackground(ctx, w, h, background);
        ctx.drawImage(gl.domElement, 0, 0, w, h);
      } finally {
        hidden.forEach((x) => { x.visible = true; });
        gl.setPixelRatio(pr); gl.setSize(old.x, old.y, false); gl.render(scene, camera); invalidate();
      }
      return out;
    }
  }, [framing, gl, scene, camera, size, invalidate, modelId, orientation]);

  // Recadre quand le modèle, l'orientation ou la taille de la zone changent.
  const first = useRef(true);
  useEffect(() => { stage.current?.view(first.current ? 'hero' : useUi.getState().view, !first.current); first.current = false; }, [modelId, orientation]);
  const aspect = Math.round((size.width / size.height) * 10);
  useEffect(() => { stage.current?.view(useUi.getState().view, false); }, [aspect]);

  useFrame((_, dt) => { if (spin && ctl.current) { ctl.current.azimuthAngle += Math.min(dt, 0.05) * 0.55; invalidate(); } });
  useEffect(() => { if (spin) invalidate(); }, [spin, invalidate]);

  return <CameraControls ref={ctl} makeDefault minDistance={1.2} maxDistance={70} smoothTime={0.28} draggingSmoothTime={0.09} dollyToCursor
    mouseButtons={{ left: tool === 'pan' ? ACTION.TRUCK : ACTION.ROTATE, right: ACTION.TRUCK, middle: ACTION.TRUCK, wheel: ACTION.DOLLY }}
    touches={{ one: tool === 'pan' ? ACTION.TOUCH_TRUCK : ACTION.TOUCH_ROTATE, two: ACTION.TOUCH_DOLLY_TRUCK, three: ACTION.TOUCH_TRUCK }} />;
}

function paintBackground(ctx: CanvasRenderingContext2D, w: number, h: number, b: CaptureOptions['background']) {
  if (b === 'transparent') return;
  if (b === 'studio') { const g = ctx.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h * 0.42, Math.hypot(w, h) * 0.6); g.addColorStop(0, '#e9e9e8'); g.addColorStop(0.55, '#d3d3d2'); g.addColorStop(1, '#a9aaab'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
  else if ('color' in b) { ctx.fillStyle = b.color; ctx.fillRect(0, 0, w, h); }
  else { const k = Math.max(w / b.image.width, h / b.image.height), iw = b.image.width * k, ih = b.image.height * k; ctx.drawImage(b.image, (w - iw) / 2, (h - ih) / 2, iw, ih); }
}

/** Avant / après : deux rendus dans le même canvas, séparés par un ciseau vertical. */
function Wipe({ split }: { split: number }) {
  useFrame(({ gl, scene, camera, size }) => {
    const a = scene.getObjectByName('instrument'), b = scene.getObjectByName('reference'); if (!a || !b) return;
    const x = Math.round(size.width * split);
    gl.setScissorTest(false); gl.autoClear = true; gl.setClearColor(0x000000, 0); gl.clear(); gl.autoClear = false; gl.setScissorTest(true);
    a.visible = false; b.visible = true; gl.shadowMap.needsUpdate = true; gl.setScissor(0, 0, x, size.height); gl.render(scene, camera);
    a.visible = true; b.visible = false; gl.setScissor(x, 0, size.width - x, size.height); gl.render(scene, camera);
    gl.setScissorTest(false); gl.autoClear = true;
  }, 1);
  const { gl, invalidate } = useThree();
  useEffect(() => { invalidate(); }, [split, invalidate]);
  useEffect(() => () => { gl.setScissorTest(false); gl.autoClear = true; invalidate(); }, [gl, invalidate]);
  return null;
}

function Content({ split }: { split: number }) {
  const { doc, selection, compare, savedDoc } = useEditor();
  const orientation = useUi((s) => s.orientation);
  const inst = getInstrument(doc.modelId), c = inst.bounds.getCenter(new THREE.Vector3());
  const layer = selection?.kind === 'layer' ? doc.layers.find((l) => l.id === selection.id) : undefined;
  const ref = compare === 'saved' && savedDoc?.modelId === doc.modelId ? savedDoc : { parts: getSpec(doc.modelId)!.defaults, layers: [] };
  return <>
    <group rotation-z={orientation === 'h' ? -Math.PI / 2 : 0} scale={S}>
      <group position={[-c.x, -c.y, -c.z]}>
        <group name="instrument" key={doc.modelId}><Bvh firstHitOnly><Guitar modelId={doc.modelId} parts={doc.parts} layers={doc.layers} interactive={!compare} selected={selection?.kind === 'part' ? selection.id : null} /></Bvh></group>
        {compare && <group name="reference" visible={false}><Guitar modelId={doc.modelId} parts={ref.parts} layers={ref.layers} /></group>}
        {layer && layer.visible && !compare && <LayerGizmo layer={layer} modelId={doc.modelId} />}
      </group>
    </group>
    {compare && <Wipe split={split} />}
  </>;
}

export function Stage({ split }: { split: number }) {
  return (
    <Canvas shadows="soft" frameloop="demand" dpr={[1, 2]} camera={{ fov: FOV, near: 0.4, far: 120, position: [-8, 5, 24] }}
      gl={{ alpha: true, antialias: true, preserveDrawingBuffer: false, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.08, powerPreference: 'high-performance' }}
      onPointerMissed={(e) => { if (e.type === 'click' && !useEditor.getState().compare) useEditor.getState().select(null); }}>
      <Studio />
      <Content split={split} />
      <Rig />
    </Canvas>
  );
}

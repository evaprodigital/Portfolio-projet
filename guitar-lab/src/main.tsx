import { createRoot } from 'react-dom/client';
import { boot } from './services/projects';
import { useUi } from './store/ui';
import { App } from './ui/App';
import './ui/styles.css';

// Le travail en cours est relu avant le premier rendu ; un stockage lent ne bloque pas l'ouverture.
Promise.race([boot(), new Promise<undefined>((r) => setTimeout(r, 2500))]).catch(() => undefined).then((prefs) => {
  if (prefs) useUi.setState(prefs);
  const el = document.getElementById('root')!; el.innerHTML = '';
  createRoot(el).render(<App />);
});

// Accès réservé aux tests automatisés (`vite build --mode test`).
if (import.meta.env.MODE === 'test') void Promise.all([import('./scene/stageApi'), import('./store/editor'), import('./services/print'), import('./models3d/build'), import('./catalog')]).then(([a, b, c, d, e]) => Object.assign(window, { lab: { stage: a.stage, editor: b.useEditor, print: c, build: d, catalog: e } }));

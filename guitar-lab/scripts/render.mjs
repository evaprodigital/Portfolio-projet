// Rendus du catalogue : `node scripts/render.mjs thumbs` régénère les vignettes ; `sheet id vue` sert au contrôle visuel.
import { writeFile, mkdir } from 'node:fs/promises';
import { open } from '../tests/browser.mjs';
const [mode, ids, views = 'front', px = '1400'] = process.argv.slice(2);
const { page, errors, close } = await open();
const all = ['solstice', 'telegraphe', 'comete', 'diablesse', 'derive', 'rivage', 'veillee', 'cavale', 'serenade', 'abysse', 'lagon'];
for (const id of ids && ids !== 'all' ? ids.split(',') : all) {
  const t = await page.evaluate((m) => { const t = performance.now(); window.lab.editor.getState().setModel(m); return t; }, id);
  await page.waitForTimeout(1200); void t;
  for (const v of mode === 'thumbs' ? ['front'] : views.split(',')) {
    const url = await page.evaluate(([v, px, th]) => window.lab.stage.current.capture({ view: v, size: px, background: th ? 'transparent' : 'studio' }).toDataURL(th ? 'image/webp' : 'image/jpeg', 0.86), [v, mode === 'thumbs' ? 560 : +px, mode === 'thumbs']);
    const out = mode === 'thumbs' ? `src/assets/thumbs/${id}.webp` : `/tmp/shots/${id}-${v}.jpg`;
    await mkdir('/tmp/shots', { recursive: true }); await writeFile(out, Buffer.from(url.split(',')[1], 'base64')); console.log(out);
  }
}
console.log(errors); await close();

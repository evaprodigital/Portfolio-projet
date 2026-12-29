// Prépare les 11 instruments pour l'impression et écrit leurs STL dans /tmp/stl, pour contrôle par un outil tiers.
import { writeFile, mkdir } from 'node:fs/promises';
import { open } from './browser.mjs';
await mkdir('/tmp/stl', { recursive: true });
const { page, errors, close } = await open();
for (const id of ['solstice', 'telegraphe', 'comete', 'diablesse', 'derive', 'rivage', 'veillee', 'cavale', 'serenade', 'abysse', 'lagon']) for (const mode of id === 'solstice' || id === 'serenade' ? ['one', 'two', 'parts'] : ['one', 'two']) for (const len of mode === 'parts' ? [200] : [120, 200, 350, 1000]) {
  const r = await page.evaluate(async ([id, mode, len]) => { const e = window.lab.editor.getState(); e.setModel(id); const t = performance.now(), r = await window.lab.print.preparePrint(id, Object.keys(window.lab.editor.getState().doc.parts), mode, len); const ms = Math.round(performance.now() - t);
    return { ms, dropped: r.dropped, open: r.open, vol: r.volume, pieces: r.pieces.map((p) => { const b = new Uint8Array(window.lab.print.toStl(p)); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return { name: p.name, size: p.size, b: btoa(s) }; }) }; }, [id, mode, len]);
  console.log(id, mode, len, `${r.ms} ms`, 'retirés', r.dropped, 'ouverts', r.open.join() || '-', `${r.vol.toFixed(1)} cm³`, r.pieces.length < 3 ? r.pieces.map((p) => p.size.map((v) => v.toFixed(0)).join('×')).join(' + ') : `${r.pieces.length} pièces`);
  for (const p of r.pieces) await writeFile(`/tmp/stl/${id}-${mode}-${len}-${p.name}.stl`, Buffer.from(p.b, 'base64'));
}
console.log(errors); await close();

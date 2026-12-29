// Parcours réel dans Chrome : chaque fonction du cahier des charges est déclenchée par l'interface.
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { open } from './browser.mjs';
await mkdir('/tmp/shots', { recursive: true });
const { page, errors, close } = await open();
let bad = 0; const ok = (n, c, x = '') => { console.log(c ? '  ok ' : 'FAIL', n, x); if (!c) bad++; };
const st = (f) => page.evaluate(`(()=>{const s=window.lab.editor.getState();return (${f})(s)})()`);
const btn = (n, scope = page) => scope.getByRole('button', { name: n, exact: true });
const shot = (n) => page.screenshot({ path: `/tmp/shots/ui-${n}.png` });
const box = await page.locator('.stage').boundingBox();
/** Point écran d'une position en mm sur un composant. */
const project = (x, y, z = 0) => page.evaluate(([x, y, z]) => window.lab.stage.current.project(x, y, z), [x, y, z]);
const view = async (n) => { await page.locator('.views').getByRole('button', { name: n, exact: true }).click(); await page.waitForTimeout(900); };
await shot('1-ouverture');

// Sélection en 3D
await view('Face');
for (const [part, p] of [['pickguard', [-60, 200, 2]], ['body', [0, -100, 0]], ['fretboard', [0, 340, 11]], ['headstock', [22, 800, 0]]]) {
  const q = await project(...p); await page.mouse.click(q.x, q.y); await page.waitForTimeout(250);
  ok(`clic 3D → ${part}`, (await st('s=>s.selection?.id')) === part, await st('s=>s.selection?.id'));
}
// Couleur : seul le composant visé change
await page.locator('[data-part=body] .part').click();
const before = await st('s=>s.doc.parts');
await page.locator('#hex-Couleur').fill('#1234AB'); await page.waitForTimeout(150);
const after = await st('s=>s.doc.parts');
ok('couleur HEX', after.body.color === '#1234ab');
ok('les autres composants sont intacts', Object.keys(before).every((k) => k === 'body' || JSON.stringify(before[k]) === JSON.stringify(after[k])));
await page.getByLabel('Rouge', { exact: true }).fill('200'); ok('couleur RGB', (await st('s=>s.doc.parts.body.color')) === '#c834ab');
for (const f of ['Mat', 'Satiné', 'Métallisé', 'Pailleté', 'Nacré', 'Chromé', 'Brossé', 'Brillant']) await page.locator('.fins').getByRole('button', { name: f }).click();
ok('finitions', (await st('s=>s.doc.parts.body.finish')) === 'gloss');
for (const f of ['Sunburst', 'Dégradé', 'Rayures', 'Damier', 'Pois', 'Vagues', 'Marbre', 'Camouflage', 'Projections', 'Écaille', 'Aucun']) { await page.locator('.right').getByRole('button', { name: f, exact: true }).click(); await page.waitForTimeout(60); }
await btn('Bois').click(); ok('bois', (await st('s=>s.doc.parts.body.wood')) === 'maple'); await btn('Couleur unie').click();
// Favoris et palettes
await btn('Ajouter aux favoris').first().click(); ok('favori ajouté', await page.getByText('Favoris', { exact: true }).isVisible());
await btn('Créer une palette avec cette couleur').click(); ok('palette créée', (await page.getByLabel('Nom de la palette').count()) === 1);
// Copier / coller / réinitialiser
await btn('Copier').click(); await page.locator('[data-part=neck] .part').click(); await btn('Coller').click();
ok('copier → coller', (await st('s=>s.doc.parts.neck.color')) === '#c834ab'); await btn('Réinitialiser').click(); ok('réinitialiser un composant', (await st('s=>s.doc.parts.neck.wood')) === 'maple');
// Annuler / rétablir
const n = await st('s=>s.past.length'); await btn('Annuler (Ctrl+Z)').click(); ok('annuler', (await st('s=>s.doc.parts.neck.color')) === '#c834ab'); await page.keyboard.press('Control+y'); ok('rétablir', (await st('s=>s.past.length')) === n);
await page.locator('[data-part=body] .part').click(); await page.locator('#hex-Couleur').fill('#f0b429');

// Import d'images
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><circle cx="150" cy="150" r="145" fill="#d53a1f"/><path d="M0 190q75-60 150 0t150 0v110H0z" fill="#1f4e8c"/><text x="150" y="130" font-family="sans-serif" font-size="80" font-weight="700" text-anchor="middle" fill="#fff">LAB</text></svg>';
await writeFile('/tmp/shots/vague.svg', svg);
await page.setInputFiles('#file-image', '/tmp/shots/vague.svg'); await page.waitForFunction(() => window.lab.editor.getState().doc.layers.length === 1);
ok('import SVG sur le corps', (await st('s=>s.doc.layers[0].parts.join()')) === 'body'); await page.waitForTimeout(600);
await page.locator('.right').getByRole('spinbutton', { name: 'X' }).fill('0'); await page.locator('.right').getByRole('spinbutton', { name: 'Y' }).fill('0'); await page.waitForTimeout(500);
await page.locator('.right').getByRole('slider').first().fill('0'); await page.waitForTimeout(400);
const L = () => st('s=>s.doc.layers.at(-1)'), drag = async (a, b) => { await page.mouse.move(a.x, a.y); await page.mouse.down(); for (let i = 1; i <= 8; i++) await page.mouse.move(a.x + ((b.x - a.x) * i) / 8, a.y + ((b.y - a.y) * i) / 8); await page.mouse.up(); await page.waitForTimeout(450); };
let l = await L(); const past = await st('s=>s.past.length');
await drag(await project(0, 0, 9), await project(-40, -30, 9)); l = await L();
ok('déplacement à la souris', Math.abs(l.x + 40) < 4 && Math.abs(l.y + 30) < 4, `${l.x.toFixed(1)}, ${l.y.toFixed(1)}`); ok('un geste = une étape', (await st('s=>s.past.length')) === past + 1);
await drag(await project(l.x + l.w / 2, l.y + l.h / 2, 9), await project(l.x + l.w / 2 + 40, l.y + l.h / 2 + 40, 9)); const l2 = await L();
ok('redimensionnement', Math.abs(l2.w - l.w - 40) < 5 && Math.abs(l2.w / l2.h - 1) < 0.01, `${l.w.toFixed(0)} → ${l2.w.toFixed(0)} mm`);
const c = await project(l2.x, l2.y, 9), top = await project(l2.x, l2.y + l2.h / 2, 9), len = Math.hypot(top.x - c.x, top.y - c.y), u = { x: (top.x - c.x) / len, y: (top.y - c.y) / len };
await drag({ x: top.x + u.x * 30, y: top.y + u.y * 30 }, { x: c.x - u.y * 120, y: c.y + u.x * 120 }); ok('rotation', Math.abs(Math.abs((await L()).rotation) - 90) < 4, (await L()).rotation);
await shot('2-visuel');
// Masque sur plusieurs composants
await page.locator('.right').getByRole('button', { name: 'Pickguard', exact: true }).click(); ok('masque étendu', (await L()).parts.join() === 'body,pickguard'); await page.waitForTimeout(700); await shot('3-masque');
await page.locator('.right').getByRole('slider').last().fill('60'); ok('opacité', Math.abs((await L()).opacity - 0.6) < 0.01);
await btn('Dupliquer').click(); ok('duplication', (await st('s=>s.doc.layers.length')) === 2);
await btn('Remplir').click(); await btn('Centrer').click();
// Calques
await btn('Descendre').first().click(); ok('ordre des calques', /copie/.test(await st('s=>s.doc.layers[0].name')));
await page.getByLabel('Nom du calque').first().fill('Logo vague'); ok('renommage', (await st('s=>s.doc.layers.map(l=>l.name).join()')).includes('Logo vague'));
await page.locator('.left [data-layer]').first().getByRole('button', { name: 'Masquer' }).click(); ok('masquer', await st('s=>s.doc.layers.some(l=>!l.visible)'));
await page.locator('.left [data-layer]').first().getByRole('button', { name: 'Verrouiller' }).click(); ok('verrouiller', await st('s=>s.doc.layers.some(l=>l.locked)'));
await page.locator('.left [data-layer]').first().getByRole('button', { name: 'Déverrouiller' }).click(); await page.locator('.left [data-layer]').first().getByRole('button', { name: 'Afficher' }).click();
await page.locator('.left .thumb').last().click(); await btn('Supprimer').click(); ok('suppression', (await st('s=>s.doc.layers.length')) === 1);
// Dépôt direct sur le dos
await view('Dos'); const bk = await project(0, 0, -44);
await page.evaluate(async ([x, y, s]) => { const dt = new DataTransfer(); dt.items.add(new File([s], 'depot.svg', { type: 'image/svg+xml' })); const el = document.elementFromPoint(x, y); for (const t of ['dragover', 'drop']) el.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer: dt })); }, [bk.x, bk.y, svg]);
await page.waitForFunction(() => window.lab.editor.getState().doc.layers.length === 2); ok('glisser-déposer sur le dos', (await L()).face === 'back' && Math.abs((await L()).x) < 5, JSON.stringify([(await L()).face, (await L()).x])); await page.waitForTimeout(600); await shot('4-dos');
// Fonds, vues, comparaison
for (const f of ['Fond blanc', 'Fond noir', 'Fond transparent', 'Fond gris studio']) await btn(f).click();
for (const v of ['Profil', 'Corps', 'Tête', 'Trois quarts']) await view(v);
await btn('Comparer avant et après').click(); await page.waitForTimeout(800); await shot('5-comparaison'); await btn('Fermer').click();
// Plein écran
await btn('Plein écran').click(); await page.waitForTimeout(400); ok('plein écran', !(await page.locator('.left').isVisible())); await btn('Quitter le plein écran').click(); await page.waitForTimeout(300);
// Sauvegarde, bibliothèque, rechargement
await page.locator('#project-name').fill('Vague jaune'); await btn('Enregistrer').click(); await page.getByText('Création enregistrée').waitFor(); const saved = JSON.stringify(await st('s=>s.doc'));
await btn('Mes créations').click(); await page.locator('article').first().waitFor(); await btn('Dupliquer').last().click(); await page.waitForFunction(() => document.querySelectorAll('article').length === 2); ok('dupliquer une création', true);
const cp = page.locator('article', { hasText: '(copie)' }); await cp.getByRole('button', { name: 'Renommer' }).click(); await cp.page().getByLabel('Nouveau nom').fill('Essai B'); await page.keyboard.press('Enter'); await page.locator('[data-project="Essai B"]').waitFor(); ok('renommer une création', true); await shot('6-creations');
await page.locator('[data-project="Essai B"]').getByRole('button', { name: 'Supprimer' }).click(); await page.locator('[data-project="Essai B"] .danger').click(); await page.waitForFunction(() => document.querySelectorAll('article').length === 1); ok('supprimer une création', true); await btn('Fermer').last().click();
await page.locator('.rail .models').click(); await page.locator('.model', { hasText: 'Lagon' }).click(); await page.waitForTimeout(900); ok('changement de modèle', (await st('s=>s.doc.modelId')) === 'lagon'); await shot('7-modeles');
await page.waitForTimeout(700); await page.reload(); await page.waitForFunction(() => window.lab?.stage.current); await page.waitForTimeout(800); ok('brouillon repris après rechargement', (await st('s=>s.doc.modelId')) === 'lagon');
await btn('Mes créations').click(); await page.getByRole('button', { name: 'Ouvrir Vague jaune' }).click(); await page.waitForTimeout(400); if (await btn('Ouvrir quand même').count()) await btn('Ouvrir quand même').click(); await page.waitForTimeout(1200);
const norm = (s) => JSON.stringify(Object.entries(JSON.parse(s)).sort()); ok('création rouverte à l’identique', norm(JSON.stringify(await st('s=>s.doc'))) === norm(saved));
// Exports
await btn('Exporter').click(); await page.waitForTimeout(1200); await shot('8-export');
const grab = async (name) => { const [d] = await Promise.all([page.waitForEvent('download', { timeout: 90000 }), page.locator('dialog').getByRole('button', { name }).click()]); const p = `/tmp/shots/${d.suggestedFilename()}`; await d.saveAs(p); return p; };
await page.locator('dialog').getByRole('button', { name: 'Face', exact: true }).click(); const png = await grab('Exporter en PNG'), B = await readFile(png); ok('PNG haute résolution', B.readUInt32BE(16) === 4096, `${B.readUInt32BE(16)} × ${B.readUInt32BE(20)}, ${png}`);
await page.locator('dialog').getByRole('button', { name: 'Couleur', exact: true }).click(); await page.locator('#export-color').fill('#20453a'); await page.waitForTimeout(400); await grab('Exporter en PNG');
await btn('Impression 3D').click(); await page.locator('dialog').getByRole('button', { name: 'Exporter en STL' }).waitFor({ timeout: 60000 }); await page.waitForFunction(() => !document.querySelector('.wait'), null, { timeout: 60000 });
await btn('Par composant').click(); await page.locator('dialog').getByRole('button', { name: /Exporter 15 fichiers/ }).waitFor({ timeout: 60000 }); ok('STL par composant', true); await btn('Un seul bloc').click(); await page.locator('dialog').getByRole('button', { name: 'Exporter en STL', exact: true }).waitFor(); await page.waitForFunction(() => !document.querySelector('.wait'));
const stl = await readFile(await grab('Exporter en STL')); ok('STL exporté', stl.length === 84 + stl.readUInt32LE(80) * 50, `${stl.readUInt32LE(80)} triangles`);
await btn('Tracé SVG').click(); await page.waitForTimeout(6000); const out = await readFile(await grab('Exporter en SVG'), 'utf8'); ok('SVG : un tracé par composant, en mm', /width="[\d.]+mm"/.test(out) && Object.keys(before).every((k) => out.includes(`id="guitar-${k}"`)));
await btn('Couleurs').click(); await page.waitForTimeout(1500); ok('SVG couleurs avec visuel masqué', /clip-path="url\(#masque-body\)"><image/.test(await readFile(await grab('Exporter en SVG'), 'utf8')));
await btn('Autres').click(); await page.waitForTimeout(300); const glb = await grab(/Modèle 3D GLB/); await page.waitForTimeout(300); const json = await grab(/Fichier projet/); await btn('Fermer').last().click();
await page.locator('.rail .models').click(); await page.setInputFiles('#file-glb', glb); await page.waitForFunction(() => window.lab.editor.getState().doc.modelId.startsWith('glb'), null, { timeout: 60000 }); await page.waitForTimeout(1200);
ok('GLB réimporté avec ses composants', (await st('s=>Object.keys(s.doc.parts).sort().join()')) === Object.keys(before).sort().join()); await shot('9-glb');
await btn('Mes créations').click(); await page.setInputFiles('#file-project', json); await page.waitForTimeout(1200); ok('fichier projet rouvert', (await st('s=>s.doc.name+s.doc.layers.length')) === 'Vague jaune2');
// Fichiers invalides
await page.locator('.rail .layers').click(); await writeFile('/tmp/shots/x.txt', 'non'); await page.setInputFiles('#file-image', '/tmp/shots/x.txt'); ok('fichier refusé proprement', await page.locator('.toast.err').isVisible());
ok('aucune erreur console', errors.length === 0, errors.slice(0, 4).join(' | ')); console.log(bad ? `${bad} échec(s)` : 'Tout est vert'); void box; await close(); process.exit(bad ? 1 : 0);

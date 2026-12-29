# Guitar Lab

Configurateur 3D de guitares, basses et ukulélés. React 19, TypeScript, Vite, Three.js, React Three Fiber, Drei.

```bash
npm install
npm run dev            # développement
npm run build          # version à héberger, dans dist/
npm run build:single   # un seul fichier HTML, dans dist-single/
npm test               # parcours complet dans Chrome (variable CHROME pour son chemin)
npm run thumbs         # régénère les vignettes du catalogue
```

## Structure

| Dossier | Rôle |
| --- | --- |
| `src/catalog` | Fiches des instruments, nomenclature des composants, finitions, bois, palettes. Des données, aucune logique d'éditeur. |
| `src/models3d` | Géométrie : boîte à outils (`kit.ts`), instruments paramétriques (`build.ts`), lecture des GLB (`glb.ts`). |
| `src/engine` | Matériaux PBR, textures de bois, motifs, composition des visuels avec masquage. |
| `src/scene` | Scène React Three Fiber : instrument, poignées, caméra, comparaison, capture. |
| `src/store` | Document annulable (`editor.ts`) et préférences d'affichage (`ui.ts`). |
| `src/services` | Images, IndexedDB, projets, téléchargements. |
| `src/ui` | Panneaux, sélecteur de couleur, dialogues. |

## Ajouter un instrument

**Par une fiche.** Ajouter un objet dans `src/catalog/instruments/` : contour du corps en mm (origine sur la ligne du chevalet), diapason, micros, chevalet, styles par défaut. L'éditeur n'a pas à changer.

**Par un fichier GLB.** Exporter depuis Blender un GLB autonome, sans compression Draco, instrument debout (Y vers la tête, face vers +Z), puis l'importer dans l'onglet Modèles. Les objets nommés `guitar-body`, `guitar-neck`, `guitar-headstock`, `guitar-fretboard`, `guitar-pickguard`, `guitar-pickups`, `guitar-bridge`, `guitar-knobs`, `guitar-tuners`, `guitar-strings`, `guitar-hardware`… (liste dans `src/catalog/parts.ts`) sont reconnus. Tout autre objet devient un composant portant son propre nom.

## Exports

- **STL** (`src/services/print.ts`) : `buildSolids` reconstruit l'instrument en volumes pleins, Manifold les fusionne, puis chaque fichier est contrôlé (toute arête partagée par deux triangles). `node tests/print.mjs` écrit les STL de tout le catalogue dans `/tmp/stl`.
- **SVG** (`src/services/vector.ts`) : contour de chaque composant tracé depuis sa géométrie, en millimètres, dans un groupe `guitar-*`.
- **PNG, GLB, fichier projet** : depuis la même fenêtre.

## Choix techniques

- **Un maillage et un matériau par composant.** Modifier l'un ne touche jamais les autres.
- **Textures en millimètres.** Chaque composant a un atlas face avant / dos dans le même repère que sa géométrie. Les visuels sont projetés à plat puis coupés par les contours des composants choisis comme masque ; sur la tranche, ils se prolongent.
- **Historique par instantanés.** Un glisser ou un mouvement de curseur ne compte que pour une étape.
- **Rendu à la demande.** La scène n'est redessinée que lorsqu'elle change.
- **Stockage local.** Créations, brouillon, palettes et GLB importés restent dans IndexedDB, sur cet appareil et dans ce navigateur.

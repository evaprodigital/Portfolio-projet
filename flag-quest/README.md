# Flag Quest

Apprendre les drapeaux et situer les pays. React, TypeScript, Vite, Tailwind CSS, Three.js, D3 (d3-geo, d3-zoom).

## Lancer

    npm install
    npm run dev        # développement
    npm test           # tests du moteur
    npm run build      # dist/index.html, un seul fichier autonome
    python3 tests/e2e.py && python3 tests/e2e_jeux.py   # Playwright, après le build

## Architecture

| Dossier | Rôle |
|---|---|
| `src/data/generated/` | Données géographiques : pays, codes ISO, frontières (TopoJSON) |
| `src/data/flags/` | Drapeaux SVG aux proportions officielles |
| `src/data/europe.content.ts` | Fiches pédagogiques, groupes, familles de drapeaux similaires |
| `src/domain/` | Moteur pur, sans interface : `srs` (répétition espacée), `progress` (réponses, collection), `geo` (distances, tolérances), `questions`, `rewards`, `text` |
| `src/storage/` | Sauvegarde locale et adaptateur distant (`Remote`) |
| `src/state/` | Magasin et actions |
| `src/components/`, `src/pages/` | Interface |

### Passer à Supabase
Écrire un objet `Remote` (`load`, `save`) dans `src/storage/storage.ts`. La fusion entre appareils (`merge`) est déjà faite et testée.

### Ajouter un continent
1. Écrire ses fiches sur le modèle de `europe.content.ts` et ses groupes dans `GROUPS`.
2. Ajouter ses identifiants à l'export des drapeaux dans `scripts/build-data.mjs`.
3. Passer `ready: true` dans `CONTINENTS` et prévoir sa projection dans `GeoMap` (l'Europe a la sienne).

### Régénérer les données
Placer dans `raw/` les fichiers `ne_10m_admin_0_countries_fra.geojson` et `ne_10m_admin_0_countries_ukr.geojson` de
https://github.com/nvkelso/natural-earth-vector (dossier `geojson`), renommés `ne10_fra.geojson` et `ne10_ukr.geojson`, puis `npm run data`.

## Règles d'apprentissage

- **Test de niveau** : un drapeau, un toucher sur la carte. Une bonne réponse valide les deux compétences et collectionne le pays. Le test s'arrête après un groupe réussi à moins de 50 %.
- **Aucune attente obligatoire** : les échéances sont des conseils ; une révision anticipée réussie suffit pour collectionner.

- **Drapeau maîtrisé** : reconnaissance, association et identification réussies, au moins une révision réussie, 90 % sur les quatre dernières évaluations.
- **Localisation maîtrisée** : trois réussites au moins, dont une sans indice.
- **Collectionné** : les deux. Le pays n'est jamais retiré ; s'il faiblit, il passe « À réviser ».
- **Intervalles** : 1, 3, 7, 14, 30 jours entre deux révisions, modulés par la facilité (SM-2), puis multipliés. Une erreur ramène à demain.
- **Tolérance sur la carte** : 8 à 12 km chez un voisin, 10 km hors du territoire pour un pays sans mer, 35 km pour un micro-État, 45 à 60 km en mer.

## Sources et choix

- Frontières : Natural Earth 10m, version « point de vue français » ; Sahara occidental affiché séparément. 195 pays : 193 membres de l'ONU, plus le Vatican et la Palestine.
- Codes et voisins : `world-countries` (ISO 3166-1, licence ODbL). Populations : Natural Earth, datées sur chaque fiche.
- Drapeaux : `svg-country-flags` (domaine public).
- Les fiches culturelles sont à relire avant une diffusion publique ; chacune renvoie vers l'article Wikipédia du drapeau.
- Chypre et la Russie sont classées en Europe, avec une note sur leur fiche.

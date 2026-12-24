# The Dark Side of Christmas

Créé par **Malick K7**.

Conte de Noël interactif en 3D temps réel. **Les cinq actes sont jouables**, direction artistique dans [docs/DIRECTION.md](docs/DIRECTION.md).

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # tests de logique
npm run build      # site statique dans dist/ (Vercel, Netlify, GitHub Pages…)
```

## Où trouver quoi
| Dossier | Rôle |
|---|---|
| `src/story/dialogues.json` | **Toutes les répliques.** Seul fichier à toucher pour réécrire le texte |
| `src/story/director.ts` | Mise en scène : ordre des plans, clics, secrets |
| `src/story/camera.ts` | Vol, plans fixes, orbite |
| `src/tree/` | Sapin : silhouette, aiguilles, guirlande, yeux et gueule, boules, dioramas |
| `src/characters/` | Sculpture par champs de distance, visages, Père Noël, lutins |
| `src/world/` | Ciel, neige, forêt, accessoires scannés |
| `src/core/` | Qualité automatique, post-traitement (bloom, FXAA, réfraction du verre) |
| `src/workshop/` | Acte II : estomac, chaîne quatre, Emballeuse, postes à réparer, mise en scène |
| `src/court/` | Acte III : tribunal, dossiers volants, procès du visiteur, certificat |
| `src/disaster/` | Acte IV : piste, traîneau, trois rennes, explosion, vol au-dessus de la forêt |
| `src/magic/` | Acte V : le sapin qu'on rallume à la main, le mot qui manquait, le final, la carte souvenir |
| `src/audio/mixer.ts` | Musique en couches, bruitages, voix et solutions de repli |
| `tools/` | Générateurs : assets, voix, musique |

## Changer les voix
Après une modification de `dialogues.json` : `tools/fetch_voices.sh` (une fois), puis `npm run voices`.
Pour ElevenLabs : `ELEVENLABS_API_KEY=… ELEVEN_SANTA=<id> ELEVEN_PIGNON=<id> ELEVEN_VINAIGRETTE=<id> … npm run voices` (un identifiant par personnage : ajoute `ELEVEN_PREAVIS`, `ELEVEN_RESSORT`, `ELEVEN_ETIQUETTE`, `ELEVEN_EDREDON`, `ELEVEN_OURS`).
Les voix sont pré-générées en MP3 : la clé reste sur ta machine, le site n'a besoin d'aucun serveur.
Repli automatique : MP3, puis voix du navigateur, puis sous-titres seuls.

## Vérifier
Avec `npx vite --port 5199` lancé : `node tests/play.mjs <dossier>` joue l'acte I avec de vrais clics (`PART=1` ou `2` pour une moitié, `NEXT=1` pour enchaîner),
`node tests/play2.mjs <dossier> film|play|play-b|end` joue l'acte II, `node tests/perf2.mjs` en mesure la fluidité,
`node tests/play3.mjs <dossier> film|judge|trial|secret|next` joue l'acte III, `node tests/play4.mjs <dossier> film|skip|deer|vertigo|boom|flight [l] [h] [m] [r]` l'acte IV (`m` = téléphone, `r` = mouvements réduits),
`node tests/play5.mjs <dossier> film|light|keys|finale|after [l] [h] [m] [r]` joue l'acte V,
`node tests/phone.mjs <acte>` mesure un téléphone modeste et `node tests/rescue.mjs` vérifie la reprise après un plantage,
`node tests/shots.mjs <dossier>` photographie les plans, `node tests/perf.mjs` mesure les images par seconde.
Forcer une qualité : `?qualite=legere|moyenne|haute`.

## Aller droit à l'atelier
Ajoute `?acte=2`, `3`, `4` ou `5` à l'adresse. Sans cela, l'entrée directe apparaît au seuil une fois l'atelier atteint.

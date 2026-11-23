# Format d'une édition (v2)

`editions/index.json` : `[{ "date", "semaine_texte", "titre" }]`, de la plus récente à la plus ancienne.

`editions/AAAA-MM-JJ/edition.json` :

- `v` : 2
- `date`, `semaine_texte`
- `une` : `{ visuel, rubrique, titre, texte }`
- `rubriques` : liste ordonnée de `{ id, nom, minutes, resume, sections, dossier? }`
  - `sections` : `[{ fond?: "clair", blocs }]`
  - `dossier` : `{ titre, minutes, blocs }`
- `voix` : `{ nom, minutes, resume, blocs }`
- `quiz` : `[{ question, options, reponse (indice), explication }]`

Dans un texte, `**mots**` met les mots en avant (couleur pleine, sans gras).

## Blocs

- `p` : `{ texte }`
- `titre` : `{ texte, niveau?: 1 }`
- `sources` : `{ sources }`
- `points` : `{ titre, total, marques: [indices], legende, alt, sources }`
- `anneaux` : `{ titre, items: [{ valeur (0 à 100), texte }], sources }`
- `carte` : `{ src, largeur, hauteur, alt, lieux: [{ nom, region, x, y (en % du fond), texte }], sources }`
- `etapes` : `{ items: [{ titre, detail }], ouverte?, legende, sources }`
- `surfaces` : `{ titre, items: [{ nom, valeur, texte }], legende, sources }`
- `courbe` : `{ titre, alt, points: [{ valeur, texte, repere }], sources }`
- `barres` : `{ titre, items: [{ nom, valeur, texte, mise? }], sources }`
- `suite` : `{ blocs }` (replié derrière « Lire la suite »)

`sources` : liste de `{ titre, url }` ou de textes simples. Affichées sans préfixe.

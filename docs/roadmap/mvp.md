# Validation du MVP

Les numéros correspondent aux priorités du cahier des charges. Une étape est livrée lorsque son parcours principal fonctionne. Les extensions de la vision produit restent dans ROADMAP.md.

| Priorités | Fonction utilisable | Vérification |
| --- | --- | --- |
| 1–2 | Trois applications, onze paquets, dépendances verrouillées | Installation pnpm figée, TypeScript strict et production Vite |
| 3–5 | Scène 3D, hiérarchie, inspecteur, caméra, panneaux | Capture Chromium, rotation de caméra par glissement droit |
| 6–7 | Nouveau plateau, grille carrée, hexagones, terrain | Création en navigateur, centres de toutes les cases testés dans les deux géométries |
| 8–9 | 115 objets dont 96 modèles Blender par clic ou dépôt, 638 modèles KayKit par clic | Dépôt sur le canevas à 1024 × 768 |
| 10–12 | Sélection, transformation XYZ, rotation, échelle, couleur, matériau | Geste sur la pièce, changement de rotation et vérification de la couleur sérialisée |
| 13–14 | Duplication, suppression, annulation et rétablissement | Vérification du nombre d’objets et des coordonnées successives dans le brouillon |
| 15 | JSON versionné, import, export, enregistrement automatique | Téléchargement, modification, réimportation et égalité structurelle |
| 16–18 | Dés, paquets, mains, cartes, rôle du joueur actif, copie de test | Rebond Rapier, lancer, pioche, changement de tour et comparaison avant/après |
| 19–21 | Salle privée, code, autorité serveur, alternance | Deux connexions réseau et deux fenêtres de jeu, refus des actions périmées et hors tour |
| 22 | Graphe événements, conditions et actions | Création dans React Flow d’une règle donnant sept points sur un lancer, exécution en partie |
| 23 | Copies en base et accès par propriétaire | Inscription et restauration via l’interface, rejet de la lecture par l’autre compte |

Les tests automatiques n’attestent ni la qualité graphique de toutes les configurations ni le comportement en charge. Les captures contrôlées utilisent Chromium avec SwiftShader, aux formats 1440 × 900 et 1024 × 768. Les essais de la base utilisent un PostgreSQL 17.5 temporaire sur l’interface locale. Le fichier Compose n’a pas été exécuté.

## Contrôles complémentaires 0.2

La vérification finale comprend 23 tests Vitest et 12 scénarios Playwright. Les mêmes parcours incluent le stockage PostgreSQL, un service de test S3rver et des connexions Colyseus réelles. Les versions de bureau et tablette ont été exercées sous Chromium avec SwiftShader. Le parcours tactile utilise des événements tactiles émulés sur une surface de 1 024 × 768. La configuration Docker et le service MinIO réel restent à valider séparément.

Les parcours incluent la rupture d’une connexion pendant un tour, l’insertion d’un modèle privé, la création d’une salle à partir d’une publication, la relecture d’un scénario, une course construite sans code, les textures, les imports, la simulation physique et le changement de langue. La procédure de charge figure dans [le scénario réseau](../architecture/load.md).

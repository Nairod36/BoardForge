# Scène et mesures

Le canevas travaille sur demande. La surface du plateau fusionne les tuiles en une géométrie avec couleurs par sommet. Les figurines combinent leurs primitives par objet, avec une ombre de contact et une lumière directionnelle. Les vignettes partagent un contexte WebGL et un cache. Le pointeur est projeté sur le plan XZ à la hauteur du départ. Le dépôt calcule le centre le plus proche sur une grille carrée ou hexagonale à rangées impaires décalées. Une prévisualisation reste locale pendant le geste.

Scénario de référence à mesurer sur un portable 16 Go avec iGPU Intel Iris Xe, Chrome, 1440 × 900 et DPR 1. Charger Les Îles d’Astral, attendre la compilation des shaders, puis orbiter pendant 30 secondes, déplacer le mage et zoomer. Collecter temps CPU/GPU aux centiles 50/95, mémoire et appels de dessin. Objectif de 60 images/s en mouvement, aucun rafraîchissement continu au repos. Les tests Chromium logiciels ne constituent pas une mesure de cet objectif.

Les vues Dessus, Isométrique et Orthographique utilisent une caméra orthographique. Le glisser depuis le fond projette les pieds des objets visibles dans un rectangle de sélection. Maj préserve la sélection précédente. Les zones restent alignées sur les axes X et Z, indépendamment de la rotation du marqueur.

P ouvre le tracé du parcours. Chaque clic crée une étape publique centrée sur une case. Les bonus changent le score du joueur à son arrivée. Sur un plateau neuf, « Configurer la course » ajoute les pions, le dé et un graphe modifiable. Un graphe qui fait déjà avancer les pions reste sous le contrôle du créateur. Les positions sont absolues, recalculer le parcours si les dimensions du plateau changent.

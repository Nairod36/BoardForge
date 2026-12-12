# Scène et mesures

Le canevas travaille sur demande. La surface du plateau fusionne les tuiles en une géométrie avec couleurs par sommet. Les figurines combinent leurs primitives par objet, avec une ombre de contact et une lumière directionnelle. Les vignettes partagent un contexte WebGL et un cache. Le pointeur est projeté sur le plan XZ à la hauteur du départ. Le dépôt calcule le centre le plus proche sur une grille carrée ou hexagonale à rangées impaires décalées. Une prévisualisation reste locale pendant le geste.

Scénario de référence à mesurer sur un portable 16 Go avec iGPU Intel Iris Xe, Chrome, 1440 × 900 et DPR 1. Charger Les Îles d’Astral, attendre la compilation des shaders, puis orbiter pendant 30 secondes, déplacer le mage et zoomer. Collecter temps CPU/GPU aux centiles 50/95, mémoire et appels de dessin. Objectif de 60 images/s en mouvement, aucun rafraîchissement continu au repos. Les tests Chromium logiciels ne constituent pas une mesure de cet objectif.

Limites actuelles du rendu : les vues dessus et axonométrique utilisent une projection perspective, les coordonnées Y désignent le pied de la pièce, les plateaux sont rectangulaires et le magnétisme reste une option d'édition. Aucun chargement de modèle externe.

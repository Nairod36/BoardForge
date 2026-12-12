# Scène et mesures

Le canevas travaille sur demande. La surface du plateau fusionne les tuiles en une géométrie avec couleurs par sommet. Les figurines combinent leurs primitives par objet, avec une ombre de contact et une lumière directionnelle. Les vignettes partagent un contexte WebGL et un cache. Le pointeur est projeté sur le plan XZ à la hauteur du départ. Le dépôt calcule le centre le plus proche sur une grille carrée ou hexagonale à rangées impaires décalées. Une prévisualisation reste locale pendant le geste.

Scénario de référence à mesurer sur un portable 16 Go avec iGPU Intel Iris Xe, Chrome, 1440 × 900 et DPR 1. Charger Les Îles d’Astral, attendre la compilation des shaders, puis orbiter pendant 30 secondes, déplacer le mage et zoomer. Collecter temps CPU/GPU aux centiles 50/95, mémoire et appels de dessin. Objectif de 60 images/s en mouvement, aucun rafraîchissement continu au repos. Les tests Chromium logiciels ne constituent pas une mesure de cet objectif.

Les vues Dessus, Isométrique et Orthographique utilisent une caméra orthographique. Le glisser depuis le fond projette les pieds des objets visibles dans un rectangle de sélection. Maj préserve la sélection précédente. Les zones restent alignées sur les axes X et Z, indépendamment de la rotation du marqueur.

P ouvre le tracé du parcours. Chaque clic crée une étape publique centrée sur une case. Les bonus changent le score du joueur à son arrivée. Sur un plateau neuf, « Configurer la course » ajoute les pions, le dé et un graphe modifiable. Un graphe qui fait déjà avancer les pions reste sous le contrôle du créateur. Les positions sont absolues, recalculer le parcours si les dimensions du plateau changent.

## Modèles et textures

Les [collections KayKit](../../models/README.md) ont un index de noms et de révisions dans le schéma. Le champ facultatif `Mesh.kit` contient uniquement une clé de cette liste, par exemple `town:car_taxi`. Il est réservé à `kind: "cube"` comme les maillages importés, mutuellement exclusif avec `triangles`. Les clients doivent disposer de la même révision du catalogue. Conserver les clés existantes lors des extensions. Pour un changement de géométrie incompatible, créer une autre clé. Le serveur valide les identifiants sans charger les maillages. Vite crée sept modules différés, intégrés au HTML de la version portable. Chaque face est décodée en couleurs de sommets à partir d’un tampon compressé. La teinte blanche conserve la palette. La scène et l’export GLB utilisent le même décodeur.

Menu du projet → Importer un modèle 3D. Limites de 2 Mo et 1 500 triangles. Formats OBJ à faces convexes (indices absolus ou relatifs), STL binaire ou ASCII (axe Z vertical), GLB 2 ou glTF 2 à buffer base64 intégré (un seul maillage et une primitive TRIANGLES). Le lecteur extrait les positions locales et les indices, recentre le modèle et ramène son plus grand côté à une unité. Les transformations de nœuds, matériaux, UV, normales et extensions optionnelles ne sont pas importés. Les images embarquées, le squelette et les animations sont refusés. Les fichiers eux-mêmes ne peuvent déclencher aucune récupération externe.

L’import par lien est lancé explicitement dans le navigateur. Seul un fichier HTTPS sur `raw.githubusercontent.com` est accepté, sans redirection, paramètres, cookies ou référent. Délai maximal de 15 s, lecture du flux bornée à 2 Mo. Le projet enregistre les positions normalisées. Il ne dépend plus du lien pour fonctionner. Les autres sites du répertoire s’ouvrent dans un onglet séparé.

Dans Apparence, le choix d’une image PNG, JPEG ou WebP pour une figurine ou un décor remplace la teinte par du blanc. Le projet enregistre les pixels RGBA 128 × 128, appliqués par projection sur les axes locaux. Limites de 4 Mo et 8 millions de pixels en entrée, 4 096 par côté. Le schéma refuse les textures sur les cartes, dés et paquets. Un fichier JSON complet est limité à 2 Mo et une partie en ligne à 256 000 octets. Utiliser de petits modèles pour rester dans ces limites. L’import ne transmet rien au serveur.

## Simulation locale

Activer « Physique locale » dans l’inspecteur puis « Tester » et « Simuler la physique ». Rapier calcule une trajectoire de quatre secondes maximum à 60 pas par seconde pour 48 corps visibles au plus. Le lecteur permet de mettre en pause, avancer d’une image, rembobiner ou annuler. Seule la copie temporaire en jeu change. Toute autre action interrompt la lecture. Les objets verrouillés restent fixes. Les collisions utilisent des boîtes alignées sur les axes ou des sphères sur un plateau bordé. Le relief hexagonal utilise une approximation par boîtes. Les dés conservent leurs résultats calculés par le moteur. Cette simulation de chute et de glissement est disponible uniquement en test local.

## Animations en partie

Les effets de déplacement, rebond de dé, retournement de carte, pioche, impulsion et impact sont locaux au rendu. Le moteur valide immédiatement l’action. Le client anime les groupes Three.js sur une durée bornée puis arrête les demandes d’images. Les pions de course suivent les points intermédiaires du trajet. Les animations peuvent être désactivées en partie et respectent le réglage de réduction des mouvements du navigateur à l’ouverture.

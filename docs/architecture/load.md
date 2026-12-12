# Scénario de charge local

Lancer `node --import tsx scripts/load.ts`. Le script démarre une instance Colyseus sur la boucle locale, connecte 16 clients WebSocket à la scène Les Îles d’Astral puis fait alterner 96 tours. Il attend la même révision sur les seize répliques après chaque action et contrôle l’état final. Ce test ne démarre ni navigateur ni stockage disque.

Sur l’environnement de développement Node 24, la dernière exécution en version 0.2 a mesuré 9,8 ms à la médiane, 19,5 ms au 95e centile et 290,0 ms au maximum entre l’envoi et la réception par tous les clients, avec vérification toutes les 2 ms. Les 1 536 mises à jour totalisaient 343 712 octets en JSON contre 20 134 656 pour les états projetés complets. Les octets comparent les contenus JSON équivalents et excluent le transport, les verrous et les connexions initiales. Ce cas ne prédit ni le débit Internet ni les performances 3D.

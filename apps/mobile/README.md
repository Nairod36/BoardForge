# BoardForge mobile

La version mobile partage les salons et les comptes de BoardForge avec le site. Le code du jeu et les styles sont empaquetés à la compilation de chaque application. Les projets, l'éditeur de campagnes et les règles visuelles restent sur le web. Le navigateur intégré utilise l'origine HTTPS de BoardForge afin de conserver les cookies de session sécurisés et les connexions Colyseus. Aucun jeton de siège ne figure dans un lien partagé.

## Critères de validation

- Ouvrir les salons et le catalogue sans permettre l'accès à l'atelier, même via un lien ou un compte connecté.
- Rejoindre un salon par code, retrouver son salon personnel, ouvrir une table et jouer à deux depuis un téléphone.
- Conserver l'interface utilisable en portrait, en paysage et avec le clavier. Ne pas démarrer de scène 3D sur l'accueil mobile.
- Produire un APK de test, un Android App Bundle, un simulateur iPhone et les variantes de distribution signées si les identifiants sont configurés.
- Séparer la compilation de toute publication publique.

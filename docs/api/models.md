# Modèles réutilisables

Le profil VPS définit `MODEL_STORAGE=database`. Il conserve les modèles dans la table SavedModel avec une clé composée du compte et du modèle. Le serveur sérialise les créations d’un même propriétaire lors du contrôle de la limite de 100 modèles. Les routes restent identiques. Le changement de mode ne transfère pas les modèles existants.

## Stockage S3

Démarrer le service local avec `docker compose --profile assets up -d minio`. Dans la console locale sur le port 9001, créer un bucket privé tableverse, puis activer les cinq variables S3 de .env.example dans .env. Les valeurs proposées sont réservées au développement sur machine locale. Pour un hébergeur compatible S3, utiliser son origine HTTPS sans chemin, sa région et des identifiants limités au bucket privé. Relancer l’API. Aucune clé n’est transmise à Vite.

Après connexion, sélectionner une pièce puis ouvrir Mes projets en ligne → Mes modèles privés. Chaque sauvegarde écrit une nouvelle entité validée. « Insérer » en crée une copie au centre du plateau avec un nouvel identifiant. Le propriétaire initial doit correspondre à un siège existant. Supprimer un modèle laisse intactes les copies intégrées dans les jeux.

GET /api/models liste les modèles du compte. POST crée une entrée de 256 000 octets maximum. GET /api/models/:id relit et valide le JSON. POST /api/models/:id/delete le retire. Le serveur déduit le préfixe du compte connecté. Le contrôle de 100 entrées est indicatif en cas d’écritures concurrentes. Ne pas partager le bucket entre environnements. Pour les tests d’intégration, fournir les variables S3 et TEST_S3=1 avec TEST_DATABASE=1 sur des services isolés.

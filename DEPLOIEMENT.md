# Mise en ligne gratuite (Vercel + Turso + Vercel Blob)

1. **Turso** (turso.tech, sans carte) : créer une base, copier son URL `libsql://...` et créer un jeton.
2. **Vercel** (vercel.com, offre Hobby) : importer le dépôt GitHub (branche choisie).
3. Dans Vercel, **Storage -> Blob** : créer un stockage public relié au projet (ajoute `BLOB_READ_WRITE_TOKEN`).
4. Variables d'environnement du projet : `AUTH_SECRET` (32 caractères au moins), `INVITE_CODE`,
   `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `NEXT_PUBLIC_STORAGE=blob`
   (et `XAI_API_KEY`, `XAI_BASE_URL`, `XAI_MODEL` si l'IA de Mofon'aina est utilisée).
5. Déployer. Créer d'abord le compte administrateur sur le site en ligne.
6. Sauvegarde : mettre `TURSO_DATABASE_URL` et `TURSO_AUTH_TOKEN` dans `.env` puis `npm run backup`.

Limites gratuites : 1 Go de fichiers (Vercel Blob). Les fichiers en ligne ne sont pas copiés par `npm run backup`.

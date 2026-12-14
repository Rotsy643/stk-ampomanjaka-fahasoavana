# STK Ampomanjaka Fahasoavana

Application web de la chorale **STK Ampomanjaka Fahasoavana** : espace membre avec fil d'actualité, chat, répertoire de chants, gestion du programme, instruments et Mofon'aina du jour.

## Fonctionnalités

- **Connexion / Inscription** — chaque membre crée son compte (email + mot de passe). Le premier compte créé devient **administrateur**.
- **Accueil** (page d'abord affichée) — fil d'actualité style Facebook : publications de photos, vidéos et actualités, avec likes et commentaires.
- **Chants** — tous les titres avec leur solfa (image ou PDF) et leur playback (audio) si disponibles. Chacun peut ajouter un nouveau chant (titre, catégorie, tonalité, solfa, playback).
- **Gestion** — répertoire groupé par catégorie et filtrable (catégorie, tonalité, recherche), plus le programme manuel des chants à chanter prochainement (date + occasion).
- **Chat** — messages privés entre membres et conversations de groupe (ex : pupitres), rafraîchissement automatique.
- **Instruments** — diapason (La 440 Hz réglable + notes de référence), piano (un octave jouable) et métronome (40–208 BPM). Sons générés par le navigateur, aucun fichier à télécharger.
- **Mofon'aina** — verset du jour en **malgache et en français**, généré par l'IA (Grok) à partir de la photo du Mofon'aina 2027, avec correction/saisie manuelle possible.

## Technologies (100 % gratuit)

| Élément | Choix |
|---|---|
| Framework | Next.js 15 (React 19) + TypeScript |
| Style | Tailwind CSS (responsive, mobile → desktop) |
| Base de données | SQLite (fichier `data/stk.db`) via better-sqlite3 |
| Fichiers (solfa, playback, photos, vidéos) | stockés dans `data/uploads/` |
| Authentification | sessions JWT (cookie httpOnly) + mots de passe hashés (bcrypt) |
| IA Mofon'aina | API xAI (Grok), compatible OpenAI |

## Installation sur ton PC

1. Installe [Node.js 20 ou plus](https://nodejs.org) (LTS).
2. Ouvre un terminal dans le dossier du projet puis :

```bash
npm install
npm run dev
```

3. Ouvre **http://localhost:3000** dans ton navigateur.
4. Crée ton compte : **le premier compte créé devient administrateur**.

## Configurer Mofon'aina (IA)

1. Copie `.env.example` en `.env` (déjà créé si besoin).
2. Place la **photo du Mofon'aina 2027** dans `data/mofonaina/mofonaina.jpg` (ou change `MOFONAINA_IMAGE` dans `.env`).
3. Crée une clé API sur [console.x.ai](https://console.x.ai) et renseigne-la dans `.env` :

```
XAI_API_KEY=ta-cle-ici
XAI_BASE_URL=https://api.x.ai/v1
XAI_MODEL=grok-2-vision-1212
```

4. Redémarre le serveur. La page Mofon'aina extraira le verset du jour (malgache + français) — les versets sont mis en cache par jour dans la base. Sans clé API, la saisie manuelle reste possible (réservée aux admins).

> ⚠️ Change `AUTH_SECRET` dans `.env` avant toute mise en ligne.

## Sauvegarde

Toutes les données sont dans le dossier `data/` : copie-le pour tout sauvegarder (base de données + fichiers uploadés).

## Déploiement plus tard (gratuit)

- **Vercel** (gratuit) pour l'application.
- **Supabase** ou **Neon** (gratuits) pour la base PostgreSQL en ligne — la migration depuis SQLite se fera avec Prisma.
- **Supabase Storage** ou **Cloudflare R2** (gratuits) pour les fichiers (photos, vidéos, playbacks).
- L'IA Mofon'aina fonctionnera tel quel (l'API xAI est appelée côté serveur).

## Structure du projet

```
src/
  app/
    page.tsx          → Accueil (fil d'actualité)
    login/            → Connexion / Inscription
    chants/           → Répertoire des chants (solfa + playback)
    gestion/          → Filtres + programme des chants à venir
    chat/             → Messages privés et groupes
    instruments/      → Diapason, piano, métronome
    mofonaina/        → Verset du jour (IA)
    api/              → Routes API (auth, posts, songs, chat, mofonaina…)
  components/AppShell.tsx  → Navigation (sidebar + menu mobile)
  lib/                 → Base de données, sessions, helpers
data/
  stk.db               → Base SQLite (créée automatiquement)
  uploads/             → Fichiers uploadés
  mofonaina/           → Photo du Mofon'aina 2027
```

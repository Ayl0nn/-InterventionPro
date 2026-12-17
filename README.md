# InterventionPro

Interface web d'InterventionPro, construite avec React, TypeScript et Vite. L'authentification de l'étape 3 utilise Supabase Auth.

## Prérequis

- Node.js LTS, qui inclut npm.
- Un navigateur récent.
- Un projet Supabase gratuit pour activer l'authentification.

## Installer les dépendances

Dans PowerShell, ouvrez ce dossier et lancez :

```powershell
npm.cmd install
npm.cmd run dev
```

`npm.cmd` évite le blocage de `npm.ps1` par la stratégie d'exécution de PowerShell. Vite affiche une adresse locale, généralement `http://localhost:5173`.

## Relier le projet Supabase

1. Créez un projet Supabase. Choisissez une région européenne précise, par exemple `West EU (Paris)`, si elle est proposée. La région du projet ne peut pas être changée après sa création.
2. Dans les réglages d'authentification, gardez la confirmation d'adresse e-mail activée.
3. Dans les réglages d'URL d'authentification, définissez `http://localhost:5173` comme URL du site et ajoutez `http://localhost:5173/**` aux URL de redirection autorisées pour le développement local.
4. Copiez l'URL du projet et sa clé **Publishable** depuis le tableau de bord Supabase. Ne copiez jamais une clé **Secret** ou `service_role` dans l'application.
5. À la racine du projet, copiez `.env.example` vers `.env.local`, puis remplacez les deux valeurs d'exemple par celles du projet.
6. Redémarrez Vite après toute modification de `.env.local`.

Les variables `VITE_...` sont intégrées au code envoyé au navigateur. La clé Publishable est prévue pour cet usage ; la sécurité des futures tables reposera sur les règles RLS, qui seront ajoutées avant toute donnée métier.

## Vérifications

```powershell
npm.cmd run build
```

Le site compilé sera placé dans `dist/`. Avec `npm.cmd run dev`, vérifiez le parcours réel : inscription, confirmation par e-mail, connexion, mauvais mot de passe, réinitialisation du mot de passe et déconnexion. Il faut configurer Supabase avant ces essais.

## État actuel

La page de présentation et l'authentification sont présentes. Les rapports, le stockage des photos, la signature, les PDF et les paiements ne sont pas encore implémentés. La base de données ne contient pas encore de tables métier.

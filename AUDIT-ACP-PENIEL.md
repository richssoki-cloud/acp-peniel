# ACP Peniel — rapport de première évolution et audit

## Architecture constatée
Le dépôt initial est un site statique HTML/CSS/JavaScript, sans serveur applicatif. L'ancien `admin.html` modifiait `window.SITE`, conservait un brouillon dans `localStorage` et demandait de télécharger puis remplacer `data/site.js`. Il n'y avait donc ni authentification côté serveur, ni autorisation centrale, ni base de données partagée.

La page `direct.html` disposait déjà d'un lecteur et d'un calcul d'activation basé sur l'horaire. Le contenu initial avait `live.url` vide et `live.active` à `false`. Une diffusion réelle ne pouvait donc pas être confirmée à partir de l'archive seule.

## Changements réalisés dans cette version
- Conservation de GitHub Pages pour les pages publiques.
- Ajout du socle Supabase : authentification, contenu central JSON, rôles d'administration, journal d'activité et bucket d'images.
- Remplacement de l'accès libre à l'administration par une connexion e-mail/mot de passe et une vérification du rôle `admin` ou `editor`.
- Synchronisation automatique des modifications avec la base centrale après authentification.
- Ajout d'un tableau de bord avec compteurs d'événements, prédications, serviteurs et départements.
- Ajout des rubriques Serviteurs, Départements et Galerie dans l'administration.
- Ajout du téléversement des photos JPG/PNG/WebP, limité à 5 Mo côté navigateur et côté bucket.
- Ajout de l'affichage public des départements, serviteurs et photos publiés depuis l'administration.
- Chargement des contenus distants par les pages publiques, avec repli sur les données statiques si Supabase n'est pas configuré ou indisponible.
- Ajout d'une validation HTTPS et d'une liste d'hôtes autorisés pour les liens de réseaux sociaux et le lecteur EN DIRECT.
- Validation des chemins et extensions des images, PDF, audios et vidéos affichés.
- Mise à jour du cache PWA pour les nouveaux scripts et changement de version du service worker.

## État de EN DIRECT
- Le lecteur YouTube et Facebook existant est conservé et ses URL sont maintenant contrôlées avant intégration.
- Une URL TikTok peut être ajoutée comme lien externe, mais ne devient pas automatiquement un lecteur TikTok Live.
- Le statut actif reste une commande configurée dans ACP (ou calculée selon l'horaire). Il ne prouve pas que la plateforme émet réellement.
- Le fichier fourni ne contient ni URL de diffusion active, ni jeton de plateforme, ni preuve de flux en cours. Le test d'une diffusion réelle reste donc à faire avec les comptes officiels et une URL publique.

## À faire avant mise en production
1. Créer le projet Supabase et exécuter `supabase/schema.sql`.
2. Créer le compte Auth du premier administrateur, puis lui attribuer le rôle avec son UUID.
3. Configurer l'URL et la clé publique Supabase dans `js/supabase-config.js`.
4. Déployer les fichiers sur GitHub Pages et tester connexion, publication, affichage public et téléversement de photos.
5. Renseigner l'URL publique du direct et effectuer un test en direct réel.
6. Pour la publication automatique sur Facebook/YouTube/TikTok : enregistrer les applications développeur, obtenir les permissions, puis ajouter des fonctions backend sécurisées pour OAuth et les appels API. Les secrets ne doivent jamais être placés dans GitHub Pages.

## Vérifications effectuées sur le paquet
- Syntaxe JavaScript vérifiée avec `node --check`.
- Structure des données `window.SITE` vérifiée.
- Les 12 pages HTML ont été analysées.
- Les pages publiques qui chargent `core.js` chargent aussi le client de synchronisation.
- La configuration fournie ne contient que des valeurs de remplacement, aucun secret réel.

Cette vérification statique ne remplace pas les essais sur le projet Supabase réel et sur les comptes sociaux officiels.

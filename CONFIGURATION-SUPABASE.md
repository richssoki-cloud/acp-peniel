# ACP Peniel — mise en service du backend Supabase

Le dépôt GitHub Pages reste l'hébergement du site statique. Supabase fournit l'authentification, la base centrale et le stockage des médias.

## 1. Créer le projet Supabase
1. Créer un projet sur https://supabase.com/.
2. Ouvrir **SQL Editor** et exécuter tout le fichier `supabase/schema.sql`.
3. Dans **Authentication > Providers**, conserver Email activé. Désactiver l'inscription publique si elle n'est pas nécessaire.
4. Dans **Authentication > Users**, créer le compte du premier administrateur.
5. Copier l'UUID de cet utilisateur et exécuter dans SQL Editor :

```sql
insert into public.admin_roles (user_id, role)
values ('UUID_DE_L_UTILISATEUR', 'admin');
```

Ne pas rendre l'inscription administrateur publique.

## 2. Configurer le site GitHub Pages
Dans `js/supabase-config.js`, remplacer :
- `https://TON-PROJET.supabase.co` par l'URL du projet ;
- `REMPLACER_PAR_LA_CLE_ANON_OU_PUBLISHABLE` par la clé **anon/publishable** du projet.

Cette clé est publique et peut être présente dans le navigateur. La protection des données repose sur les politiques RLS installées par `supabase/schema.sql`. Ne jamais utiliser la clé `service_role` dans le dépôt GitHub.

Commit/push les fichiers modifiés sur GitHub. Attendre le déploiement GitHub Pages puis ouvrir `admin.html`.

## 3. Première connexion
Seul un utilisateur déjà présent dans `admin_roles` peut accéder à l'administration. Se connecter avec son e-mail et son mot de passe. Les modifications sont synchronisées dans `site_content` et lues par les pages publiques.

## 4. Photos
Les formulaires Serviteurs, Départements et Galerie acceptent les images JPG, PNG et WebP de 5 Mo maximum. Elles sont stockées dans le bucket `church-media`.

## 5. Limites actuelles des réseaux sociaux et du direct
- YouTube et Facebook peuvent être intégrés au lecteur à partir d'une URL publique compatible.
- La connexion OAuth de pages Facebook/chaînes YouTube et la publication automatique ne sont pas activées par ce socle. Elles nécessitent des applications développeur, des permissions approuvées et un backend de confiance pour garder les secrets.
- TikTok Live n'offre pas un flux universel intégrable par simple URL. L'accès dépend des droits du compte et des API/programmes autorisés par TikTok.
- L'état « en direct » du site indique pour l'instant l'état de publication configuré dans ACP, pas une détection garantie de l'état réel du flux chez chaque plateforme.

## 6. Contrôles de sécurité
- Ne jamais committer de mot de passe, clé `service_role`, secret OAuth ou jeton privé.
- Utiliser HTTPS (GitHub Pages le fournit).
- Activer la MFA pour les comptes administrateurs lorsque disponible.
- Limiter les comptes dans `admin_roles` et supprimer les accès qui ne sont plus nécessaires.
- Vérifier régulièrement les journaux et les utilisateurs Auth.

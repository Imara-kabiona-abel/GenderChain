# GenderChain : comptes, audience, articles, certificats ancrés sur Cardano

Ce dossier ajoute quatre fonctions au site genderchain.africa (site statique sur GitHub Pages), sans le réécrire.

| Besoin | Solution | Où |
|---|---|---|
| 1. Comptes (e-mail + mot de passe) | Supabase Auth, confirmation par e-mail, réinitialisation du mot de passe | bouton « Connexion » dans le menu (`js/gc.js`) |
| 2. Fréquentation pour l'admin | Mesure anonyme (sans cookie, sans IP) et tableau de bord | `admin.html` > Audience |
| 3. Articles et mises à jour | Rédaction, brouillon, publication, affichage sur le site | `admin.html` > Articles, section « Articles » du site |
| 4. Sécurité et blockchain | Règles SQL strictes + certificats vérifiables dont la racine de Merkle est inscrite sur Cardano | `supabase/schema.sql`, `certificat.html`, `admin.html` > Certificats |

**Pourquoi Supabase ?** Un site GitHub Pages ne peut pas stocker de comptes. Supabase fournit gratuitement (offre de départ) une base Postgres, l'authentification et des règles de sécurité par ligne (Row Level Security). La clé « anon » présente dans le code est publique par conception : c'est le SQL qui protège les données.

## Mise en route (environ 30 minutes)
1. **Créer le projet.** Sur supabase.com, créez un projet (choisissez la région la plus proche, par exemple en Europe). Notez l'URL et la clé « anon / publishable » (Project Settings > API). **Ne copiez jamais la clé `service_role` dans le site.**
2. **Créer les tables.** SQL Editor > New query > collez `supabase/schema.sql` > Run.
3. **Régler l'authentification** (Authentication > Providers / URL Configuration) : confirmation de l'e-mail activée ; Site URL = `https://genderchain.africa` ; Redirect URLs = `https://genderchain.africa/**` ; longueur minimale du mot de passe 10 ou plus ; connexions anonymes désactivées. Recommandé : activer Cloudflare Turnstile (Authentication > Attack Protection) et copier la clé de site dans `TURNSTILE_SITEKEY`.
4. **Configurer le site.** Ouvrez `js/gc-config.js` et remplacez les deux lignes `COLLE_ICI…`.
5. **Mettre les fichiers dans le dépôt GitHub** : `admin.html`, `certificat.html`, `confidentialite.html`, dossier `js/` (avec `vendor/`), dossier `supabase/` (optionnel). Gardez les chemins.
6. **Modifier `index.html`** (trois ajouts, voir ci-dessous).
7. **Devenir administrateur.** Sur le site, créez votre compte et confirmez l'e-mail. Puis, dans SQL Editor, exécutez une fois : `update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'VOTRE_EMAIL');` Ensuite ouvrez `https://genderchain.africa/admin.html`.

### Modifications à faire dans `index.html`
**a)** Juste avant la ligne `<script src="js/main.js"></script>`, ajoutez :
```html
<script src="js/gc-config.js"></script>
<script src="js/vendor/supabase.js"></script>
<script src="js/gc-core.js"></script>
<script src="js/gc.js" defer></script>
```
**b)** Juste avant le commentaire `<!-- ============ ACTUALITES ============ -->`, ajoutez la section :
```html
<section id="articles" class="section">
  <div class="section-head">
    <p class="eyebrow" data-fr="Publications" data-en="Publications">Publications</p>
    <h2 data-fr="Articles et mises à jour" data-en="Articles and updates">Articles et mises à jour</h2>
  </div>
  <div id="articlesGrid"><p>…</p></div>
</section>
```
**c)** Dans le pied de page, dans la seconde liste `footer-links`, ajoutez deux lignes :
```html
<li><a href="certificat.html" data-fr="Vérifier un certificat" data-en="Verify a certificate">Vérifier un certificat</a></li>
<li><a href="confidentialite.html" data-fr="Confidentialité" data-en="Privacy">Confidentialité</a></li>
```
**d)** Remplacez le texte du bandeau de cookies par : « Ce site utilise uniquement un stockage technique nécessaire (langue, connexion à votre compte). La mesure d'audience est anonyme, sans cookie ni adresse IP. Aucune publicité, aucun traceur tiers. »

## Utilisation
- **Audience** : sessions et pages vues du jour et de la période, courbe par jour, pages les plus vues, provenance, appareils, nombre de comptes. Une « session » est une visite dans un onglet, pas une personne unique.
- **Articles** : texte simple avec `## titre`, `- liste`, `**gras**`, `[lien](https://…)`. Le HTML saisi est neutralisé. Image de couverture par lien https.
- **Certificats** : saisissez le titulaire, l'intitulé et la date ; un code `GC-XXXXXXXXXX` est créé. Le titulaire peut voir ses certificats dans « Mon compte » si vous avez saisi son e-mail. Lien de vérification public : `certificat.html?code=…` (utilisable dans un QR code).
- **Ancrage Cardano** : quand plusieurs certificats sont en attente, « Ancrer » écrit la racine de Merkle de ce lot dans une transaction (métadonnées 674). Après ancrage, les certificats du lot ne peuvent plus être modifiés ni supprimés, même par un administrateur (règles SQL). La page publique recalcule l'empreinte et la racine dans le navigateur et renvoie vers l'explorateur.
- **Tester d'abord sur Preprod** : `NETWORK: "Preprod"` dans `gc-config.js`. Pour la production, passez à `"Mainnet"` seulement après un essai complet : des frais réels en ADA sont alors débités. Utilisez un portefeuille dédié contenant peu d'ADA, ne saisissez jamais votre phrase de récupération sur un site, et créez une clé Blockfrost par réseau.

## Sécurité : liste de contrôle
**Déjà dans le code**
- Données fermées par défaut (RLS) : le public ne lit que les articles publiés ; audience et certificats passent par des fonctions contrôlées ; un membre ne peut jamais modifier son rôle ; l'administration exige le rôle `admin` vérifié côté base.
- Aucune adresse IP ni cookie de suivi ; `admin.html` et `certificat.html` ne sont pas mesurés ; `admin.html` est en `noindex`.
- Tout texte affiché est échappé (guillemets compris) ; le Markdown n'accepte que des liens https ou mailto ; la bibliothèque Supabase est **hébergée dans le dépôt** (`js/vendor/supabase.js`, version 2.120.0) : pas de dépendance à un CDN sur le site public.
- Certificats ancrés et ancres figés par des déclencheurs SQL.
- Refus d'un portefeuille qui n'est pas sur le réseau configuré.

**À faire de votre côté**
1. **Cloudflare** (votre DNS) > Rules > Transform Rules > Modify Response Header : `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security: max-age=31536000` (une fois HTTPS vérifié), `X-Frame-Options: DENY`.
2. **CSP** : commencez en mode « rapport seulement » (`Content-Security-Policy-Report-Only`) avec : `default-src 'self'; script-src 'self' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://*.supabase.co https://formspree.io; frame-src https://challenges.cloudflare.com; form-action 'self' https://formspree.io; base-uri 'self'; object-src 'none'`. Vérifiez que rien ne casse (le fichier `js/main.js` charge peut-être d'autres services pour les actualités : ajoutez-les à `connect-src`/`img-src`), puis passez en mode « bloquant ». Pour `/admin.html` seulement, ajoutez `https://unpkg.com` à `script-src` et `'wasm-unsafe-eval'`, car l'ancrage charge la bibliothèque Lucid.
3. **GitHub** : activez l'authentification à deux facteurs, protégez la branche `main`, ne déposez jamais de clé secrète dans le dépôt.
4. **Compte admin** : adresse e-mail dédiée et mot de passe unique et long. L'authentification à deux facteurs de l'administration n'est pas incluse (voir plus bas).
5. **Sauvegardes** : exportez chaque mois les tables `certificates` et `anchors` (Table Editor > Export CSV). Les certificats sont la donnée la plus précieuse.
6. **Nettoyage de l'audience** (facultatif) : `delete from public.visits where created_at < now() - interval '400 days';`

## Ce qui a été testé, et ce qui ne l'a pas été
- **Testé** : le schéma SQL sur un vrai Postgres (27 contrôles : un membre ne peut pas devenir admin, le public ne lit pas les visites ni les certificats, les ancres et certificats ancrés sont figés, les statistiques sont refusées aux non-admins, etc.), et les pages avec un client Supabase **simulé** (affichage sans injection de code, inscription, connexion, compte, audience, articles, émission de certificats, ancrage manuel, refus d'un non-admin, quatre cas de vérification de certificat).
- **Non testé** : un vrai projet Supabase (courriels de confirmation, Turnstile), l'ancrage avec un vrai portefeuille, Lucid et Blockfrost (chargés depuis unpkg, version 0.10.7 fixée), les en-têtes Cloudflare. Validez chaque point sur Preprod avant d'ouvrir au public.

## Non inclus (à prévoir ensuite)
Double authentification de l'administrateur, connexion par portefeuille Cardano, suppression de compte en libre-service, envoi d'images pour les articles (lien https seulement), commentaires, et intégration de la newsletter.

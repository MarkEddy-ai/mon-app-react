## Résumé
Finalisation de la base technique **SGPP-ERP** sur la branche `feat/erp-v2-architecture` : intégration du provider d'authentification Convex (`ConvexProviderWithAuth`), structuration de l'adaptateur OIDC/JWT, protection des requêtes frontend par gardes `"skip"`, centralisation des utilitaires monétaires/portuaires et synchronisation des déploiements **dev** et **prod**.

## Changements clés
- **Auth & RBAC (`convex/lib/rbac.ts`, `src/main.jsx`, `src/auth/useConvexAuthAdapter.js`)**
  - Branchement de `ConvexProviderWithAuth` avec `ErrorBoundary` (`c6fee23`) et adaptateur OIDC/JWT (`f5860dd`) respectant `{ isLoading, isAuthenticated, fetchAccessToken }` (prêt pour Clerk, Auth0 ou Keycloak, verrouillé en `"skip"` par défaut).
  - Maintien des contrôles serveur `requireAuthenticatedProfile` (`by_authUserId`, `isActive: true`), `requireNationalReadAccess`, `requirePortWriteAccess` (lecture seule stricte pour `AUDITEUR`, périmètre `portId` pour `PORT`, accès global pour `SUPER_ADMIN`) et `requireSuperAdmin`.
- **Gardes `"skip"` anti-cascade**
  - `src/hooks/useConvexUsagers.js` (`3ed4ef6`) : `listPorts`, `listUsagers` et `listBiensDomaniaux` conditionnés à `useConvexAuth()`.
  - `src/components/Module4Consolidation.jsx` (`3ed4ef6`) : `listUnites` et `listPorts` protégés par `useConvexAuth()` + `"skip"`.
  - `src/components/Module3Reglements.jsx` (`36c278e`) : `api.facturation.listFactures` conditionné par `facturesAuthReady` et `facturesArgs`.
- **Utilitaires centralisés & règles métier**
  - Ajout de `src/lib/formatMoney.js` (`parseCentimes`, `parseDzdToCentimes`, `formatCentimesInput`, `formatMoney` en `BigInt`/centimes entiers sans flottants) et `src/lib/portCodes.js` (`normalizePortCode`, `createPortLookup`), vérifiés sans import cassé sur `src/`.
  - Conservation des montants en centimes entiers et des écritures *append-only* (aucune suppression physique).

## Vérifications exécutées
- Audits statiques : `check-forbidden-ops.mjs`, `check-duplicates.mjs`, `check-dead-exports.mjs` -> **OK**.
- Croisement des exports de `src/lib/formatMoney.js` et `src/lib/portCodes.js` vs `src/` -> **0 import manquant**.
- Build frontend : `npm run build` -> **OK** (`vite build`).
- Déploiements Convex :
  - **Prod (`patient-bulldog-354`)** : déployé via `npx convex deploy` (aucun index supprimé).
  - **Dev (`blissful-shrimp-413`)** : synchronisé via `npx convex dev --once` ; référentiels `UNITE_TIPAZA` et 5 ports actifs (`BOUHAROUN`, `TIPAZA`, `KHEMISTI`, `CHERCHELL`, `GOURAYA`) présents.

## Points de vigilance / Avant mise en service
- **Domaine OIDC/JWT** : `CONVEX_AUTH_DOMAIN` vaut encore `votre-tenant.clerk.accounts.dev` sur dev et prod ; renseigner l'émetteur réel avant ouverture utilisateur.
- **Amorçage `profiles`** : les tables `profiles` (dev et prod) et les tables métier sont encore vides ; insérer un profil actif (`authUserId === jwt.sub`, `isActive: true`, unicité `by_authUserId`) et raccorder le SDK dans `src/auth/useConvexAuthAdapter.js`.
- **Scripts de seed / migrations** : décider de la conservation ou du retrait de `convex/migrations/seedFromAppPorts.ts`, `convex/migrations/seedPiloteTipaza.ts` et `seedReferentielBatch` avant merge final.
- **Recette navigateur** : exécuter la matrice `Direction`, `BOUHAROUN` (`CHEF_PORT`), `AUDITEUR` et comportement `"skip"` avant auth.

# Instructions Copilot — ERP national SGPP

## Références et périmètre

- Le dictionnaire métier national est [`docs/domaine/dictionnaire-donnees.md`](../docs/domaine/dictionnaire-donnees.md).
- Le schéma Convex et ses validateurs dans `convex/schema.ts` sont la référence des noms de tables, champs, types et enums réellement acceptés.
- Ne change ni une règle métier validée, ni le modèle de données, ni la structure des dossiers sans signaler l'écart et demander confirmation.
- Les données nationales sont pilotées par les enregistrements `ports` et `unites`. Les 46 ports et les 4 unités sont la configuration cible, pas des constantes à coder en dur. La Direction Générale est le niveau consolidateur, pas une table ou un port.

## Hiérarchie et accès

La hiérarchie métier a trois niveaux, reliés dynamiquement : **Ports (`ports`) → Unités (`unites`) → Direction Générale**. Chaque port référence son unité par `uniteId`; un poste national peut consulter et consolider les données des 46 ports.

- Chaque poste reçoit un compte d'authentification avec une adresse de connexion et un mot de passe géré par le fournisseur d'authentification. `profiles` lie l'identité authentifiée (`authUserId`) au poste et conserve `emailPoste`; il ne contient pas de mot de passe. Ne jamais stocker, afficher, journaliser ou exporter un mot de passe.
- Dans toute query qui donne accès aux données nationales, exiger un profil actif avec `requireNationalReadAccess`. Les recherches et filtres doivent pouvoir couvrir les 46 ports; ne pas imposer implicitement le seul port d'affectation en lecture.
- Avant toute création, modification, annulation ou contre-passation métier, appeler `requirePortWriteAccess` dans la mutation serveur. Un poste de niveau `PORT` ne peut écrire que si `targetPortId === profile.portId`. Le droit de lecture national ne confère aucun droit d'écriture national. `AUDITEUR` est en lecture seule; seul `SUPER_ADMIN` peut passer outre pour une opération de maintenance explicitement autorisée.
- Ne jamais faire confiance à un `profileId`, rôle, `portId` ou `uniteId` fourni par le client pour déterminer l'identité ou l'autorisation. Résoudre le profil depuis l'identité authentifiée côté serveur.
- Les contrôles d'interface améliorent l'UX mais ne remplacent jamais les contrôles d'autorisation dans les fonctions Convex.

## Finance et comptabilité

- Toutes les valeurs monétaires métier sont des **entiers en centimes DZD**. Un montant de 1 234,56 DZD est stocké comme 123456 centimes. Ne pas stocker de montants flottants en DZD, arrondir implicitement ou recalculer une règle tarifaire dans React.
- Déléguer les calculs financiers au futur crate Rust `crates/sgpp-finance-core`, utiliser `rust_decimal` pour les calculs décimaux puis exposer une interface WASM déterministe. L'interface applicative transmet et reçoit des montants en centimes entiers.
- Le schéma Convex actuel valide plusieurs champs `*Centimes` avec `v.number()`, ce qui ne garantit pas à lui seul l'intégralité. Les mutations doivent rejeter les valeurs qui ne sont pas des entiers sûrs en centimes; toute évolution des validateurs doit être signalée et migrée sans casser les données existantes.
- Ne jamais supprimer physiquement une facture (`factures`) ou un règlement (`reglements`). Utiliser les statuts, avoirs/annulations métier et contre-passations prévues; chaque opération comptable significative doit produire une entrée append-only avec `logAuditEvent` dans `auditLogs`.
- Les montants enregistrés dans `quitus` sont une photographie au moment de délivrance. Ne pas présenter un quitus comme une vue recalculée des soldes actuels.

## Interface et exports

- Les composants React nouveaux ou substantiellement remaniés restent sous **350 lignes**. Si une évolution ferait dépasser cette limite, extraire des composants ou hooks cohérents; ne pas lancer une refonte générale d'un écran existant.
- Tout CSV produit par l'application est encodé en UTF-8 avec BOM (`EF BB BF`), utilise `;` comme séparateur et échappe correctement les guillemets, séparateurs et retours à la ligne contenus dans les cellules.
- Garder les colonnes métier publiées stables. Un changement de nom, d'ordre ou d'unité nécessite de documenter une nouvelle version du format; ne pas convertir silencieusement les formats historiques.
- N'afficher dans l'UI aucune donnée personnelle d'un administrateur. Ne pas exposer adresses de connexion, coordonnées privées, matricules personnels, secrets ou données d'authentification dans les pages, erreurs, analytics ou exports.

## Qualité attendue

- Préserver les règles métier existantes et les comportements hors périmètre.
- Pour chaque écriture, vérifier l'identité, le profil actif, le rôle et la portée avant de lire ou modifier l'entité.
- Préférer les index Convex et des filtres de portée explicites; ne pas charger la base nationale entière pour afficher un écran local.
- Tester les cas positifs et négatifs correspondant au changement, en particulier le refus d'une écriture hors port, le refus d'un auditeur et l'accès national en lecture.
- Décrire clairement les hypothèses, les écarts entre schéma actuel et règle cible, et les vérifications réellement exécutées.

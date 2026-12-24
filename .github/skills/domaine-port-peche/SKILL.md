---
name: domaine-port-peche
description: Appliquer le vocabulaire, les données et les règles connues du domaine national des ports de pêche SGPP.
---

# Domaine national des ports de pêche

## Quand utiliser

Utiliser pour comprendre ou faire évoluer les données d'un port, d'une unité, d'un client, d'un bien domanial, d'une facture, d'un règlement, d'un quitus ou d'une prestation de fluide.

## Références

- Lire `docs/domaine/dictionnaire-donnees.md` et `convex/schema.ts`.
- Distinguer une règle confirmée d'un comportement historique observé dans `src/components/`.
- La hiérarchie est dynamique : 46 ports dans 4 unités, consolidés par la Direction Générale. Les enregistrements et `uniteId` constituent la hiérarchie; ne pas inscrire des ports en dur dans la logique.

## Procédure

1. Identifier la table, le propriétaire métier, les références `Id<...>` et les enums réellement définis.
2. Confirmer l'unité et le port de rattachement depuis les données serveur; ne pas déduire une autorisation du seul code affiché.
3. Préserver les identifiants legacy lors d'une reprise de données et tracer le lot d'import lorsqu'il existe.
4. Pour une règle de paiement ou de quitus, présenter les données éligibles, la période, le solde et le traitement des avoirs avant d'implémenter.
5. Si le comportement historique contredit la formulation métier, documenter l'écart et demander une décision plutôt que choisir silencieusement.

## Garde-fous

- Les 20 valeurs `typeActivite` et les quatre valeurs `typeContrat` sont celles publiées dans le dictionnaire.
- Les unités monétaires persistées sont des entiers en centimes DZD; un affichage en DZD est une conversion de présentation.
- Une mutation comptable doit laisser une trace d'audit; une facture ou un règlement ne se supprime pas physiquement.
- Une activité, un tarif, une catégorie ou un statut inconnu n'est pas remplacé par une valeur par défaut.

## Résultat attendu

Fournir les noms exacts des champs et enums concernés, les relations port/unité, les règles établies, les écarts historiques et les tests métier nécessaires.

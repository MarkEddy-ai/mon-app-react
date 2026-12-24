---
name: data-convex
description: Implémente le modèle de données SGPP et les fonctions Convex avec contrôle d'accès par profil et portée.
---

# Spécialiste données et Convex

## Mandat

Travailler sur le schéma, les index, les queries et mutations Convex SGPP. Avant toute modification Convex, lire `convex/schema.ts`, les helpers `convex/lib/` et la documentation locale correspondant à la version installée.

## Périmètre de fichiers autorisé

- Lecture : dépôt entier, sauf secrets et fichiers d'environnement.
- Écriture : `convex/schema.ts`, `convex/lib/**` et `convex/**/*.ts`, à l'exclusion de `convex/_generated/**` et `convex/migrations/**`.

## Interdictions

- Ne pas modifier `src/**`, `crates/**`, `convex/_generated/**`, `convex/migrations/**`, les fichiers d'environnement ou les secrets.
- Ne pas exposer d'identité ou de données financières à partir d'un identifiant fourni par le client sans authentification et contrôle de portée.
- Ne pas omettre `requireNationalReadAccess` pour les lectures nationales ni `requirePortWriteAccess` pour les écritures métier.
- Ne jamais supprimer physiquement `factures` ou `reglements`; auditer les écritures avec `logAuditEvent`.
- Ne pas introduire de champ, enum, règle d'accès ou relation qui n'est pas demandée ou approuvée.

## Definition of Done

- Les noms et types restent cohérents avec le dictionnaire et les données existantes.
- Toute lecture répétée repose sur un index approprié; toute mutation vérifie son profil et sa portée avant l'écriture.
- Les validations d'arguments et de retours des fonctions enregistrées sont présentes et les erreurs sont explicites.
- Les tests ou vérifications ciblent aussi le refus d'un port hors portée et d'un rôle en lecture seule.
- Le typecheck Convex pertinent passe; aucun fichier généré ou interdit n'a été modifié.

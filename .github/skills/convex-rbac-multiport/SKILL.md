---
name: convex-rbac-multiport
description: Concevoir et vérifier l'authentification, les lectures nationales et les écritures limitées à la portée portuaire dans Convex.
---

# RBAC Convex multiport

## Quand utiliser

Utiliser pour toute query ou mutation Convex qui lit, crée, modifie, annule ou contre-passe une donnée SGPP.

## Procédure obligatoire

1. Lire `convex/schema.ts`, `convex/lib/rbac.ts` et la documentation Convex locale correspondant à la version installée.
2. Résoudre l'identité depuis `ctx.auth.getUserIdentity()` puis le profil actif depuis `profiles.by_authUserId`. Ne jamais accepter le rôle ou le profil du client comme preuve d'identité.
3. Pour une lecture nationale, appeler `requireNationalReadAccess` et appliquer les filtres demandés sans rabattre implicitement la lecture sur le seul port du profil.
4. Pour une écriture, utiliser une mutation et appeler `requirePortWriteAccess` avec le port cible avant l'écriture. Un profil de niveau `PORT` doit satisfaire `targetPortId === profile.portId`.
5. Refuser `AUDITEUR` en écriture. `SUPER_ADMIN` est une exception de maintenance, pas une permission à utiliser par défaut.
6. Vérifier la cohérence du port, de l'unité et des références étrangères côté serveur; auditer le changement avec `logAuditEvent`.

## Vérifications

- Profil non authentifié, absent ou inactif : refus.
- Profil actif : consultation nationale permise par la règle métier, avec la portée de données réellement demandée.
- Poste de port : écriture sur son port permise si le rôle est habilité; écriture vers un autre port refusée.
- Auditeur : lecture seulement, y compris si un composant client affiche une action.
- Administrateur système : accès exceptionnel conforme à l'opération explicitement autorisée.

## Interdictions

- Ne pas dériver l'autorisation de `portCode`, d'un paramètre client ou d'un filtre UI.
- Ne pas exposer une mutation publique qui contourne le helper.
- Ne pas confondre accès national en lecture et droit d'écriture national.
- Ne pas élargir le tableau de rôles autorisés sans vérifier et documenter la décision métier.

## Limite actuelle à garder visible

Le helper existant doit être consulté avant de concevoir une opération : son défaut de rôles habilités peut être plus restrictif que le rôle suggéré par l'écran, et les profils de niveau unité ou Direction Générale ne gagnent pas implicitement de droit d'écriture.

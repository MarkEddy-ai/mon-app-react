---
name: migration-legacy-idempotente
description: Préparer une reprise idempotente et vérifiable des données SGPP depuis les identifiants et formats historiques vers Convex.
---

# Migration legacy idempotente

## Quand utiliser

Utiliser pour importer des ports, clients, biens, factures, règlements ou historiques legacy vers le modèle Convex.

## Procédure

1. Lire le schéma réel, les index, le script de migration existant et le dictionnaire métier.
2. Définir la clé de rapprochement stable à partir d'un identifiant legacy et d'un périmètre explicite. Ne pas supposer qu'un index Convex est unique.
3. Normaliser et valider avant écriture : codes, dates, références port/unité, enums, centimes entiers et liens entre documents.
4. Préparer un mode de simulation avec totaux par table, doublons, rejets et écarts financiers.
5. Écrire par lots reprenables. À chaque relecture, une ligne déjà importée doit être reconnue sans dupliquer les documents ni répéter un effet comptable.
6. Journaliser le lot et les résultats; garder les erreurs avec l'identifiant source et une cause exploitable, sans données personnelles inutiles.
7. Comparer les comptes et les totaux source/cible, puis obtenir validation avant tout changement destructif ou resserrement de schéma.

## Interdictions

- Ne pas supprimer ni remplacer physiquement des factures ou règlements pour masquer un écart.
- Ne pas ignorer silencieusement une ligne invalide, une collision de clé ou une référence absente.
- Ne pas convertir un montant en DZD flottant ni importer de valeur monétaire non entière en centimes.
- Ne pas lancer un import de production sans autorisation et sauvegarde vérifiée.

## Definition of Done

Une seconde exécution ne crée aucun doublon ni mouvement comptable supplémentaire; les totaux, rejets et rapprochements sont rapportés; la migration est reprenable et testée sur des données non sensibles.

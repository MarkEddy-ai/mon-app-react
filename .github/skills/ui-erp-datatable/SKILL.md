---
name: ui-erp-datatable
description: Concevoir des tableaux React SGPP accessibles, performants et adaptés à la consultation multiport avec des écritures contrôlées côté serveur.
---

# Tableaux UI ERP

## Quand utiliser

Utiliser pour un registre, une liste de factures/règlements, un état débiteur, un historique ou un tableau de consolidation nationale.

## Procédure

1. Définir la ressource, les colonnes, l'unité d'affichage, les filtres métier et les droits de l'opération.
2. Charger les données par les queries Convex autorisées; préférer pagination et filtres côté serveur, surtout pour les lectures multiport.
3. Donner à chaque filtre un état explicite et conserver les résultats limités au périmètre demandé.
4. Traiter les états chargement, erreur, vide, résultats et accès refusé.
5. Pour les actions d'écriture, appeler une mutation serveur qui vérifie profil, rôle et port cible; l'état du bouton n'est pas une barrière d'accès.
6. Pour un export, conserver l'ordre et les libellés de colonnes documentés, encoder en UTF-8 avec BOM, séparer par `;` et échapper les cellules.

## Garde-fous UI

- Nouveau composant ou refonte substantielle : moins de 350 lignes; extraire les éléments cohérents au lieu d'agrandir un composant monolithique.
- Formater les sommes en DZD uniquement à l'affichage à partir des centimes entiers; aucun calcul métier d'argent dans le composant.
- Ne jamais afficher de données personnelles d'administrateur, identifiants de connexion, mots de passe, tokens ou secrets.
- Utiliser des libellés et contrôles accessibles au clavier; annoncer les erreurs et résultats de filtre.

## Definition of Done

Le tableau est accessible, filtrable, limité par le serveur, résilient aux états asynchrones et testé pour les permissions positives et négatives. L'export est conforme au format documenté et aucune donnée sensible n'est affichée.

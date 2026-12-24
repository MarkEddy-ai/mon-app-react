---
name: rust-decimal-finance
description: Implémenter les calculs de facturation et de recouvrement SGPP avec rust_decimal et une interface WASM sans perte de précision.
---

# Calcul financier Rust décimal

## Quand utiliser

Utiliser pour les calculs financiers SGPP, leur portage vers `crates/sgpp-finance-core`, ou la conception de la frontière WASM.

## Procédure

1. Obtenir la règle métier approuvée, les unités, les périodes et le mode d'arrondi. Si l'un de ces éléments manque, demander une décision avant d'encoder le calcul.
2. Représenter les montants persistés et les sorties de l'interface en entiers de centimes DZD.
3. Utiliser `rust_decimal` pour les taux, tarifs et calculs décimaux intermédiaires; convertir en centimes une seule fois selon l'arrondi approuvé.
4. Définir les bornes, erreurs, conversions et sérialisation de la frontière WASM; vérifier que les nombres entiers restent exacts de bout en bout.
5. Tester des cas zéro, montant négatif autorisé ou refusé selon la règle, limites, fractions, arrondis et réexécution déterministe.

## Interdictions

- Ne pas calculer des montants avec `f32`, `f64`, `parseFloat` ou une multiplication monétaire approximative.
- Ne pas dupliquer dans TypeScript ou React la logique financière du crate.
- Ne pas inventer un taux, une échéance, une règle d'imputation, un critère de quitus ou un arrondi.
- Ne pas convertir les centimes en DZD puis les persister comme valeur décimale.

## Definition of Done

Le résultat est déterministe, testé, documenté en unités explicites et conserve les montants en centimes à travers la frontière WASM. Tout changement de règle ou de contrat d'interface est signalé avant son adoption.

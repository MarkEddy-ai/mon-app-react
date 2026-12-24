# Dictionnaire de données — ERP national SGPP

## Source de vérité et conventions

Les noms, types et valeurs ci-dessous décrivent le schéma Convex actuellement présent dans `convex/schema.ts`. En cas de divergence, le validateur du schéma fait foi pour le type effectivement accepté; les règles de ce document précisent les conventions métier à appliquer dans les fonctions serveur.

- Les 46 ports, leurs 4 unités et le niveau Direction Générale forment une hiérarchie dynamique. `ports.uniteId` rattache un port à une unité. La Direction Générale est un niveau de consolidation et d'accès, pas une table.
- `Id<"table">` désigne un identifiant Convex du type indiqué. Une référence typée ne remplace pas les vérifications de portée et de cohérence entre les documents reliés.
- `?` signifie champ optionnel (`v.optional`). `string`, `number` et `boolean` sont les validateurs effectifs observés. Les champs `createdAt`, `updatedAt` et `timestamp` sont des nombres epoch en millisecondes; les dates d'événement listées en `string` doivent être normalisées par les fonctions métier.
- **Convention financière impérative :** les valeurs `*Centimes` sont des nombres entiers de centimes DZD, jamais des montants flottants exprimés en DZD. Le schéma courant emploie `v.number()` pour ces champs, qui ne garantit pas l'intégralité; une mutation doit la vérifier. Les calculs métier sont destinés à `crates/sgpp-finance-core` (`rust_decimal` puis WASM).
- Les index accélèrent les lectures, mais ne garantissent pas l'unicité. Les écritures doivent vérifier l'existence des clés fonctionnelles et signaler les collisions.

## Hiérarchie, rôles et statuts

| Domaine | Valeurs |
|---|---|
| Niveau d'accès | `PORT`, `UNITE`, `DIRECTION_GENERALE` |
| Rôle profil | `SUPER_ADMIN`, `DIRECTION_GENERALE`, `AUDITEUR`, `DIRECTEUR_UNITE`, `CONTROLEUR_UNITE`, `CHEF_PORT`, `AGENT_DOMAINE`, `REGISSEUR_CAISSE` |
| Statut client | `actif`, `radie`, `resilie`, `contentieux` |
| Catégorie de bien | `flotte`, `terrestre` |
| Type de constat | `recensement`, `entree_port`, `contrat_facturation` |
| Source de facture | `domanial`, `services_fluides` |
| Trimestre | `1`, `2`, `3`, `4` |
| Statut de paiement facture | `impaye`, `partiel`, `a_jour`, `trop_percu`, `annule` |
| Mode de règlement | `espece`, `cheque`, `virement` |
| Service fluide | `mise_a_quai`, `eau_potable`, `electricite`, `cale_halage`, `autre` |

### Les 20 activités portuaires

Les clés enregistrées doivent conserver exactement ces identifiants :

| Clé | Libellé métier |
|---|---|
| `sardiniers` | Pêche sardinière |
| `chalutiers` | Pêche au chalut |
| `petit_metiers` | Petits métiers |
| `thoniers` | Pêche au thon |
| `plaisance` | Plaisance |
| `servitude` | Bateau de servitude |
| `case_pecheur` | Case de pêcheur |
| `fabrique_glace` | Fabrique de glace |
| `entrepot_frigo` | Entrepôt frigorifique |
| `hangar_stockage` | Hangar de stockage |
| `surface_ramendage` | Surface de ramendage |
| `restaurant` | Restaurant |
| `cafeteria` | Cafétéria |
| `case_commerciale` | Case commerciale |
| `station_carburant` | Station-service / carburant |
| `cale_halage` | Cale de halage |
| `aire_carenage` | Aire de carénage |
| `mecanique_navale` | Mécanique navale |
| `electricite_navale` | Électricité navale |
| `soudure_marine` | Soudure marine |

### Les 4 types de contrat

`amarrage`, `amodiation`, `convention`, `aot`. Ce sont les valeurs autorisées de `biensDomaniaux.typeContrat`; le champ est optionnel.

## Tables

### `unites`

| Champ | Type | Sens / relation |
|---|---|---|
| `codeUnite` | string | Code métier de l'unité |
| `nomUnite` | string | Nom de l'unité |
| `region` | string? | Région |
| `wilayaSiege` | string? | Wilaya du siège |
| `isActive` | boolean | État actif |
| `createdAt` | number | Création, epoch ms |
| `updatedAt` | number | Dernière mise à jour, epoch ms |

Index : `by_codeUnite`, `by_active`.

### `ports`

| Champ | Type | Sens / relation |
|---|---|---|
| `codePort` | string | Code métier du port |
| `nomPort` | string | Nom du port |
| `uniteId` | Id<"unites"> | Unité de rattachement |
| `wilaya` | string | Wilaya |
| `prefixeMaritime` | string? | Préfixe maritime |
| `isActive` | boolean | État actif |
| `createdAt` | number | Création, epoch ms |
| `updatedAt` | number | Dernière mise à jour, epoch ms |

Index : `by_codePort`, `by_uniteId`, `by_wilaya`.

### `profiles`

| Champ | Type | Sens / relation |
|---|---|---|
| `authUserId` | string | Identifiant de l'identité d'authentification |
| `legacyId` | string? | Identifiant historique |
| `emailPoste` | string | Adresse de connexion du poste |
| `codePoste` | string | Code métier du poste |
| `fullName` | string | Nom du titulaire |
| `matriculeAgent` | string? | Matricule |
| `role` | enum rôle | Rôle parmi les valeurs ci-dessus |
| `niveauAcces` | enum niveau | `PORT`, `UNITE` ou `DIRECTION_GENERALE` |
| `portId` | Id<"ports">? | Affectation portuaire |
| `uniteId` | Id<"unites">? | Affectation unité |
| `isActive` | boolean | Profil habilité ou désactivé |
| `createdAt` | number | Création, epoch ms |
| `updatedAt` | number | Dernière mise à jour, epoch ms |

Index : `by_authUserId`, `by_emailPoste`, `by_portId`, `by_uniteId`. Le schéma ne contient aucun champ mot de passe : le secret reste géré exclusivement par le fournisseur d'authentification.

### `clients`

| Champ | Type | Sens / relation |
|---|---|---|
| `legacyId` | string? | Identifiant historique |
| `importBatchId` | string? | Lot d'import |
| `portId` | Id<"ports"> | Port du dossier |
| `uniteId` | Id<"unites"> | Unité du dossier |
| `portCode` | string | Code port dénormalisé |
| `codeClient` | string | Code client |
| `nomProprietaire` | string | Nom du propriétaire |
| `nomPrenom` | string? | Nom et prénom |
| `nin` | string? | Numéro d'identification national |
| `registreCommerce` | string? | Registre du commerce |
| `telephone` | string? | Téléphone |
| `adresse` | string? | Adresse |
| `statutClient` | enum statut client | Statut parmi les valeurs ci-dessus |
| `typeOccupation` | string? | Type d'occupation |
| `nomBienPrincipal` | string? | Nom du bien principal |
| `isArchived` | boolean | Archivage logique |
| `createdAt` | number | Création, epoch ms |
| `updatedAt` | number | Dernière mise à jour, epoch ms |

Index : `by_codeClient`, `by_portId`, `by_uniteId`, `by_port_statut`, `by_nin`, `by_legacyId`; recherche plein texte `search_clients` sur `nomProprietaire`, filtres `portId`, `uniteId`, `statutClient`.

### `biensDomaniaux`

| Champ | Type | Sens / relation |
|---|---|---|
| `legacyId` | string? | Identifiant historique |
| `clientId` | Id<"clients"> | Client titulaire |
| `codeClient` | string | Code client dénormalisé |
| `portId` | Id<"ports"> | Port de gestion |
| `uniteId` | Id<"unites"> | Unité de gestion |
| `portAttacheId` | Id<"ports"> | Port d'attache |
| `portCode` | string | Code port dénormalisé |
| `categorie` | enum | `flotte` ou `terrestre` |
| `nomBien` | string | Nom du bien |
| `immatriculation` | string | Immatriculation |
| `prefixeMaritime` | string? | Préfixe maritime |
| `typeActivite` | enum activité | Une des 20 activités listées |
| `typeContrat` | enum contrat? | Un des quatre types listés |
| `numeroContrat` | string? | Numéro de contrat |
| `longueurM` | number | Longueur en mètres |
| `largeurM` | number | Largeur en mètres |
| `surfaceM2` | number | Surface en mètres carrés |
| `typeDateConstat` | enum constat | Recensement, entrée au port ou contrat de facturation |
| `dateConstat` | string | Date du constat |
| `pieceJointeR2Key` | string? | Clé de pièce jointe R2 |
| `isActive` | boolean | État actif |
| `createdAt` | number | Création, epoch ms |
| `updatedAt` | number | Dernière mise à jour, epoch ms |

Index : `by_immatriculation`, `by_clientId`, `by_portId`, `by_uniteId`, `by_port_activite`; recherche `search_biens` sur `nomBien`, filtres `portId`, `uniteId`, `categorie`, `typeActivite`.

### `factures`

| Champ | Type | Sens / relation |
|---|---|---|
| `legacyId` | string? | Identifiant historique |
| `numeroFacture` | string | Numéro de facture |
| `portId` | Id<"ports"> | Port émetteur |
| `uniteId` | Id<"unites"> | Unité |
| `portCode` | string | Code port dénormalisé |
| `clientId` | Id<"clients"> | Client facturé |
| `codeClient` | string | Code client dénormalisé |
| `bienId` | Id<"biensDomaniaux">? | Bien concerné |
| `immatriculation` | string? | Immatriculation dénormalisée |
| `source` | enum | `domanial` ou `services_fluides` |
| `trimestre` | enum | 1 à 4 |
| `annee` | number | Année |
| `dateFacturation` | string | Date de facturation |
| `montantFactureCentimes` | number | Montant dû, entier en centimes DZD |
| `montantEncaisseCentimes` | number | Montant encaissé, entier en centimes DZD |
| `soldeRestantCentimes` | number | Solde, entier en centimes DZD |
| `statutPaiement` | enum statut facture | Statut parmi les valeurs ci-dessus |
| `annuleParAvoirId` | Id<"factures">? | Facture d'avoir associée |
| `createdByProfileId` | Id<"profiles">? | Profil créateur |
| `createdAt` | number | Création, epoch ms |
| `updatedAt` | number | Dernière mise à jour, epoch ms |

Index : `by_numeroFacture`, `by_port_annee_trimestre`, `by_unite_annee_trimestre`, `by_annee_statut`, `by_port_statut`, `by_clientId`, `by_legacyId`.

### `reglements`

| Champ | Type | Sens / relation |
|---|---|---|
| `legacyId` | string? | Identifiant historique |
| `portId` | Id<"ports"> | Port d'encaissement |
| `uniteId` | Id<"unites"> | Unité |
| `portCode` | string | Code port dénormalisé |
| `numeroRecu` | string | Numéro de reçu |
| `factureId` | Id<"factures"> | Facture réglée |
| `clientId` | Id<"clients"> | Client payeur |
| `codeClient` | string | Code client dénormalisé |
| `montantVerseCentimes` | number | Versement, entier en centimes DZD |
| `modeReglement` | enum | `espece`, `cheque` ou `virement` |
| `referencePaiement` | string? | Référence de paiement |
| `dateReglement` | string | Date de règlement |
| `agentEncaisseur` | string | Nom ou libellé de l'agent encaisseur |
| `agentProfileId` | Id<"profiles">? | Profil encaisseur |
| `estContrePassation` | boolean | Indique une contre-passation |
| `justificatifR2Key` | string? | Clé du justificatif R2 |
| `createdAt` | number | Création, epoch ms |

Index : `by_port_date`, `by_unite_date`, `by_factureId`, `by_clientId`, `by_numeroRecu`.

### `quitus`

| Champ | Type | Sens / relation |
|---|---|---|
| `numeroQuitus` | string | Numéro du quitus |
| `portId` | Id<"ports"> | Port émetteur |
| `uniteId` | Id<"unites"> | Unité |
| `portCode` | string | Code port dénormalisé |
| `clientId` | Id<"clients"> | Client concerné |
| `codeClient` | string | Code client dénormalisé |
| `totalFactureAuMomentCentimes` | number | Total photographié, centimes DZD |
| `soldeAuMomentCentimes` | number | Solde photographié, centimes DZD |
| `delivreParProfileId` | Id<"profiles"> | Profil délivreur |
| `dateDelivrance` | string | Date de délivrance |
| `pdfR2Key` | string? | Clé PDF R2 |
| `createdAt` | number | Création, epoch ms |

Index : `by_port_date`, `by_clientId`, `by_numeroQuitus`. La table ne référence pas chaque facture couverte; les deux totaux sont un instantané au moment de délivrance.

### `historiqueMutationsNavires`

| Champ | Type | Sens / relation |
|---|---|---|
| `legacyId` | string? | Identifiant historique |
| `portId` | Id<"ports"> | Port de l'événement |
| `uniteId` | Id<"unites"> | Unité |
| `portCode` | string | Code port dénormalisé |
| `typeMutation` | string | Type de mutation; valeur non contrainte par enum |
| `dateEvenement` | string | Date de l'événement |
| `matriculeNavire` | string | Matricule du navire |
| `clientId` | Id<"clients">? | Client associé |
| `codeClient` | string | Code client |
| `motifActe` | string | Motif de l'acte |
| `auteurProfileId` | Id<"profiles">? | Profil auteur |
| `createdAt` | number | Création, epoch ms |

Index : `by_port_date`, `by_unite_date`, `by_matricule`, `by_codeClient`.

### `prestationsFluides`

| Champ | Type | Sens / relation |
|---|---|---|
| `portId` | Id<"ports"> | Port de prestation |
| `uniteId` | Id<"unites"> | Unité |
| `portCode` | string | Code port dénormalisé |
| `clientId` | Id<"clients"> | Client bénéficiaire |
| `bienId` | Id<"biensDomaniaux">? | Bien concerné |
| `typeService` | enum service | Mise à quai, eau, électricité, cale ou autre |
| `indexDebut` | number? | Index initial |
| `indexFin` | number? | Index final |
| `quantite` | number | Quantité mesurée |
| `unite` | string | Unité de mesure |
| `tarifUnitaireCentimes` | number | Tarif unitaire, entier en centimes DZD |
| `montantTotalCentimes` | number | Total, entier en centimes DZD |
| `datePrestation` | string | Date de prestation |
| `factureId` | Id<"factures">? | Facture associée |
| `createdAt` | number | Création, epoch ms |

Index : `by_port_date`, `by_unite_date`, `by_clientId`.

### `auditLogs`

| Champ | Type | Sens / relation |
|---|---|---|
| `portId` | Id<"ports">? | Port concerné |
| `uniteId` | Id<"unites">? | Unité concernée |
| `actorProfileId` | Id<"profiles">? | Profil auteur |
| `actorCodePoste` | string? | Code poste de l'auteur |
| `action` | string | Action exécutée |
| `entityTable` | string | Nom de la table concernée |
| `entityId` | string | Identifiant de l'entité concernée |
| `beforeJson` | string? | État antérieur sérialisé en JSON |
| `afterJson` | string? | Nouvel état sérialisé en JSON |
| `reason` | string? | Motif |
| `timestamp` | number | Horodatage, epoch ms |

Index : `by_port_timestamp`, `by_unite_timestamp`, `by_entity`. Le helper `logAuditEvent` écrit un nouvel événement; les événements ne doivent pas être édités ou supprimés par les flux applicatifs.

## Règles comptables et quitus

- Les écritures sont conservées. Une facture est annulée par le workflow d'avoir/statut prévu; un paiement erroné est compensé par un règlement de contre-passation. Ni `factures` ni `reglements` ne sont supprimés physiquement.
- Chaque création, modification, annulation ou contre-passation doit passer par une mutation autorisée et être journalisée avec `logAuditEvent`, incluant le motif lorsqu'il est requis.
- Le moteur de calcul futur centralise tarif, facture, encaissement, solde et agrégation dans `crates/sgpp-finance-core`; il n'y a pas de formule tarifaire complète définie par le schéma seul.
- **Comportement historique constaté, à ne pas prendre pour une règle cible confirmée :** l'écran de règlement additionne, pour le client sélectionné, `montant_facture` et `montant_encaisse` de toutes ses factures, puis calcule `solde = total facturé - total encaissé`. Le bouton s'affiche si le solde est exactement zéro et si le total facturé est positif; le gestionnaire d'impression refuse seulement un solde strictement positif. Il ne filtre pas explicitement les échéances, périodes ou statuts annulés, alors que le texte imprimé affirme couvrir les factures trimestrielles échues jusqu'à la date du jour.
- La table `quitus` conserve `totalFactureAuMomentCentimes` et `soldeAuMomentCentimes`, mais pas la liste des factures prises en compte. Avant d'implémenter le calcul ERP, faire approuver l'éligibilité des factures (notamment échéance, annulation/avoir et trop-perçu), le seuil exact de solde et le traitement d'un total nul.

## Formats CSV

Les trois formats historiques ci-dessous sont produits par les écrans existants. Le format standard à produire désormais est UTF-8 avec BOM (`EF BB BF`), délimiteur `;`, fin de ligne LF et échappement CSV des cellules (guillemets internes doublés). Les exports historiques observés n'ajoutent pas de BOM; ne pas confondre cette observation avec la règle cible.

### 1. Registre domanial

- Nom historique : `Registre_Domanial_` suivi du code du port, puis `.csv`
- En-têtes et ordre : `Code`; `Nom & Prénom / Gérant`; `Nom Navire / Bien`; `Immatriculation`; `Type Activité`; `Port Attache`; `Situation / Présence`; `Type & Date Constat`; `Longueur (m)`; `Largeur (m)`; `Surface (m2)`; `N° Acte`.
- Une ligne par client filtré, basée sur son premier bien/embarcation. La situation historique vaut `Déplacé (<port de recensement>)` si le port recensé diffère du port d'attache, sinon `Au Port (Conforme)`. Les données absentes sont exportées comme `-` ou zéro selon la colonne.

### 2. Grand livre de recouvrement

- Nom historique : `Grand_Livre_Recouvrement_` suivi du code du port et de l'année sélectionnée, puis `.csv`
- En-têtes et ordre : `N° Facture`; `Code Client`; `Port`; `Trimestre`; `Année`; `Date Facturation`; `Montant Émis (DZD)`; `Encaissé (DZD)`; `Solde Restant (DZD)`; `Statut`.
- Une ligne par facture de la liste de l'écran. Les champs historiques de montant sont exprimés en DZD; une exportation à partir du nouveau modèle doit convertir les centimes à la frontière sans modifier les valeurs persistées.

### 3. État débiteurs / contentieux

- Nom historique : `Etat_Debiteurs_Contentieux_` suivi du code du port et de l'année sélectionnée, puis `.csv`
- En-têtes et ordre : `Code Client`; `Nom Propriétaire`; `Téléphone`; `Activité / Bien`; `Factures Impayées`; `Créance Totale Dûe (DZD)`.
- Une ligne par dossier débiteur calculé par l'écran, avec le nombre de factures en souffrance et la créance cumulée. Protéger l'export comme donnée personnelle et financière; ne pas ajouter de donnée personnelle d'administrateur.

Les intitulés ci-dessus sont les libellés historiques publiés. Toute évolution des colonnes, ordre, unité ou règle de filtrage doit être signalée, versionnée et vérifiée avec les utilisateurs métier.

import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const niveauAccesValidator = v.union(
  v.literal("PORT"),
  v.literal("UNITE"),
  v.literal("DIRECTION_GENERALE")
);

export const roleValidator = v.union(
  v.literal("SUPER_ADMIN"),
  v.literal("DIRECTION_GENERALE"),
  v.literal("AUDITEUR"),
  v.literal("DIRECTEUR_UNITE"),
  v.literal("CONTROLEUR_UNITE"),
  v.literal("CHEF_PORT"),
  v.literal("AGENT_DOMAINE"),
  v.literal("REGISSEUR_CAISSE")
);

export const statutClientValidator = v.union(
  v.literal("actif"),
  v.literal("radie"),
  v.literal("resilie"),
  v.literal("contentieux")
);

export const typeActiviteValidator = v.union(
  v.literal("sardiniers"),
  v.literal("chalutiers"),
  v.literal("petit_metiers"),
  v.literal("thoniers"),
  v.literal("plaisance"),
  v.literal("servitude"),
  v.literal("case_pecheur"),
  v.literal("fabrique_glace"),
  v.literal("entrepot_frigo"),
  v.literal("hangar_stockage"),
  v.literal("surface_ramendage"),
  v.literal("restaurant"),
  v.literal("cafeteria"),
  v.literal("case_commerciale"),
  v.literal("station_carburant"),
  v.literal("cale_halage"),
  v.literal("aire_carenage"),
  v.literal("mecanique_navale"),
  v.literal("electricite_navale"),
  v.literal("soudure_marine")
);

export const typeContratValidator = v.union(
  v.literal("amarrage"),
  v.literal("amodiation"),
  v.literal("convention"),
  v.literal("aot")
);

export const typeDateConstatValidator = v.union(
  v.literal("recensement"),
  v.literal("entree_port"),
  v.literal("contrat_facturation")
);

export const modeReglementValidator = v.union(
  v.literal("espece"),
  v.literal("cheque"),
  v.literal("virement")
);

export const statutPaiementValidator = v.union(
  v.literal("impaye"),
  v.literal("partiel"),
  v.literal("a_jour"),
  v.literal("trop_percu"),
  v.literal("annule")
);

export const statutLitigeCreanceValidator = v.union(
  v.literal("SAINE"),
  v.literal("CONTESTEE"),
  v.literal("RECOURS_SUR_PLACE"),
  v.literal("INDU_A_AUDITER"),
  v.literal("RECOUVREMENT_CONTENTIEUX"),
);

export const typeProcedureJuridiqueValidator = v.union(
  v.literal("mise_en_demeure"),
  v.literal("contentieux"),
  v.literal("suspension"),
  v.literal("resiliation"),
  v.literal("litige_domanial")
);

export const statutDossierJuridiqueValidator = v.union(
  v.literal("ouvert"),
  v.literal("en_cours"),
  v.literal("en_attente_delai"),
  v.literal("resolu"),
  v.literal("cloture")
);

export const typeActeJuridiqueValidator = v.union(
  v.literal("relance_ecrite"),
  v.literal("mise_en_demeure"),
  v.literal("notification_huissier"),
  v.literal("avenant"),
  v.literal("decision_suspension"),
  v.literal("decision_resiliation"),
  v.literal("mainlevee"),
  v.literal("jugement")
);

export const canalActeJuridiqueValidator = v.union(
  v.literal("courrier"),
  v.literal("huissier"),
  v.literal("email"),
  v.literal("main_propre")
);

export const typePieceConformiteValidator = v.union(
  v.literal("assurance"),
  v.literal("registre_commerce"),
  v.literal("permis_navigation"),
  v.literal("role_equipage"),
  v.literal("titre_occupation"),
  v.literal("autre")
);

export const statutValiditePieceValidator = v.union(
  v.literal("valide"),
  v.literal("expire_bientot"),
  v.literal("expiree"),
  v.literal("rejetee")
);

export const rubriqueInvestissement2027Validator = v.union(
  v.literal("elevateur"),
  v.literal("grues"),
  v.literal("quai_flottant"),
  v.literal("niches_electriques"),
  v.literal("plan_amarrage")
);

export default defineSchema({
  unites: defineTable({
    codeUnite: v.string(),
    nomUnite: v.string(),
    region: v.optional(v.string()),
    wilayaSiege: v.optional(v.string()),
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_codeUnite", ["codeUnite"])
    .index("by_active", ["isActive"]),

  ports: defineTable({
    codePort: v.string(),
    nomPort: v.string(),
    uniteId: v.id("unites"),
    wilaya: v.string(),
    prefixeMaritime: v.optional(v.string()),
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_codePort", ["codePort"])
    .index("by_uniteId", ["uniteId"])
    .index("by_wilaya", ["wilaya"]),

  profiles: defineTable({
    authUserId: v.string(),
    legacyId: v.optional(v.string()),
    emailPoste: v.string(),
    codePoste: v.string(),
    fullName: v.string(),
    matriculeAgent: v.optional(v.string()),
    role: roleValidator,
    niveauAcces: niveauAccesValidator,
    portId: v.optional(v.id("ports")),
    uniteId: v.optional(v.id("unites")),
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_authUserId", ["authUserId"])
    .index("by_emailPoste", ["emailPoste"])
    .index("by_portId", ["portId"])
    .index("by_uniteId", ["uniteId"]),

  clients: defineTable({
    legacyId: v.optional(v.string()),
    importBatchId: v.optional(v.string()),
    portId: v.id("ports"),
    uniteId: v.id("unites"),
    portCode: v.string(),
    codeClient: v.string(),
    nomProprietaire: v.string(),
    nomPrenom: v.optional(v.string()),
    nin: v.optional(v.string()),
    registreCommerce: v.optional(v.string()),
    telephone: v.optional(v.string()),
    adresse: v.optional(v.string()),
    statutClient: statutClientValidator,
    typeOccupation: v.optional(v.string()),
    nomBienPrincipal: v.optional(v.string()),
    isArchived: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_codeClient", ["codeClient"])
    .index("by_portId", ["portId"])
    .index("by_uniteId", ["uniteId"])
    .index("by_port_statut", ["portId", "statutClient"])
    .index("by_nin", ["nin"])
    .index("by_legacyId", ["legacyId"])
    .searchIndex("search_clients", {
      searchField: "nomProprietaire",
      filterFields: ["portId", "uniteId", "statutClient"],
    }),

  biensDomaniaux: defineTable({
    legacyId: v.optional(v.string()),
    clientId: v.id("clients"),
    codeClient: v.string(),
    portId: v.id("ports"),
    uniteId: v.id("unites"),
    portAttacheId: v.id("ports"),
    portCode: v.string(),
    categorie: v.union(v.literal("flotte"), v.literal("terrestre")),
    nomBien: v.string(),
    immatriculation: v.string(),
    prefixeMaritime: v.optional(v.string()),
    typeActivite: typeActiviteValidator,
    typeContrat: v.optional(typeContratValidator),
    numeroContrat: v.optional(v.string()),
    longueurM: v.number(),
    largeurM: v.number(),
    surfaceM2: v.number(),
    typeDateConstat: typeDateConstatValidator,
    dateConstat: v.string(),
    pieceJointeR2Key: v.optional(v.string()),
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_immatriculation", ["immatriculation"])
    .index("by_clientId", ["clientId"])
    .index("by_portId", ["portId"])
    .index("by_uniteId", ["uniteId"])
    .index("by_port_activite", ["portId", "typeActivite"])
    .searchIndex("search_biens", {
      searchField: "nomBien",
      filterFields: ["portId", "uniteId", "categorie", "typeActivite"],
    }),

  factures: defineTable({
    legacyId: v.optional(v.string()),
    numeroFacture: v.string(),
    portId: v.id("ports"),
    uniteId: v.id("unites"),
    portCode: v.string(),
    clientId: v.id("clients"),
    codeClient: v.string(),
    bienId: v.optional(v.id("biensDomaniaux")),
    immatriculation: v.optional(v.string()),
    source: v.union(v.literal("domanial"), v.literal("services_fluides")),
    trimestre: v.union(v.literal(1), v.literal(2), v.literal(3), v.literal(4)),
    annee: v.number(),
    dateFacturation: v.string(),
    montantFactureCentimes: v.number(),
    montantEncaisseCentimes: v.number(),
    soldeRestantCentimes: v.number(),
    statutPaiement: statutPaiementValidator,
    statutLitige: v.optional(statutLitigeCreanceValidator),
    motifLitige: v.optional(v.string()),
    annuleParAvoirId: v.optional(v.id("factures")),
    createdByProfileId: v.optional(v.id("profiles")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_numeroFacture", ["numeroFacture"])
    .index("by_port_annee_trimestre", ["portId", "annee", "trimestre"])
    .index("by_unite_annee_trimestre", ["uniteId", "annee", "trimestre"])
    .index("by_annee_statut", ["annee", "statutPaiement"])
    .index("by_port_statut", ["portId", "statutPaiement"])
    .index("by_port_statutLitige", ["portId", "statutLitige"])
    .index("by_unite_statutLitige", ["uniteId", "statutLitige"])
    .index("by_clientId", ["clientId"])
    .index("by_legacyId", ["legacyId"]),

  reglements: defineTable({
    legacyId: v.optional(v.string()),
    portId: v.id("ports"),
    uniteId: v.id("unites"),
    portCode: v.string(),
    numeroRecu: v.string(),
    factureId: v.id("factures"),
    clientId: v.id("clients"),
    codeClient: v.string(),
    montantVerseCentimes: v.number(),
    modeReglement: modeReglementValidator,
    referencePaiement: v.optional(v.string()),
    dateReglement: v.string(),
    agentEncaisseur: v.string(),
    agentProfileId: v.optional(v.id("profiles")),
    estContrePassation: v.boolean(),
    justificatifR2Key: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_port_date", ["portId", "dateReglement"])
    .index("by_unite_date", ["uniteId", "dateReglement"])
    .index("by_factureId", ["factureId"])
    .index("by_clientId", ["clientId"])
    .index("by_numeroRecu", ["numeroRecu"]),

  quitus: defineTable({
    numeroQuitus: v.string(),
    portId: v.id("ports"),
    uniteId: v.id("unites"),
    portCode: v.string(),
    clientId: v.id("clients"),
    codeClient: v.string(),
    totalFactureAuMomentCentimes: v.number(),
    soldeAuMomentCentimes: v.number(),
    delivreParProfileId: v.id("profiles"),
    dateDelivrance: v.string(),
    pdfR2Key: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_port_date", ["portId", "dateDelivrance"])
    .index("by_clientId", ["clientId"])
    .index("by_numeroQuitus", ["numeroQuitus"]),

  historiqueMutationsNavires: defineTable({
    legacyId: v.optional(v.string()),
    portId: v.id("ports"),
    uniteId: v.id("unites"),
    portCode: v.string(),
    typeMutation: v.string(),
    dateEvenement: v.string(),
    matriculeNavire: v.string(),
    clientId: v.optional(v.id("clients")),
    codeClient: v.string(),
    motifActe: v.string(),
    auteurProfileId: v.optional(v.id("profiles")),
    createdAt: v.number(),
  })
    .index("by_port_date", ["portId", "dateEvenement"])
    .index("by_unite_date", ["uniteId", "dateEvenement"])
    .index("by_matricule", ["matriculeNavire"])
    .index("by_codeClient", ["codeClient"]),

  prestationsFluides: defineTable({
    portId: v.id("ports"),
    uniteId: v.id("unites"),
    portCode: v.string(),
    clientId: v.id("clients"),
    bienId: v.optional(v.id("biensDomaniaux")),
    typeService: v.union(
      v.literal("mise_a_quai"),
      v.literal("eau_potable"),
      v.literal("electricite"),
      v.literal("cale_halage"),
      v.literal("autre")
    ),
    indexDebut: v.optional(v.number()),
    indexFin: v.optional(v.number()),
    quantite: v.number(),
    unite: v.string(),
    tarifUnitaireCentimes: v.number(),
    montantTotalCentimes: v.number(),
    datePrestation: v.string(),
    factureId: v.optional(v.id("factures")),
    statut: v.optional(
      v.union(
        v.literal("enregistree"),
        v.literal("validee"),
        v.literal("facturee"),
        v.literal("annulee"),
      ),
    ),
    motifAnnulation: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_port_date", ["portId", "datePrestation"])
    .index("by_unite_date", ["uniteId", "datePrestation"])
    .index("by_clientId", ["clientId"])
    .index("by_factureId", ["factureId"]),

  auditLogs: defineTable({
    portId: v.optional(v.id("ports")),
    uniteId: v.optional(v.id("unites")),
    actorProfileId: v.optional(v.id("profiles")),
    actorCodePoste: v.optional(v.string()),
    action: v.string(),
    entityTable: v.string(),
    entityId: v.string(),
    beforeJson: v.optional(v.string()),
    afterJson: v.optional(v.string()),
    reason: v.optional(v.string()),
    timestamp: v.number(),
  })
    .index("by_port_timestamp", ["portId", "timestamp"])
    .index("by_unite_timestamp", ["uniteId", "timestamp"])
    .index("by_entity", ["entityTable", "entityId"]),

  dossiersJuridiques: defineTable({
    uniteId: v.id("unites"),
    portId: v.id("ports"),
    clientId: v.id("clients"),
    bienId: v.optional(v.id("biensDomaniaux")),
    factureId: v.optional(v.id("factures")),
    referenceDossier: v.string(),
    typeProcedure: typeProcedureJuridiqueValidator,
    statutDossier: statutDossierJuridiqueValidator,
    bloqueFacturation: v.boolean(),
    bloqueExploitation: v.boolean(),
    montantEnJeu: v.optional(v.number()),
    echeanceLegaleAt: v.optional(v.number()),
    motifOuverture: v.string(),
    motifCloture: v.optional(v.string()),
    dernierActeId: v.optional(v.id("actesJuridiques")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_port_statut", ["portId", "statutDossier"])
    .index("by_client", ["clientId"])
    .index("by_bien", ["bienId"])
    .index("by_reference", ["referenceDossier"])
    .index("by_port_updatedAt", ["portId", "updatedAt"])
    .index("by_unite_statut", ["uniteId", "statutDossier"])
    .index("by_unite_updatedAt", ["uniteId", "updatedAt"])
    .index("by_statut_updatedAt", ["statutDossier", "updatedAt"])
    .index("by_typeProcedure_updatedAt", ["typeProcedure", "updatedAt"])
    .index("by_updatedAt", ["updatedAt"]),

  actesJuridiques: defineTable({
    uniteId: v.id("unites"),
    portId: v.id("ports"),
    dossierId: v.id("dossiersJuridiques"),
    clientId: v.id("clients"),
    typeActe: typeActeJuridiqueValidator,
    referenceActe: v.string(),
    dateActe: v.number(),
    dateNotification: v.optional(v.number()),
    delaiJours: v.optional(v.number()),
    canal: canalActeJuridiqueValidator,
    resume: v.string(),
    pieceJointeR2Key: v.optional(v.string()),
    createdByProfileId: v.id("profiles"),
    createdAt: v.number(),
  })
    .index("by_dossier_date", ["dossierId", "dateActe"])
    .index("by_client_date", ["clientId", "dateActe"])
    .index("by_port_type", ["portId", "typeActe"]),

  piecesConformite: defineTable({
    uniteId: v.id("unites"),
    portId: v.id("ports"),
    clientId: v.id("clients"),
    bienId: v.optional(v.id("biensDomaniaux")),
    typePiece: typePieceConformiteValidator,
    numeroPiece: v.optional(v.string()),
    dateEmission: v.optional(v.number()),
    dateExpiration: v.number(),
    statutValidite: statutValiditePieceValidator,
    pieceJointeR2Key: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_client", ["clientId"])
    .index("by_client_validity", ["clientId", "statutValidite"])
    .index("by_bien", ["bienId"])
    .index("by_port_expiration", ["portId", "dateExpiration"]),

  snapshotsConsolidation: defineTable({
    uniteId: v.id("unites"),
    portId: v.id("ports"),
    annee: v.number(),
    periode: v.string(),
    realiseCentimes: v.number(),
    budgetCentimes: v.number(),
    previsionClotureCentimes: v.number(),
    source: v.string(),
    motif: v.string(),
    investissements2027: v.optional(
      v.array(
        v.object({
          rubrique: rubriqueInvestissement2027Validator,
          budgetCentimes: v.number(),
          engageCentimes: v.number(),
          realiseCentimes: v.number(),
        }),
      ),
    ),
    createdByProfileId: v.id("profiles"),
    createdAt: v.number(),
  })
    .index("by_port_period", ["portId", "periode"])
    .index("by_port_year_period", ["portId", "annee", "periode"])
    .index("by_unite_year_period", ["uniteId", "annee", "periode"])
    .index("by_year_period", ["annee", "periode"]),
});

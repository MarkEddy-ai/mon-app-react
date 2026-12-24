import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { logAuditEvent } from "./lib/audit";
import { requireNationalReadAccess, requirePortWriteAccess } from "./lib/rbac";
import { statutLitigeCreanceValidator } from "./schema";

const statutDossierValidator = v.union(
  v.literal("ouvert"),
  v.literal("en_cours"),
  v.literal("en_attente_delai"),
  v.literal("resolu"),
  v.literal("cloture"),
);

const factureValidator = v.object({
  _id: v.id("factures"),
  _creationTime: v.number(),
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
  statutPaiement: v.union(
    v.literal("impaye"),
    v.literal("partiel"),
    v.literal("a_jour"),
    v.literal("trop_percu"),
    v.literal("annule"),
  ),
  statutLitige: v.optional(statutLitigeCreanceValidator),
  motifLitige: v.optional(v.string()),
  annuleParAvoirId: v.optional(v.id("factures")),
  createdByProfileId: v.optional(v.id("profiles")),
  createdAt: v.number(),
  updatedAt: v.number(),
});

const clientValidator = v.union(
  v.object({
    _id: v.id("clients"),
    codeClient: v.string(),
    nomProprietaire: v.string(),
  }),
  v.null(),
);

const dossierValidator = v.union(
  v.object({
    _id: v.id("dossiersJuridiques"),
    referenceDossier: v.string(),
    statutDossier: statutDossierValidator,
  }),
  v.null(),
);

const statutResumeValidator = v.object({
  statutLitige: statutLitigeCreanceValidator,
  nombreCreances: v.number(),
  soldeCentimes: v.number(),
  soldeExigibleCentimes: v.number(),
  soldeLitigieuxOuAAuditerCentimes: v.number(),
});

type Facture = Doc<"factures">;
type StatutLitige = "SAINE" | "CONTESTEE" | "RECOURS_SUR_PLACE" | "INDU_A_AUDITER" | "RECOUVREMENT_CONTENTIEUX";

const STATUTS_LITIGE: StatutLitige[] = [
  "SAINE",
  "CONTESTEE",
  "RECOURS_SUR_PLACE",
  "INDU_A_AUDITER",
  "RECOUVREMENT_CONTENTIEUX",
];
const MAX_INVOICES_READ = 10000;

function throwInvalid(message: string): never {
  throw new ConvexError(message);
}

function validateCentimes(value: number, label: string, allowZero = true): number {
  if (
    !Number.isSafeInteger(value) ||
    (allowZero ? value < 0 : value <= 0)
  ) {
    throwInvalid(`${label} doit être un entier sûr en centimes${allowZero ? " positif ou nul" : " strictement positif"}.`);
  }
  return value;
}

function validateDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throwInvalid("La date doit respecter le format YYYY-MM-DD.");
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throwInvalid("La date indiquée n'est pas valide.");
  }
  return value;
}

function isSoldeExigible(facture: Facture): boolean {
  return (
    facture.soldeRestantCentimes > 0 &&
    facture.statutPaiement !== "annule" &&
    !facture.annuleParAvoirId
  );
}

function statutLitigeOf(facture: Facture): StatutLitige {
  return facture.statutLitige ?? "SAINE";
}

function validateFactureCentimes(facture: Facture): void {
  validateCentimes(facture.montantFactureCentimes, "Le montant facturé");
  validateCentimes(facture.montantEncaisseCentimes, "Le montant encaissé");
  if (!Number.isSafeInteger(facture.soldeRestantCentimes)) {
    throwInvalid("Le solde restant doit être un entier sûr en centimes.");
  }
}

async function readFactures(
  ctx: QueryCtx,
  args: {
    portId?: Id<"ports">;
    uniteId?: Id<"unites">;
    clientId?: Id<"clients">;
    statutLitige?: StatutLitige;
  },
): Promise<Facture[]> {
  const useStatusIndex = args.statutLitige && args.statutLitige !== "SAINE";
  let rows: Facture[];

  if (args.clientId) {
    rows = await ctx.db
      .query("factures")
      .withIndex("by_clientId", (q) => q.eq("clientId", args.clientId!))
      .order("desc")
      .take(MAX_INVOICES_READ + 1);
  } else if (args.portId && useStatusIndex) {
    rows = await ctx.db
      .query("factures")
      .withIndex("by_port_statutLitige", (q) =>
        q.eq("portId", args.portId!).eq("statutLitige", args.statutLitige!),
      )
      .order("desc")
      .take(MAX_INVOICES_READ + 1);
  } else if (args.uniteId && useStatusIndex) {
    rows = await ctx.db
      .query("factures")
      .withIndex("by_unite_statutLitige", (q) =>
        q.eq("uniteId", args.uniteId!).eq("statutLitige", args.statutLitige!),
      )
      .order("desc")
      .take(MAX_INVOICES_READ + 1);
  } else if (args.portId) {
    rows = await ctx.db
      .query("factures")
      .withIndex("by_port_annee_trimestre", (q) => q.eq("portId", args.portId!))
      .order("desc")
      .take(MAX_INVOICES_READ + 1);
  } else if (args.uniteId) {
    rows = await ctx.db
      .query("factures")
      .withIndex("by_unite_annee_trimestre", (q) => q.eq("uniteId", args.uniteId!))
      .order("desc")
      .take(MAX_INVOICES_READ + 1);
  } else {
    rows = await ctx.db
      .query("factures")
      .withIndex("by_numeroFacture")
      .order("desc")
      .take(MAX_INVOICES_READ + 1);
  }

  if (rows.length > MAX_INVOICES_READ) {
    throwInvalid(
      "Le périmètre dépasse la limite de lecture. Réduisez le périmètre avec un port, une unité ou un client.",
    );
  }

  return rows.filter(
    (facture) =>
      (!args.portId || facture.portId === args.portId) &&
      (!args.uniteId || facture.uniteId === args.uniteId) &&
      (!args.clientId || facture.clientId === args.clientId) &&
      (!args.statutLitige || statutLitigeOf(facture) === args.statutLitige),
  );
}

async function enrichCreance(ctx: QueryCtx, facture: Facture) {
  const [client, dossier] = await Promise.all([
    ctx.db.get("clients", facture.clientId),
    ctx.db
      .query("dossiersJuridiques")
      .withIndex("by_client", (q) => q.eq("clientId", facture.clientId))
      .order("desc")
      .take(200)
      .then((dossiers) => dossiers.find((item) => item.factureId === facture._id) ?? null),
  ]);
  return {
    facture,
    client: client
      ? {
          _id: client._id,
          codeClient: client.codeClient,
          nomProprietaire: client.nomProprietaire,
        }
      : null,
    dossierJuridique: dossier
      ? {
          _id: dossier._id,
          referenceDossier: dossier.referenceDossier,
          statutDossier: dossier.statutDossier,
        }
      : null,
    statutLitige: statutLitigeOf(facture),
    soldeCentimes: facture.soldeRestantCentimes,
  };
}

export const listCreances = query({
  args: {
    portId: v.optional(v.id("ports")),
    uniteId: v.optional(v.id("unites")),
    clientId: v.optional(v.id("clients")),
    statutLitige: v.optional(statutLitigeCreanceValidator),
    soldeMinCentimes: v.optional(v.number()),
    soldeMaxCentimes: v.optional(v.number()),
    limit: v.optional(v.number()),
  },
  returns: v.array(
    v.object({
      facture: factureValidator,
      client: clientValidator,
      dossierJuridique: dossierValidator,
      statutLitige: statutLitigeCreanceValidator,
      soldeCentimes: v.number(),
    }),
  ),
  handler: async (ctx, args) => {
    await requireNationalReadAccess(ctx);
    if (args.soldeMinCentimes !== undefined) {
      validateCentimes(args.soldeMinCentimes, "Le solde minimum");
    }
    if (args.soldeMaxCentimes !== undefined) {
      validateCentimes(args.soldeMaxCentimes, "Le solde maximum");
    }
    if (
      args.soldeMinCentimes !== undefined &&
      args.soldeMaxCentimes !== undefined &&
      args.soldeMinCentimes > args.soldeMaxCentimes
    ) {
      throwInvalid("Le solde minimum ne peut pas dépasser le solde maximum.");
    }
    const requestedLimit = args.limit ?? 100;
    if (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1) {
      throwInvalid("La limite doit être un entier positif.");
    }
    const limit = Math.min(requestedLimit, 500);

    const factures = (await readFactures(ctx, args))
      .filter((facture) => {
        validateFactureCentimes(facture);
        return (
          isSoldeExigible(facture) &&
          facture.soldeRestantCentimes > 0 &&
          (args.soldeMinCentimes === undefined ||
            facture.soldeRestantCentimes >= args.soldeMinCentimes) &&
          (args.soldeMaxCentimes === undefined ||
            facture.soldeRestantCentimes <= args.soldeMaxCentimes)
        );
      })
      .sort(
        (a, b) =>
          b.dateFacturation.localeCompare(a.dateFacturation) ||
          b.createdAt - a.createdAt,
      )
      .slice(0, limit);

    return await Promise.all(factures.map((facture) => enrichCreance(ctx, facture)));
  },
});

export const getResumeCreancesUnite = query({
  args: {
    uniteId: v.id("unites"),
    portId: v.optional(v.id("ports")),
  },
  returns: v.object({
    uniteId: v.id("unites"),
    totalExigibleCentimes: v.number(),
    totalLitigieuxOuAAuditerCentimes: v.number(),
    totalCreancesCentimes: v.number(),
    nombreCreances: v.number(),
    parPort: v.array(
      v.object({
        portId: v.id("ports"),
        portCode: v.string(),
        nomPort: v.string(),
        nombreCreances: v.number(),
        totalExigibleCentimes: v.number(),
        totalLitigieuxOuAAuditerCentimes: v.number(),
        totalCentimes: v.number(),
        parStatut: v.array(statutResumeValidator),
      }),
    ),
  }),
  handler: async (ctx, args) => {
    await requireNationalReadAccess(ctx);
    const unite = await ctx.db.get("unites", args.uniteId);
    if (!unite) throwInvalid("Unité introuvable.");
    if (args.portId) {
      const port = await ctx.db.get("ports", args.portId);
      if (!port || port.uniteId !== unite._id) {
        throwInvalid("Le port ne dépend pas de l'unité sélectionnée.");
      }
    }

    const rows = args.portId
      ? await ctx.db
          .query("factures")
          .withIndex("by_port_annee_trimestre", (q) => q.eq("portId", args.portId!))
          .order("desc")
          .take(MAX_INVOICES_READ + 1)
      : await ctx.db
          .query("factures")
          .withIndex("by_unite_annee_trimestre", (q) => q.eq("uniteId", unite._id))
          .order("desc")
          .take(MAX_INVOICES_READ + 1);
    if (rows.length > MAX_INVOICES_READ) {
      throwInvalid("Le périmètre dépasse la limite de consolidation; filtrez par port.");
    }

    const factures = rows.filter(
      (facture) =>
        facture.uniteId === unite._id &&
        (!args.portId || facture.portId === args.portId) &&
        isSoldeExigible(facture),
    );
    const portIds = [...new Set(factures.map((facture) => facture.portId))];
    const ports = await Promise.all(portIds.map((portId) => ctx.db.get("ports", portId)));
    const portsById = new Map(
      ports.filter((port) => port !== null).map((port) => [port._id, port]),
    );
    const groups = new Map<
      Id<"ports">,
      {
        parStatut: Map<StatutLitige, { nombreCreances: number; soldeCentimes: number }>;
      }
    >();
    let totalExigibleCentimes = 0;
    let totalLitigieuxOuAAuditerCentimes = 0;
    let nombreCreances = 0;

    for (const facture of factures) {
      validateFactureCentimes(facture);
      if (facture.soldeRestantCentimes <= 0) continue;
      const statutLitige = statutLitigeOf(facture);
      const soldeCentimes = facture.soldeRestantCentimes;
      let group = groups.get(facture.portId);
      if (!group) {
        group = { parStatut: new Map() };
        groups.set(facture.portId, group);
      }
      const statusGroup = group.parStatut.get(statutLitige) || {
        nombreCreances: 0,
        soldeCentimes: 0,
      };
      statusGroup.nombreCreances += 1;
      statusGroup.soldeCentimes += soldeCentimes;
      validateCentimes(statusGroup.soldeCentimes, "Le total d'un statut");
      group.parStatut.set(statutLitige, statusGroup);
      nombreCreances += 1;

      if (statutLitige === "SAINE") {
        totalExigibleCentimes += soldeCentimes;
        validateCentimes(totalExigibleCentimes, "Le total exigible");
      } else {
        totalLitigieuxOuAAuditerCentimes += soldeCentimes;
        validateCentimes(
          totalLitigieuxOuAAuditerCentimes,
          "Le total litigieux ou à auditer",
        );
      }
    }

    const parPort = [...groups.entries()]
      .map(([portId, group]) => {
        const port = portsById.get(portId);
        if (!port) throwInvalid("Un port associé à une créance est introuvable.");
        const parStatut = STATUTS_LITIGE.map((statutLitige) => {
          const data = group.parStatut.get(statutLitige) || {
            nombreCreances: 0,
            soldeCentimes: 0,
          };
          return {
            statutLitige,
            nombreCreances: data.nombreCreances,
            soldeCentimes: data.soldeCentimes,
            soldeExigibleCentimes:
              statutLitige === "SAINE" ? data.soldeCentimes : 0,
            soldeLitigieuxOuAAuditerCentimes:
              statutLitige === "SAINE" ? 0 : data.soldeCentimes,
          };
        });
        const exigible = parStatut.find((item) => item.statutLitige === "SAINE")!;
        const litigieux = parStatut
          .filter((item) => item.statutLitige !== "SAINE")
          .reduce((total, item) => total + item.soldeCentimes, 0);
        const totalCentimes = exigible.soldeCentimes + litigieux;
        validateCentimes(totalCentimes, "Le total par port");
        return {
          portId,
          portCode: port.codePort,
          nomPort: port.nomPort,
          nombreCreances: parStatut.reduce((total, item) => total + item.nombreCreances, 0),
          totalExigibleCentimes: exigible.soldeCentimes,
          totalLitigieuxOuAAuditerCentimes: litigieux,
          totalCentimes,
          parStatut,
        };
      })
      .sort((a, b) => a.portCode.localeCompare(b.portCode));

    return {
      uniteId: unite._id,
      totalExigibleCentimes,
      totalLitigieuxOuAAuditerCentimes,
      totalCreancesCentimes:
        totalExigibleCentimes + totalLitigieuxOuAAuditerCentimes,
      nombreCreances,
      parPort,
    };
  },
});

export const qualifierCreanceLitige = mutation({
  args: {
    portId: v.id("ports"),
    factureId: v.id("factures"),
    statutLitige: statutLitigeCreanceValidator,
    motif: v.string(),
  },
  returns: v.id("factures"),
  handler: async (ctx, args) => {
    const actor = await requirePortWriteAccess(ctx, args.portId);
    const facture = await ctx.db.get("factures", args.factureId);
    if (!facture || facture.portId !== args.portId) {
      throwInvalid("Créance introuvable pour ce port.");
    }
    if (!isSoldeExigible(facture)) {
      throwInvalid("Seule une facture avec un solde exigible peut être qualifiée.");
    }
    const motif = args.motif.trim();
    if (!motif) throwInvalid("Le motif de qualification est obligatoire.");
    const statutPrecedent = statutLitigeOf(facture);
    const now = Date.now();
    await ctx.db.patch("factures", facture._id, {
      statutLitige: args.statutLitige,
      motifLitige: motif,
      updatedAt: now,
    });
    await logAuditEvent(ctx, {
      actor,
      portId: facture.portId,
      uniteId: facture.uniteId,
      action: "QUALIFIER_CREANCE_LITIGE",
      entityTable: "factures",
      entityId: String(facture._id),
      before: {
        statutLitige: statutPrecedent,
        motifLitige: facture.motifLitige,
      },
      after: {
        statutLitige: args.statutLitige,
        motifLitige: motif,
        factureId: facture._id,
      },
      reason: motif,
    });
    return facture._id;
  },
});

export const enregistrerRelanceOuEcheancier = mutation({
  args: {
    portId: v.id("ports"),
    factureId: v.id("factures"),
    typeAction: v.union(
      v.literal("relance"),
      v.literal("mise_en_demeure"),
      v.literal("proposition_echeancier"),
    ),
    dateAction: v.string(),
    motif: v.string(),
    montantProposeCentimes: v.optional(v.number()),
    nombreEcheances: v.optional(v.number()),
    reference: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const actor = await requirePortWriteAccess(ctx, args.portId);
    const facture = await ctx.db.get("factures", args.factureId);
    if (!facture || facture.portId !== args.portId) {
      throwInvalid("Créance introuvable pour ce port.");
    }
    if (!isSoldeExigible(facture)) {
      throwInvalid("Une action de recouvrement requiert un solde exigible.");
    }
    const dateAction = validateDate(args.dateAction);
    const motif = args.motif.trim();
    if (!motif) throwInvalid("Le motif ou résumé de l'action est obligatoire.");
    if (args.montantProposeCentimes !== undefined) {
      validateCentimes(
        args.montantProposeCentimes,
        "Le montant proposé",
        false,
      );
    }
    if (
      args.nombreEcheances !== undefined &&
      (!Number.isSafeInteger(args.nombreEcheances) || args.nombreEcheances < 1)
    ) {
      throwInvalid("Le nombre d'échéances doit être un entier positif.");
    }
    if (
      args.typeAction === "proposition_echeancier" &&
      (args.montantProposeCentimes === undefined ||
        args.nombreEcheances === undefined)
    ) {
      throwInvalid("Une proposition d'échéancier exige un montant en centimes et un nombre d'échéances.");
    }

    await logAuditEvent(ctx, {
      actor,
      portId: facture.portId,
      uniteId: facture.uniteId,
      action: "ENREGISTRER_ACTION_RECOUVREMENT",
      entityTable: "factures",
      entityId: String(facture._id),
      after: {
        typeAction: args.typeAction,
        dateAction,
        motif,
        montantProposeCentimes: args.montantProposeCentimes,
        nombreEcheances: args.nombreEcheances,
        reference: args.reference?.trim() || undefined,
        factureId: facture._id,
      },
      reason: motif,
    });
    return null;
  },
});

export const lierDossierJuridique = mutation({
  args: {
    portId: v.id("ports"),
    factureId: v.id("factures"),
    dossierId: v.id("dossiersJuridiques"),
    motif: v.optional(v.string()),
  },
  returns: v.id("dossiersJuridiques"),
  handler: async (ctx, args) => {
    const actor = await requirePortWriteAccess(ctx, args.portId);
    const facture = await ctx.db.get("factures", args.factureId);
    if (!facture || facture.portId !== args.portId) {
      throwInvalid("Créance introuvable pour ce port.");
    }
    const dossier = await ctx.db.get("dossiersJuridiques", args.dossierId);
    if (!dossier) throwInvalid("Dossier juridique introuvable.");
    if (
      dossier.portId !== facture.portId ||
      dossier.uniteId !== facture.uniteId ||
      dossier.clientId !== facture.clientId
    ) {
      throwInvalid("Le dossier juridique ne correspond pas au port, à l'unité et au client de la créance.");
    }
    if (dossier.factureId && dossier.factureId !== facture._id) {
      throwInvalid("Ce dossier juridique est déjà lié à une autre facture.");
    }
    const motif = args.motif?.trim();
    if (args.motif !== undefined && !motif) {
      throwInvalid("Le motif de rattachement ne peut pas être vide.");
    }
    const now = Date.now();
    await ctx.db.patch("dossiersJuridiques", dossier._id, {
      factureId: facture._id,
      updatedAt: now,
    });
    await logAuditEvent(ctx, {
      actor,
      portId: facture.portId,
      uniteId: facture.uniteId,
      action: "LIER_CREANCE_DOSSIER_JURIDIQUE",
      entityTable: "dossiersJuridiques",
      entityId: String(dossier._id),
      before: { factureId: dossier.factureId },
      after: {
        factureId: facture._id,
        numeroFacture: facture.numeroFacture,
      },
      reason: motif,
    });
    return dossier._id;
  },
});

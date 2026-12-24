import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { logAuditEvent } from "./lib/audit";
import { requireNationalReadAccess, requirePortWriteAccess } from "./lib/rbac";
import {
  statutLitigeCreanceValidator,
  statutPaiementValidator,
} from "./schema";

const sourceFactureValidator = v.union(
  v.literal("domanial"),
  v.literal("services_fluides"),
);
const trimestreValidator = v.union(
  v.literal(1),
  v.literal(2),
  v.literal(3),
  v.literal(4),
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
  source: sourceFactureValidator,
  trimestre: trimestreValidator,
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
});

const clientFactureValidator = v.union(
  v.object({
    _id: v.id("clients"),
    codeClient: v.string(),
    nomRaisonSociale: v.string(),
  }),
  v.null(),
);

const bienFactureValidator = v.union(
  v.object({
    _id: v.id("biensDomaniaux"),
    nomBien: v.string(),
    immatriculation: v.string(),
  }),
  v.null(),
);

const prestationFactureValidator = v.object({
  _id: v.id("prestationsFluides"),
  _creationTime: v.number(),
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
    v.literal("autre"),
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
});

type Facture = Doc<"factures">;
type Prestation = Doc<"prestationsFluides">;

function throwInvalid(message: string): never {
  throw new ConvexError(message);
}

function validateDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throwInvalid("La date de facturation doit respecter le format YYYY-MM-DD.");
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throwInvalid("La date de facturation indiquée n'est pas valide.");
  }
  return value;
}

function validateAmount(amount: number): number {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throwInvalid("Le montant de facture doit être un entier sûr positif en centimes.");
  }
  return amount;
}

async function enrichFacture(ctx: QueryCtx, facture: Facture) {
  const [client, bien] = await Promise.all([
    ctx.db.get("clients", facture.clientId),
    facture.bienId
      ? ctx.db.get("biensDomaniaux", facture.bienId)
      : Promise.resolve(null),
  ]);
  return {
    ...facture,
    client: client
      ? {
          _id: client._id,
          codeClient: client.codeClient,
          nomRaisonSociale: client.nomProprietaire,
        }
      : null,
    bien: bien
      ? {
          _id: bien._id,
          nomBien: bien.nomBien,
          immatriculation: bien.immatriculation,
        }
      : null,
  };
}

async function numeroFactureDisponible(
  ctx: MutationCtx,
  portId: Id<"ports">,
  portCode: string,
  annee: number,
  trimestre: 1 | 2 | 3 | 4,
  prefix?: string,
): Promise<string> {
  const existantes = await ctx.db
    .query("factures")
    .withIndex("by_port_annee_trimestre", (q) =>
      q.eq("portId", portId).eq("annee", annee).eq("trimestre", trimestre),
    )
    .order("desc")
    .take(10000);
  let sequence = existantes.length + 1;
  for (let attempt = 0; attempt < 10000; attempt += 1) {
    const numero = prefix
      ? `${prefix}-${String(sequence).padStart(4, "0")}`
      : `${portCode}-${annee}-T${trimestre}-${String(sequence).padStart(4, "0")}`;
    const existing = await ctx.db
      .query("factures")
      .withIndex("by_numeroFacture", (q) => q.eq("numeroFacture", numero))
      .first();
    if (!existing) return numero;
    sequence += 1;
  }
  throwInvalid("Impossible de générer un numéro de facture unique.");
}

export const listFactures = query({
  args: {
    portId: v.optional(v.id("ports")),
    uniteId: v.optional(v.id("unites")),
    clientId: v.optional(v.id("clients")),
    annee: v.optional(v.number()),
    trimestre: v.optional(trimestreValidator),
    statutPaiement: v.optional(statutPaiementValidator),
    source: v.optional(sourceFactureValidator),
    limit: v.optional(v.number()),
  },
  returns: v.array(
    v.object({
      ...factureValidator.fields,
      client: clientFactureValidator,
      bien: bienFactureValidator,
    }),
  ),
  handler: async (ctx, args) => {
    await requireNationalReadAccess(ctx);

    const requestedLimit = args.limit ?? 100;
    if (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1) {
      throwInvalid("La limite doit être un entier positif.");
    }
    const limit = Math.min(requestedLimit, 500);

    let rows: Facture[];
    if (args.clientId) {
      rows = await ctx.db
        .query("factures")
        .withIndex("by_clientId", (q) => q.eq("clientId", args.clientId!))
        .order("desc")
        .take(10000);
    } else if (args.portId && args.annee !== undefined && args.trimestre !== undefined) {
      rows = await ctx.db
        .query("factures")
        .withIndex("by_port_annee_trimestre", (q) =>
          q
            .eq("portId", args.portId!)
            .eq("annee", args.annee!)
            .eq("trimestre", args.trimestre!),
        )
        .order("desc")
        .take(10000);
    } else if (args.uniteId && args.annee !== undefined && args.trimestre !== undefined) {
      rows = await ctx.db
        .query("factures")
        .withIndex("by_unite_annee_trimestre", (q) =>
          q
            .eq("uniteId", args.uniteId!)
            .eq("annee", args.annee!)
            .eq("trimestre", args.trimestre!),
        )
        .order("desc")
        .take(10000);
    } else if (args.portId && args.statutPaiement) {
      rows = await ctx.db
        .query("factures")
        .withIndex("by_port_statut", (q) =>
          q.eq("portId", args.portId!).eq("statutPaiement", args.statutPaiement!),
        )
        .order("desc")
        .take(10000);
    } else if (args.annee !== undefined && args.statutPaiement) {
      rows = await ctx.db
        .query("factures")
        .withIndex("by_annee_statut", (q) =>
          q.eq("annee", args.annee!).eq("statutPaiement", args.statutPaiement!),
        )
        .order("desc")
        .take(10000);
    } else if (args.portId) {
      rows = await ctx.db
        .query("factures")
        .withIndex("by_port_annee_trimestre", (q) => q.eq("portId", args.portId!))
        .order("desc")
        .take(10000);
    } else if (args.uniteId) {
      rows = await ctx.db
        .query("factures")
        .withIndex("by_unite_annee_trimestre", (q) => q.eq("uniteId", args.uniteId!))
        .order("desc")
        .take(10000);
    } else if (args.annee !== undefined) {
      rows = await ctx.db
        .query("factures")
        .withIndex("by_annee_statut", (q) => q.eq("annee", args.annee!))
        .order("desc")
        .take(10000);
    } else {
      rows = await ctx.db.query("factures").order("desc").take(10000);
    }

    const filtered = rows
      .filter(
        (facture) =>
          (!args.portId || facture.portId === args.portId) &&
          (!args.uniteId || facture.uniteId === args.uniteId) &&
          (!args.clientId || facture.clientId === args.clientId) &&
          (args.annee === undefined || facture.annee === args.annee) &&
          (args.trimestre === undefined || facture.trimestre === args.trimestre) &&
          (!args.statutPaiement || facture.statutPaiement === args.statutPaiement) &&
          (!args.source || facture.source === args.source),
      )
      .sort(
        (a, b) =>
          b.dateFacturation.localeCompare(a.dateFacturation) ||
          b.createdAt - a.createdAt,
      )
      .slice(0, limit);

    return await Promise.all(filtered.map((facture) => enrichFacture(ctx, facture)));
  },
});

export const getFactureDetail = query({
  args: { factureId: v.id("factures") },
  returns: v.union(
    v.null(),
    v.object({
      facture: factureValidator,
      client: clientFactureValidator,
      bien: bienFactureValidator,
      prestations: v.array(prestationFactureValidator),
    }),
  ),
  handler: async (ctx, args) => {
    await requireNationalReadAccess(ctx);
    const facture = await ctx.db.get("factures", args.factureId);
    if (!facture) return null;

    const enriched = await enrichFacture(ctx, facture);
    const prestations =
      facture.source === "services_fluides"
        ? await ctx.db
            .query("prestationsFluides")
            .withIndex("by_factureId", (q) => q.eq("factureId", facture._id))
            .order("desc")
            .take(10000)
        : [];

    return {
      facture,
      client: enriched.client,
      bien: enriched.bien,
      prestations,
    };
  },
});

export const creerFacture = mutation({
  args: {
    portId: v.id("ports"),
    clientId: v.id("clients"),
    bienId: v.optional(v.id("biensDomaniaux")),
    immatriculation: v.optional(v.string()),
    source: sourceFactureValidator,
    trimestre: trimestreValidator,
    annee: v.number(),
    dateFacturation: v.string(),
    montantFactureCentimes: v.number(),
    prestationIds: v.optional(v.array(v.id("prestationsFluides"))),
  },
  returns: v.id("factures"),
  handler: async (ctx, args) => {
    const actor = await requirePortWriteAccess(ctx, args.portId);
    const port = await ctx.db.get("ports", args.portId);
    if (!port) throwInvalid("Port introuvable.");
    const client = await ctx.db.get("clients", args.clientId);
    if (!client || client.portId !== port._id) {
      throwInvalid("Le client est introuvable ou n'est pas rattaché à ce port.");
    }

    let bien: Doc<"biensDomaniaux"> | null = null;
    if (args.bienId) {
      bien = await ctx.db.get("biensDomaniaux", args.bienId);
      if (!bien || bien.clientId !== client._id || bien.portId !== port._id) {
        throwInvalid("Le bien est introuvable ou ne correspond pas au client et au port.");
      }
    }

    const montantFactureCentimes = validateAmount(args.montantFactureCentimes);
    if (!Number.isSafeInteger(args.annee) || args.annee < 1) {
      throwInvalid("L'année de facturation doit être un entier positif.");
    }
    const dateFacturation = validateDate(args.dateFacturation);
    const prestationIds = args.prestationIds ?? [];
    if (prestationIds.length > 0 && args.source !== "services_fluides") {
      throwInvalid("Les prestations fluides ne peuvent être liées qu'à une facture de services.");
    }
    if (new Set(prestationIds).size !== prestationIds.length) {
      throwInvalid("La liste des prestations contient des doublons.");
    }

    const prestations: Prestation[] = [];
    for (const prestationId of prestationIds) {
      const prestation = await ctx.db.get("prestationsFluides", prestationId);
      if (
        !prestation ||
        prestation.clientId !== client._id ||
        prestation.portId !== port._id
      ) {
        throwInvalid("Chaque prestation doit appartenir au même client et au même port.");
      }
      if (
        prestation.factureId ||
        prestation.statut === "facturee" ||
        prestation.statut === "annulee"
      ) {
        throwInvalid("Une prestation déjà facturée ou annulée ne peut pas être facturée.");
      }
      prestations.push(prestation);
    }

    const numeroFacture = await numeroFactureDisponible(
      ctx,
      port._id,
      port.codePort,
      args.annee,
      args.trimestre,
    );
    const now = Date.now();
    const factureId = await ctx.db.insert("factures", {
      numeroFacture,
      portId: port._id,
      uniteId: port.uniteId,
      portCode: port.codePort,
      clientId: client._id,
      codeClient: client.codeClient,
      bienId: bien?._id,
      immatriculation: bien?.immatriculation || args.immatriculation,
      source: args.source,
      trimestre: args.trimestre,
      annee: args.annee,
      dateFacturation,
      montantFactureCentimes,
      montantEncaisseCentimes: 0,
      soldeRestantCentimes: montantFactureCentimes,
      statutPaiement: montantFactureCentimes === 0 ? "a_jour" : "impaye",
      createdByProfileId: actor._id,
      createdAt: now,
      updatedAt: now,
    });

    for (const prestation of prestations) {
      await ctx.db.patch("prestationsFluides", prestation._id, {
        factureId,
        statut: "facturee",
      });
    }

    await logAuditEvent(ctx, {
      actor,
      portId: port._id,
      uniteId: port.uniteId,
      action: "CREATE_FACTURE",
      entityTable: "factures",
      entityId: String(factureId),
      after: {
        numeroFacture,
        clientId: client._id,
        bienId: bien?._id,
        montantFactureCentimes,
        prestationIds,
      },
    });
    return factureId;
  },
});

export const mettreAJourFactureBrouillon = mutation({
  args: {
    portId: v.id("ports"),
    factureId: v.id("factures"),
    montantFactureCentimes: v.optional(v.number()),
    dateFacturation: v.optional(v.string()),
    bienId: v.optional(v.union(v.id("biensDomaniaux"), v.null())),
    reason: v.optional(v.string()),
  },
  returns: v.id("factures"),
  handler: async (ctx, args) => {
    const actor = await requirePortWriteAccess(ctx, args.portId);
    const facture = await ctx.db.get("factures", args.factureId);
    if (!facture || facture.portId !== args.portId) {
      throwInvalid("Facture introuvable pour ce port.");
    }
    if (
      facture.montantEncaisseCentimes !== 0 ||
      facture.statutPaiement === "annule" ||
      facture.annuleParAvoirId
    ) {
      throwInvalid("Seule une facture brouillon sans encaissement peut être modifiée.");
    }
    if (
      args.montantFactureCentimes === undefined &&
      args.dateFacturation === undefined &&
      args.bienId === undefined
    ) {
      throwInvalid("Aucune modification de facture n'a été fournie.");
    }

    const patch: Partial<Facture> = {};
    if (args.montantFactureCentimes !== undefined) {
      const amount = validateAmount(args.montantFactureCentimes);
      patch.montantFactureCentimes = amount;
      patch.soldeRestantCentimes = amount;
      patch.statutPaiement = amount === 0 ? "a_jour" : "impaye";
    }
    if (args.dateFacturation !== undefined) {
      patch.dateFacturation = validateDate(args.dateFacturation);
    }
    if (args.bienId !== undefined) {
      if (args.bienId === null) {
        patch.bienId = undefined;
        patch.immatriculation = undefined;
      } else {
        const bien = await ctx.db.get("biensDomaniaux", args.bienId);
        if (
          !bien ||
          bien.clientId !== facture.clientId ||
          bien.portId !== facture.portId
        ) {
          throwInvalid("Le bien ne correspond pas au client et au port de la facture.");
        }
        patch.bienId = bien._id;
        patch.immatriculation = bien.immatriculation;
      }
    }

    const now = Date.now();
    patch.updatedAt = now;
    await ctx.db.patch("factures", facture._id, patch);
    await logAuditEvent(ctx, {
      actor,
      portId: facture.portId,
      uniteId: facture.uniteId,
      action: "UPDATE_FACTURE_DRAFT",
      entityTable: "factures",
      entityId: String(facture._id),
      before: facture,
      after: { ...facture, ...patch },
      reason: args.reason,
    });
    return facture._id;
  },
});

export const emettreAvoirAnnulation = mutation({
  args: {
    portId: v.id("ports"),
    factureId: v.id("factures"),
    motif: v.string(),
  },
  returns: v.id("factures"),
  handler: async (ctx, args) => {
    const actor = await requirePortWriteAccess(ctx, args.portId);
    const facture = await ctx.db.get("factures", args.factureId);
    if (!facture || facture.portId !== args.portId) {
      throwInvalid("Facture introuvable pour ce port.");
    }
    const motif = args.motif.trim();
    if (!motif) throwInvalid("Le motif d'annulation est obligatoire.");
    if (facture.annuleParAvoirId || facture.statutPaiement === "annule") {
      throwInvalid("Cette facture est déjà annulée par un avoir.");
    }
    if (facture.montantFactureCentimes <= 0) {
      throwInvalid("Un avoir d'annulation ne peut être émis que pour une facture positive.");
    }

    const now = Date.now();
    const dateFacturation = new Date(now).toISOString().slice(0, 10);
    const avoirNumero = await numeroFactureDisponible(
      ctx,
      facture.portId,
      facture.portCode,
      facture.annee,
      facture.trimestre,
      `AV-${facture.numeroFacture}`,
    );
    const avoirId = await ctx.db.insert("factures", {
      numeroFacture: avoirNumero,
      portId: facture.portId,
      uniteId: facture.uniteId,
      portCode: facture.portCode,
      clientId: facture.clientId,
      codeClient: facture.codeClient,
      bienId: facture.bienId,
      immatriculation: facture.immatriculation,
      source: facture.source,
      trimestre: facture.trimestre,
      annee: facture.annee,
      dateFacturation,
      montantFactureCentimes: -facture.montantFactureCentimes,
      montantEncaisseCentimes: 0,
      soldeRestantCentimes: 0,
      statutPaiement: "a_jour",
      createdByProfileId: actor._id,
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.patch("factures", facture._id, {
      annuleParAvoirId: avoirId,
      soldeRestantCentimes: 0,
      statutPaiement: "annule",
      updatedAt: now,
    });

    const prestations =
      facture.source === "services_fluides"
        ? await ctx.db
            .query("prestationsFluides")
            .withIndex("by_factureId", (q) => q.eq("factureId", facture._id))
            .take(10000)
        : [];
    const prestationsDetachees: Id<"prestationsFluides">[] = [];
    if (facture.montantEncaisseCentimes === 0) {
      for (const prestation of prestations) {
        await ctx.db.patch("prestationsFluides", prestation._id, {
          factureId: undefined,
          statut: "validee",
        });
        prestationsDetachees.push(prestation._id);
      }
    }

    await logAuditEvent(ctx, {
      actor,
      portId: facture.portId,
      uniteId: facture.uniteId,
      action: "EMIT_INVOICE_CANCELLATION_CREDIT",
      entityTable: "factures",
      entityId: String(facture._id),
      before: facture,
      after: {
        facture: {
          ...facture,
          annuleParAvoirId: avoirId,
          soldeRestantCentimes: 0,
          statutPaiement: "annule",
          updatedAt: now,
        },
        avoirId,
        numeroAvoir: avoirNumero,
        montantAvoirCentimes: -facture.montantFactureCentimes,
        prestationsDetachees,
      },
      reason: motif,
    });
    return avoirId;
  },
});

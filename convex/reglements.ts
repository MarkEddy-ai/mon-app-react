import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { logAuditEvent } from "./lib/audit";
import { requireNationalReadAccess, requirePortWriteAccess } from "./lib/rbac";
import { modeReglementValidator, statutPaiementValidator } from "./schema";

const reglementValidator = v.object({
  _id: v.id("reglements"),
  _creationTime: v.number(),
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
});

const clientReglementValidator = v.union(
  v.object({
    _id: v.id("clients"),
    codeClient: v.string(),
    nomProprietaire: v.string(),
  }),
  v.null(),
);

const quitusValidator = v.object({
  _id: v.id("quitus"),
  _creationTime: v.number(),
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
});

const factureEnSoldeValidator = v.object({
  factureId: v.id("factures"),
  numeroFacture: v.string(),
  soldeRestantCentimes: v.number(),
});

type Reglement = Doc<"reglements">;
type Facture = Doc<"factures">;
type Quitus = Doc<"quitus">;

const MAX_INDEX_ROWS = 10000;

function throwInvalid(message: string): never {
  throw new ConvexError(message);
}

function validateYear(annee: number): number {
  if (!Number.isSafeInteger(annee) || annee < 1) {
    throwInvalid("L'année doit être un entier positif.");
  }
  return annee;
}

function validateDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throwInvalid("La date doit respecter le format YYYY-MM-DD.");
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throwInvalid("La date indiquée n'est pas valide.");
  }
  return value;
}

function validatePositiveCentimes(value: number): number {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throwInvalid("Le montant doit être un entier sûr strictement positif en centimes.");
  }
  return value;
}

function assertSafeAmount(value: number, label: string): void {
  if (!Number.isSafeInteger(value)) {
    throwInvalid(`Le montant ${label} n'est pas un entier sûr en centimes.`);
  }
}

async function getClientYearFactures(
  ctx: QueryCtx | MutationCtx,
  clientId: Id<"clients">,
  annee: number,
): Promise<Facture[]> {
  const rows = await ctx.db
    .query("factures")
    .withIndex("by_clientId", (q) => q.eq("clientId", clientId))
    .order("desc")
    .take(MAX_INDEX_ROWS + 1);
  if (rows.length > MAX_INDEX_ROWS) {
    throwInvalid("Le périmètre dépasse la limite de lecture; une consultation paginée est requise.");
  }
  return rows.filter((facture) => facture.annee === annee);
}

function getSoldeFactures(factures: Facture[]) {
  const facturesEnSolde = factures
    .filter(
      (facture) =>
        facture.soldeRestantCentimes > 0 &&
        facture.statutPaiement !== "annule" &&
        !facture.annuleParAvoirId,
    )
    .map((facture) => ({
      factureId: facture._id,
      numeroFacture: facture.numeroFacture,
      soldeRestantCentimes: facture.soldeRestantCentimes,
    }));
  const soldeDuCentimes = facturesEnSolde.reduce(
    (total, facture) => total + facture.soldeRestantCentimes,
    0,
  );
  assertSafeAmount(soldeDuCentimes, "dû total");
  return { facturesEnSolde, soldeDuCentimes };
}

async function getUniqueNumeroRecu(
  ctx: MutationCtx,
  portId: Id<"ports">,
  portCode: string,
  dateReglement: string,
): Promise<string> {
  const existingForDay = await ctx.db
    .query("reglements")
    .withIndex("by_port_date", (q) =>
      q.eq("portId", portId).eq("dateReglement", dateReglement),
    )
    .take(MAX_INDEX_ROWS + 1);
  if (existingForDay.length > MAX_INDEX_ROWS) {
    throwInvalid("Trop de règlements pour cette date afin de générer un numéro sûr.");
  }

  let sequence = existingForDay.length + 1;
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const numeroRecu = `${portCode}-${dateReglement.replaceAll("-", "")}-R${String(sequence).padStart(4, "0")}`;
    const existing = await ctx.db
      .query("reglements")
      .withIndex("by_numeroRecu", (q) => q.eq("numeroRecu", numeroRecu))
      .first();
    if (!existing) return numeroRecu;
    sequence += 1;
  }
  throwInvalid("Impossible de générer un numéro de reçu unique.");
}

async function getUniqueNumeroQuitus(
  ctx: MutationCtx,
  portId: Id<"ports">,
  portCode: string,
  dateDelivrance: string,
): Promise<string> {
  const annee = dateDelivrance.slice(0, 4);
  const quitusAnnee = await ctx.db
    .query("quitus")
    .withIndex("by_port_date", (q) =>
      q
        .eq("portId", portId)
        .gte("dateDelivrance", `${annee}-01-01`)
        .lte("dateDelivrance", `${annee}-12-31`),
    )
    .take(MAX_INDEX_ROWS + 1);
  if (quitusAnnee.length > MAX_INDEX_ROWS) {
    throwInvalid("Trop de quitus sur cette période afin de générer un numéro sûr.");
  }

  let sequence = quitusAnnee.length + 1;
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const numeroQuitus = `QT-${portCode}-${annee}-${String(sequence).padStart(4, "0")}`;
    const existing = await ctx.db
      .query("quitus")
      .withIndex("by_numeroQuitus", (q) => q.eq("numeroQuitus", numeroQuitus))
      .first();
    if (!existing) return numeroQuitus;
    sequence += 1;
  }
  throwInvalid("Impossible de générer un numéro de quitus unique.");
}

export const listReglements = query({
  args: {
    portId: v.optional(v.id("ports")),
    uniteId: v.optional(v.id("unites")),
    clientId: v.optional(v.id("clients")),
    factureId: v.optional(v.id("factures")),
    annee: v.optional(v.number()),
    limit: v.optional(v.number()),
  },
  returns: v.array(
    v.object({
      ...reglementValidator.fields,
      client: clientReglementValidator,
      numeroFacture: v.union(v.string(), v.null()),
    }),
  ),
  handler: async (ctx, args) => {
    await requireNationalReadAccess(ctx);
    if (args.annee !== undefined) validateYear(args.annee);
    const requestedLimit = args.limit ?? 100;
    if (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1) {
      throwInvalid("La limite doit être un entier positif.");
    }
    const limit = Math.min(requestedLimit, 500);
    const startDate = args.annee === undefined ? undefined : `${args.annee}-01-01`;
    const endDate = args.annee === undefined ? undefined : `${args.annee}-12-31`;

    let rows: Reglement[];
    if (args.factureId) {
      rows = await ctx.db
        .query("reglements")
        .withIndex("by_factureId", (q) => q.eq("factureId", args.factureId!))
        .order("desc")
        .take(MAX_INDEX_ROWS);
    } else if (args.clientId) {
      rows = await ctx.db
        .query("reglements")
        .withIndex("by_clientId", (q) => q.eq("clientId", args.clientId!))
        .order("desc")
        .take(MAX_INDEX_ROWS);
    } else if (args.portId) {
      rows = await ctx.db
        .query("reglements")
        .withIndex("by_port_date", (q) => {
          const range = q.eq("portId", args.portId!);
          return startDate && endDate
            ? range.gte("dateReglement", startDate).lte("dateReglement", endDate)
            : range;
        })
        .order("desc")
        .take(MAX_INDEX_ROWS);
    } else if (args.uniteId) {
      rows = await ctx.db
        .query("reglements")
        .withIndex("by_unite_date", (q) => {
          const range = q.eq("uniteId", args.uniteId!);
          return startDate && endDate
            ? range.gte("dateReglement", startDate).lte("dateReglement", endDate)
            : range;
        })
        .order("desc")
        .take(MAX_INDEX_ROWS);
    } else {
      rows = await ctx.db
        .query("reglements")
        .order("desc")
        .take(MAX_INDEX_ROWS);
    }

    const filtered = rows
      .filter(
        (reglement) =>
          (!args.portId || reglement.portId === args.portId) &&
          (!args.uniteId || reglement.uniteId === args.uniteId) &&
          (!args.clientId || reglement.clientId === args.clientId) &&
          (!args.factureId || reglement.factureId === args.factureId) &&
          (args.annee === undefined ||
            reglement.dateReglement.startsWith(`${args.annee}-`)),
      )
      .sort(
        (a, b) =>
          b.dateReglement.localeCompare(a.dateReglement) ||
          b.createdAt - a.createdAt,
      )
      .slice(0, limit);

    return await Promise.all(
      filtered.map(async (reglement) => {
        const [client, facture] = await Promise.all([
          ctx.db.get("clients", reglement.clientId),
          ctx.db.get("factures", reglement.factureId),
        ]);
        return {
          ...reglement,
          client: client
            ? {
                _id: client._id,
                codeClient: client.codeClient,
                nomProprietaire: client.nomProprietaire,
              }
            : null,
          numeroFacture: facture?.numeroFacture ?? null,
        };
      }),
    );
  },
});

export const getQuitusClient = query({
  args: {
    clientId: v.id("clients"),
    annee: v.number(),
  },
  returns: v.object({
    client: v.object({
      _id: v.id("clients"),
      codeClient: v.string(),
      nomProprietaire: v.string(),
    }),
    annee: v.number(),
    estEligible: v.boolean(),
    totalFactureCentimes: v.number(),
    soldeDuCentimes: v.number(),
    facturesEnSolde: v.array(factureEnSoldeValidator),
    quitus: v.array(quitusValidator),
  }),
  handler: async (ctx, args) => {
    await requireNationalReadAccess(ctx);
    const annee = validateYear(args.annee);
    const client = await ctx.db.get("clients", args.clientId);
    if (!client) throwInvalid("Client introuvable.");

    const [facturesAnnee, quitusClient] = await Promise.all([
      getClientYearFactures(ctx, client._id, annee),
      ctx.db
        .query("quitus")
        .withIndex("by_clientId", (q) => q.eq("clientId", client._id))
        .order("desc")
        .take(500),
    ]);
    const { facturesEnSolde, soldeDuCentimes } = getSoldeFactures(facturesAnnee);
    const totalFactureCentimes = facturesAnnee
      .filter(
        (facture) =>
          facture.montantFactureCentimes > 0 &&
          facture.statutPaiement !== "annule" &&
          !facture.annuleParAvoirId,
      )
      .reduce((total, facture) => total + facture.montantFactureCentimes, 0);
    assertSafeAmount(totalFactureCentimes, "facturé total");

    return {
      client: {
        _id: client._id,
        codeClient: client.codeClient,
        nomProprietaire: client.nomProprietaire,
      },
      annee,
      estEligible: soldeDuCentimes === 0,
      totalFactureCentimes,
      soldeDuCentimes,
      facturesEnSolde,
      quitus: quitusClient.filter((quitus) =>
        quitus.dateDelivrance.startsWith(`${annee}-`),
      ),
    };
  },
});

export const enregistrerReglement = mutation({
  args: {
    portId: v.id("ports"),
    factureId: v.id("factures"),
    montantCentimes: v.number(),
    modeReglement: modeReglementValidator,
    dateReglement: v.string(),
    referencePaiement: v.optional(v.string()),
  },
  returns: v.id("reglements"),
  handler: async (ctx, args) => {
    const actor = await requirePortWriteAccess(ctx, args.portId);
    const facture = await ctx.db.get("factures", args.factureId);
    if (!facture || facture.portId !== args.portId) {
      throwInvalid("Facture introuvable pour ce port.");
    }
    if (facture.statutPaiement === "annule" || facture.annuleParAvoirId) {
      throwInvalid("Une facture annulée ne peut pas recevoir de règlement.");
    }
    if (
      facture.montantFactureCentimes <= 0 ||
      facture.soldeRestantCentimes <= 0
    ) {
      throwInvalid("La facture ne présente aucun solde positif à encaisser.");
    }

    const montantCentimes = validatePositiveCentimes(args.montantCentimes);
    const dateReglement = validateDate(args.dateReglement);
    assertSafeAmount(facture.montantFactureCentimes, "de facture");
    assertSafeAmount(facture.montantEncaisseCentimes, "encaissé");
    assertSafeAmount(facture.soldeRestantCentimes, "restant");
    if (
      facture.soldeRestantCentimes !==
      facture.montantFactureCentimes - facture.montantEncaisseCentimes
    ) {
      throwInvalid("Le solde de la facture est incohérent; réconciliez-la avant l'encaissement.");
    }
    if (montantCentimes > facture.soldeRestantCentimes) {
      throwInvalid("Le règlement dépasse le solde restant de la facture.");
    }

    const montantEncaisseCentimes =
      facture.montantEncaisseCentimes + montantCentimes;
    const soldeRestantCentimes =
      facture.montantFactureCentimes - montantEncaisseCentimes;
    assertSafeAmount(montantEncaisseCentimes, "encaissé");
    const statutPaiement =
      soldeRestantCentimes === 0
        ? "a_jour"
        : montantEncaisseCentimes === 0
          ? "impaye"
          : "partiel";
    const numeroRecu = await getUniqueNumeroRecu(
      ctx,
      facture.portId,
      facture.portCode,
      dateReglement,
    );
    const now = Date.now();
    const reglementId = await ctx.db.insert("reglements", {
      portId: facture.portId,
      uniteId: facture.uniteId,
      portCode: facture.portCode,
      numeroRecu,
      factureId: facture._id,
      clientId: facture.clientId,
      codeClient: facture.codeClient,
      montantVerseCentimes: montantCentimes,
      modeReglement: args.modeReglement,
      referencePaiement: args.referencePaiement?.trim() || undefined,
      dateReglement,
      agentEncaisseur: actor.codePoste,
      agentProfileId: actor._id,
      estContrePassation: false,
      createdAt: now,
    });

    await ctx.db.patch("factures", facture._id, {
      montantEncaisseCentimes,
      soldeRestantCentimes,
      statutPaiement,
      updatedAt: now,
    });
    await logAuditEvent(ctx, {
      actor,
      portId: facture.portId,
      uniteId: facture.uniteId,
      action: "ENREGISTRER_REGLEMENT",
      entityTable: "reglements",
      entityId: String(reglementId),
      before: {
        factureId: facture._id,
        montantEncaisseCentimes: facture.montantEncaisseCentimes,
        soldeRestantCentimes: facture.soldeRestantCentimes,
        statutPaiement: facture.statutPaiement,
      },
      after: {
        numeroRecu,
        montantVerseCentimes: montantCentimes,
        factureId: facture._id,
        montantEncaisseCentimes,
        soldeRestantCentimes,
        statutPaiement,
      },
    });
    return reglementId;
  },
});

export const contrePasserReglement = mutation({
  args: {
    portId: v.id("ports"),
    reglementId: v.id("reglements"),
    motif: v.string(),
  },
  returns: v.id("reglements"),
  handler: async (ctx, args) => {
    const actor = await requirePortWriteAccess(ctx, args.portId);
    const reglement = await ctx.db.get("reglements", args.reglementId);
    if (!reglement || reglement.portId !== args.portId) {
      throwInvalid("Règlement introuvable pour ce port.");
    }
    const motif = args.motif.trim();
    if (!motif) throwInvalid("Le motif de contre-passation est obligatoire.");
    if (reglement.estContrePassation || reglement.montantVerseCentimes <= 0) {
      throwInvalid("Seul un règlement initial positif peut être contre-passé.");
    }
    const numeroRecu = `CP-${reglement.numeroRecu}`;
    const contrePassationExistante = await ctx.db
      .query("reglements")
      .withIndex("by_numeroRecu", (q) => q.eq("numeroRecu", numeroRecu))
      .first();
    if (contrePassationExistante) {
      throwInvalid("Ce règlement a déjà fait l'objet d'une contre-passation.");
    }

    const facture = await ctx.db.get("factures", reglement.factureId);
    if (
      !facture ||
      facture.portId !== reglement.portId ||
      facture.clientId !== reglement.clientId
    ) {
      throwInvalid("La facture liée au règlement est introuvable ou incohérente.");
    }
    assertSafeAmount(facture.montantEncaisseCentimes, "encaissé");
    const montantEncaisseCentimes =
      facture.montantEncaisseCentimes - reglement.montantVerseCentimes;
    if (montantEncaisseCentimes < 0) {
      throwInvalid("La contre-passation dépasserait le montant encaissé sur la facture.");
    }
    assertSafeAmount(montantEncaisseCentimes, "encaissé après contre-passation");

    const factureAnnulee =
      facture.statutPaiement === "annule" || Boolean(facture.annuleParAvoirId);
    const soldeRestantCentimes = factureAnnulee
      ? 0
      : facture.montantFactureCentimes - montantEncaisseCentimes;
    assertSafeAmount(soldeRestantCentimes, "restant après contre-passation");
    const statutPaiement = factureAnnulee
      ? "annule"
      : soldeRestantCentimes < 0
        ? "trop_percu"
        : soldeRestantCentimes === 0
          ? "a_jour"
          : montantEncaisseCentimes === 0
            ? "impaye"
            : "partiel";

    const now = Date.now();
    const dateReglement = new Date(now).toISOString().slice(0, 10);
    const contrePassationId = await ctx.db.insert("reglements", {
      portId: reglement.portId,
      uniteId: reglement.uniteId,
      portCode: reglement.portCode,
      numeroRecu,
      factureId: reglement.factureId,
      clientId: reglement.clientId,
      codeClient: reglement.codeClient,
      montantVerseCentimes: -reglement.montantVerseCentimes,
      modeReglement: reglement.modeReglement,
      referencePaiement: reglement.numeroRecu,
      dateReglement,
      agentEncaisseur: actor.codePoste,
      agentProfileId: actor._id,
      estContrePassation: true,
      createdAt: now,
    });
    await ctx.db.patch("factures", facture._id, {
      montantEncaisseCentimes,
      soldeRestantCentimes,
      statutPaiement,
      updatedAt: now,
    });
    await logAuditEvent(ctx, {
      actor,
      portId: facture.portId,
      uniteId: facture.uniteId,
      action: "CONTREPASSER_REGLEMENT",
      entityTable: "reglements",
      entityId: String(contrePassationId),
      before: {
        reglementId: reglement._id,
        numeroRecu: reglement.numeroRecu,
        factureId: facture._id,
        montantEncaisseCentimes: facture.montantEncaisseCentimes,
        soldeRestantCentimes: facture.soldeRestantCentimes,
        statutPaiement: facture.statutPaiement,
      },
      after: {
        numeroRecu,
        montantVerseCentimes: -reglement.montantVerseCentimes,
        motif,
        factureId: facture._id,
        montantEncaisseCentimes,
        soldeRestantCentimes,
        statutPaiement,
      },
      reason: motif,
    });
    return contrePassationId;
  },
});

export const delivrerQuitus = mutation({
  args: {
    portId: v.id("ports"),
    clientId: v.id("clients"),
    annee: v.number(),
  },
  returns: v.id("quitus"),
  handler: async (ctx, args) => {
    const actor = await requirePortWriteAccess(ctx, args.portId);
    const annee = validateYear(args.annee);
    const client = await ctx.db.get("clients", args.clientId);
    if (!client || client.portId !== args.portId) {
      throwInvalid("Le client est introuvable ou n'est pas rattaché à ce port.");
    }
    const facturesAnnee = await getClientYearFactures(ctx, client._id, annee);
    const { facturesEnSolde, soldeDuCentimes } = getSoldeFactures(facturesAnnee);
    if (soldeDuCentimes > 0) {
      throwInvalid(
        `Quitus impossible : un solde exigible de ${soldeDuCentimes} centimes subsiste sur l'année ${annee}.`,
      );
    }
    const totalFactureAuMomentCentimes = facturesAnnee
      .filter(
        (facture) =>
          facture.montantFactureCentimes > 0 &&
          facture.statutPaiement !== "annule" &&
          !facture.annuleParAvoirId,
      )
      .reduce((total, facture) => total + facture.montantFactureCentimes, 0);
    assertSafeAmount(totalFactureAuMomentCentimes, "facturé total");

    const now = Date.now();
    const dateDelivrance = new Date(now).toISOString().slice(0, 10);
    const numeroQuitus = await getUniqueNumeroQuitus(
      ctx,
      client.portId,
      client.portCode,
      dateDelivrance,
    );
    const quitusId = await ctx.db.insert("quitus", {
      numeroQuitus,
      portId: client.portId,
      uniteId: client.uniteId,
      portCode: client.portCode,
      clientId: client._id,
      codeClient: client.codeClient,
      totalFactureAuMomentCentimes,
      soldeAuMomentCentimes: 0,
      delivreParProfileId: actor._id,
      dateDelivrance,
      createdAt: now,
    });
    await logAuditEvent(ctx, {
      actor,
      portId: client.portId,
      uniteId: client.uniteId,
      action: "DELIVRER_QUITUS",
      entityTable: "quitus",
      entityId: String(quitusId),
      after: {
        numeroQuitus,
        clientId: client._id,
        annee,
        totalFactureAuMomentCentimes,
        soldeAuMomentCentimes: 0,
        facturesEnSolde,
      },
    });
    return quitusId;
  },
});

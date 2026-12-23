import { ConvexError, v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import {
  canalActeJuridiqueValidator,
  statutDossierJuridiqueValidator,
  statutValiditePieceValidator,
  typeActeJuridiqueValidator,
  typePieceConformiteValidator,
  typeProcedureJuridiqueValidator,
} from "./schema";
import { logAuditEvent } from "./lib/audit";
import {
  requireAuthenticatedProfile,
  requireNationalReadAccess,
  requirePortWriteAccess,
} from "./lib/rbac";

const dossierValidator = v.object({
  _id: v.id("dossiersJuridiques"),
  _creationTime: v.number(),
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
});

const acteValidator = v.object({
  _id: v.id("actesJuridiques"),
  _creationTime: v.number(),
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
});

const pieceValidator = v.object({
  _id: v.id("piecesConformite"),
  _creationTime: v.number(),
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
});

type Dossier = Doc<"dossiersJuridiques">;
type DossierPatch = Partial<
  Pick<
    Dossier,
    | "dernierActeId"
    | "updatedAt"
    | "echeanceLegaleAt"
    | "bloqueFacturation"
    | "bloqueExploitation"
    | "statutDossier"
  >
>;
type DossierPage = {
  page: Dossier[];
  continueCursor: string | null;
  isDone: boolean;
};

function throwInvalid(message: string): never {
  throw new ConvexError(message);
}

function getPieceStatus(dateExpiration: number, now: number, forceRejet?: boolean) {
  if (forceRejet) return "rejetee" as const;
  if (dateExpiration < now) return "expiree" as const;
  if (dateExpiration <= now + 30 * 86_400_000) return "expire_bientot" as const;
  return "valide" as const;
}

export const listDossiersJuridiques = query({
  args: {
    portId: v.optional(v.id("ports")),
    uniteId: v.optional(v.id("unites")),
    statutDossier: v.optional(statutDossierJuridiqueValidator),
    typeProcedure: v.optional(typeProcedureJuridiqueValidator),
    search: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  returns: v.array(dossierValidator),
  handler: async (ctx, args) => {
    await requireNationalReadAccess(ctx);

    const requestedLimit = args.limit ?? 100;
    if (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1) {
      throwInvalid("La limite doit être un entier positif.");
    }
    const limit = Math.min(requestedLimit, 500);

    if (args.portId && args.uniteId) {
      const port = await ctx.db.get("ports", args.portId);
      if (!port || port.uniteId !== args.uniteId) return [];
    }

    const search = args.search?.trim().toLocaleLowerCase("fr") ?? "";
    const matches = (dossier: Dossier) =>
      (!args.statutDossier || dossier.statutDossier === args.statutDossier) &&
      (!args.typeProcedure || dossier.typeProcedure === args.typeProcedure) &&
      (!search ||
        dossier.referenceDossier.toLocaleLowerCase("fr").includes(search) ||
        dossier.motifOuverture.toLocaleLowerCase("fr").includes(search) ||
        (dossier.motifCloture?.toLocaleLowerCase("fr").includes(search) ?? false));

    const fetchPage = async (cursor: string | null): Promise<DossierPage> => {
      const paginationOpts = { numItems: 100, cursor };
      if (args.portId && args.statutDossier) {
        return await ctx.db
          .query("dossiersJuridiques")
          .withIndex("by_port_statut", (q) =>
            q.eq("portId", args.portId!).eq("statutDossier", args.statutDossier!),
          )
          .order("desc")
          .paginate(paginationOpts);
      }
      if (args.portId) {
        return await ctx.db
          .query("dossiersJuridiques")
          .withIndex("by_port_updatedAt", (q) => q.eq("portId", args.portId!))
          .order("desc")
          .paginate(paginationOpts);
      }
      if (args.uniteId && args.statutDossier) {
        return await ctx.db
          .query("dossiersJuridiques")
          .withIndex("by_unite_statut", (q) =>
            q.eq("uniteId", args.uniteId!).eq("statutDossier", args.statutDossier!),
          )
          .order("desc")
          .paginate(paginationOpts);
      }
      if (args.uniteId) {
        return await ctx.db
          .query("dossiersJuridiques")
          .withIndex("by_unite_updatedAt", (q) => q.eq("uniteId", args.uniteId!))
          .order("desc")
          .paginate(paginationOpts);
      }
      if (args.statutDossier) {
        return await ctx.db
          .query("dossiersJuridiques")
          .withIndex("by_statut_updatedAt", (q) =>
            q.eq("statutDossier", args.statutDossier!),
          )
          .order("desc")
          .paginate(paginationOpts);
      }
      if (args.typeProcedure) {
        return await ctx.db
          .query("dossiersJuridiques")
          .withIndex("by_typeProcedure_updatedAt", (q) =>
            q.eq("typeProcedure", args.typeProcedure!),
          )
          .order("desc")
          .paginate(paginationOpts);
      }
      return await ctx.db
        .query("dossiersJuridiques")
        .withIndex("by_updatedAt")
        .order("desc")
        .paginate(paginationOpts);
    };

    const dossiers: Dossier[] = [];
    let cursor: string | null = null;
    let isDone = false;
    while (!isDone && dossiers.length < limit) {
      const page = await fetchPage(cursor);
      dossiers.push(...page.page.filter(matches).slice(0, limit - dossiers.length));
      cursor = page.continueCursor;
      isDone = page.isDone;
    }
    return dossiers;
  },
});

export const getDossierDetail = query({
  args: { dossierId: v.id("dossiersJuridiques") },
  returns: v.object({
    dossier: dossierValidator,
    actes: v.array(acteValidator),
    pieces: v.array(pieceValidator),
  }),
  handler: async (ctx, args) => {
    await requireNationalReadAccess(ctx);

    const dossier = await ctx.db.get("dossiersJuridiques", args.dossierId);
    if (!dossier) throwInvalid("Dossier juridique introuvable.");

    const actes = await ctx.db
      .query("actesJuridiques")
      .withIndex("by_dossier_date", (q) => q.eq("dossierId", dossier._id))
      .order("asc")
      .take(500);
    const pieces = await ctx.db
      .query("piecesConformite")
      .withIndex("by_client", (q) => q.eq("clientId", dossier.clientId))
      .order("desc")
      .take(500);

    return { dossier, actes, pieces };
  },
});

export const getSyntheseJuridiqueClient = query({
  args: { clientId: v.id("clients") },
  returns: v.object({
    statutJuridique: v.union(statutDossierJuridiqueValidator, v.null()),
    bloqueFacturation: v.boolean(),
    bloqueExploitation: v.boolean(),
    motifActif: v.union(v.string(), v.null()),
    echeanceLegaleAt: v.union(v.number(), v.null()),
    piecesExpireesCount: v.number(),
    dernierActeId: v.union(v.id("actesJuridiques"), v.null()),
  }),
  handler: async (ctx, args) => {
    await requireNationalReadAccess(ctx);
    const client = await ctx.db.get("clients", args.clientId);
    if (!client) throwInvalid("Client introuvable.");

    const dossiers = await ctx.db
      .query("dossiersJuridiques")
      .withIndex("by_client", (q) => q.eq("clientId", args.clientId))
      .order("desc")
      .take(200);
    const latestDossier = dossiers.sort((a, b) => b.updatedAt - a.updatedAt)[0];
    const activeDossier = dossiers
      .filter(
        (dossier) =>
          dossier.statutDossier !== "resolu" && dossier.statutDossier !== "cloture",
      )
      .sort((a, b) => b.updatedAt - a.updatedAt)[0];
    let piecesExpireesCount = 0;
    let piecesCursor: string | null = null;
    let piecesDone = false;
    while (!piecesDone) {
      const page = await ctx.db
        .query("piecesConformite")
        .withIndex("by_client_validity", (q) =>
          q.eq("clientId", args.clientId).eq("statutValidite", "expiree"),
        )
        .paginate({ numItems: 100, cursor: piecesCursor });
      piecesExpireesCount += page.page.length;
      piecesCursor = page.continueCursor;
      piecesDone = page.isDone;
    }

    return {
      statutJuridique: (activeDossier ?? latestDossier)?.statutDossier ?? null,
      bloqueFacturation: activeDossier?.bloqueFacturation ?? false,
      bloqueExploitation: activeDossier?.bloqueExploitation ?? false,
      motifActif: activeDossier?.motifOuverture ?? null,
      echeanceLegaleAt: activeDossier?.echeanceLegaleAt ?? null,
      piecesExpireesCount,
      dernierActeId: (activeDossier ?? latestDossier)?.dernierActeId ?? null,
    };
  },
});

export const ouvrirDossierJuridique = mutation({
  args: {
    portId: v.id("ports"),
    clientId: v.id("clients"),
    bienId: v.optional(v.id("biensDomaniaux")),
    factureId: v.optional(v.id("factures")),
    referenceDossier: v.string(),
    typeProcedure: typeProcedureJuridiqueValidator,
    motifOuverture: v.string(),
    montantEnJeu: v.optional(v.number()),
    echeanceLegaleAt: v.optional(v.number()),
    bloqueFacturation: v.optional(v.boolean()),
    bloqueExploitation: v.optional(v.boolean()),
  },
  returns: v.id("dossiersJuridiques"),
  handler: async (ctx, args) => {
    const actor = await requirePortWriteAccess(ctx, args.portId);
    const port = await ctx.db.get("ports", args.portId);
    if (!port) throwInvalid("Port introuvable.");

    const motifOuverture = args.motifOuverture.trim();
    const referenceDossier = args.referenceDossier.trim();
    if (!motifOuverture) throwInvalid("Le motif d'ouverture est obligatoire.");
    if (!referenceDossier) throwInvalid("La référence du dossier est obligatoire.");
    if (
      args.montantEnJeu !== undefined &&
      (!Number.isSafeInteger(args.montantEnJeu) || args.montantEnJeu < 0)
    ) {
      throwInvalid("Le montant en jeu doit être un entier sûr positif en centimes DZD.");
    }

    const existingReference = await ctx.db
      .query("dossiersJuridiques")
      .withIndex("by_reference", (q) => q.eq("referenceDossier", referenceDossier))
      .unique();
    if (existingReference) throwInvalid("Cette référence de dossier existe déjà.");

    const client = await ctx.db.get("clients", args.clientId);
    if (!client || client.portId !== port._id) {
      throwInvalid("Le client est introuvable ou ne relève pas du port cible.");
    }

    if (args.bienId) {
      const bien = await ctx.db.get("biensDomaniaux", args.bienId);
      if (!bien || bien.clientId !== client._id || bien.portId !== port._id) {
        throwInvalid("Le bien domanial est introuvable ou ne relève pas du client et du port cible.");
      }
    }
    if (args.factureId) {
      const facture = await ctx.db.get("factures", args.factureId);
      if (!facture || facture.clientId !== client._id || facture.portId !== port._id) {
        throwInvalid("La facture est introuvable ou ne relève pas du client et du port cible.");
      }
    }

    const now = Date.now();
    const blocageParDefaut =
      args.typeProcedure === "suspension" || args.typeProcedure === "resiliation";
    const dossierId = await ctx.db.insert("dossiersJuridiques", {
      uniteId: port.uniteId,
      portId: port._id,
      clientId: client._id,
      bienId: args.bienId,
      factureId: args.factureId,
      referenceDossier,
      typeProcedure: args.typeProcedure,
      statutDossier: "ouvert",
      bloqueFacturation: args.bloqueFacturation ?? blocageParDefaut,
      bloqueExploitation: args.bloqueExploitation ?? blocageParDefaut,
      montantEnJeu: args.montantEnJeu,
      echeanceLegaleAt: args.echeanceLegaleAt,
      motifOuverture,
      createdAt: now,
      updatedAt: now,
    });

    await logAuditEvent(ctx, {
      actor,
      portId: port._id,
      uniteId: port.uniteId,
      action: "OPEN_DOSSIER_JURIDIQUE",
      entityTable: "dossiersJuridiques",
      entityId: String(dossierId),
      after: { referenceDossier, typeProcedure: args.typeProcedure },
      reason: motifOuverture,
    });

    return dossierId;
  },
});

export const ajouterActeJuridique = mutation({
  args: {
    dossierId: v.id("dossiersJuridiques"),
    typeActe: typeActeJuridiqueValidator,
    referenceActe: v.string(),
    dateActe: v.number(),
    dateNotification: v.optional(v.number()),
    delaiJours: v.optional(v.number()),
    canal: canalActeJuridiqueValidator,
    resume: v.string(),
    pieceJointeR2Key: v.optional(v.string()),
  },
  returns: v.id("actesJuridiques"),
  handler: async (ctx, args) => {
    await requireAuthenticatedProfile(ctx);
    const dossier = await ctx.db.get("dossiersJuridiques", args.dossierId);
    if (!dossier) throwInvalid("Dossier juridique introuvable.");
    const actor = await requirePortWriteAccess(ctx, dossier.portId);
    if (dossier.statutDossier === "cloture") {
      throwInvalid("Aucun acte ne peut être ajouté à un dossier clôturé.");
    }

    const resume = args.resume.trim();
    const referenceActe = args.referenceActe.trim();
    if (!resume) throwInvalid("Le résumé de l'acte est obligatoire.");
    if (!referenceActe) throwInvalid("La référence de l'acte est obligatoire.");
    if (
      args.delaiJours !== undefined &&
      (!Number.isSafeInteger(args.delaiJours) || args.delaiJours < 0)
    ) {
      throwInvalid("Le délai doit être un nombre entier positif de jours.");
    }

    const now = Date.now();
    const acteId = await ctx.db.insert("actesJuridiques", {
      uniteId: dossier.uniteId,
      portId: dossier.portId,
      dossierId: dossier._id,
      clientId: dossier.clientId,
      typeActe: args.typeActe,
      referenceActe,
      dateActe: args.dateActe,
      dateNotification: args.dateNotification,
      delaiJours: args.delaiJours,
      canal: args.canal,
      resume,
      pieceJointeR2Key: args.pieceJointeR2Key,
      createdByProfileId: actor._id,
      createdAt: now,
    });

    const patch: DossierPatch = {
      dernierActeId: acteId,
      updatedAt: now,
    };
    if (args.delaiJours !== undefined && args.delaiJours > 0) {
      patch.echeanceLegaleAt =
        (args.dateNotification ?? args.dateActe) + args.delaiJours * 86_400_000;
    }

    if (
      args.typeActe === "decision_suspension" ||
      args.typeActe === "decision_resiliation"
    ) {
      patch.bloqueFacturation = true;
      patch.bloqueExploitation = true;
      patch.statutDossier = "en_cours";
    } else if (args.typeActe === "mainlevee") {
      patch.bloqueFacturation = false;
      patch.bloqueExploitation = false;
      patch.statutDossier = "resolu";
    } else if (args.delaiJours !== undefined && args.delaiJours > 0) {
      patch.statutDossier = "en_attente_delai";
    } else if (args.delaiJours === undefined && dossier.statutDossier === "ouvert") {
      patch.statutDossier = "en_cours";
    }

    await ctx.db.patch("dossiersJuridiques", dossier._id, patch);
    await logAuditEvent(ctx, {
      actor,
      portId: dossier.portId,
      uniteId: dossier.uniteId,
      action: "ADD_ACTE_JURIDIQUE",
      entityTable: "actesJuridiques",
      entityId: String(acteId),
      after: { dossierId: dossier._id, typeActe: args.typeActe, referenceActe },
      reason: resume,
    });

    return acteId;
  },
});

export const cloturerDossierJuridique = mutation({
  args: {
    dossierId: v.id("dossiersJuridiques"),
    motifCloture: v.string(),
    statutFinal: v.optional(
      v.union(v.literal("resolu"), v.literal("cloture")),
    ),
  },
  returns: v.id("dossiersJuridiques"),
  handler: async (ctx, args) => {
    await requireAuthenticatedProfile(ctx);
    const dossier = await ctx.db.get("dossiersJuridiques", args.dossierId);
    if (!dossier) throwInvalid("Dossier juridique introuvable.");
    const actor = await requirePortWriteAccess(ctx, dossier.portId);
    if (dossier.statutDossier === "cloture") {
      throwInvalid("Ce dossier juridique est déjà clôturé.");
    }

    const motifCloture = args.motifCloture.trim();
    if (!motifCloture) throwInvalid("Le motif de clôture est obligatoire.");
    const updatedAt = Date.now();
    await ctx.db.patch("dossiersJuridiques", dossier._id, {
      statutDossier: args.statutFinal ?? "cloture",
      motifCloture,
      bloqueFacturation: false,
      bloqueExploitation: false,
      updatedAt,
    });

    await logAuditEvent(ctx, {
      actor,
      portId: dossier.portId,
      uniteId: dossier.uniteId,
      action: "CLOSE_DOSSIER_JURIDIQUE",
      entityTable: "dossiersJuridiques",
      entityId: String(dossier._id),
      before: dossier,
      after: {
        statutDossier: args.statutFinal ?? "cloture",
        motifCloture,
        bloqueFacturation: false,
        bloqueExploitation: false,
      },
      reason: motifCloture,
    });

    return dossier._id;
  },
});

export const upsertPieceConformite = mutation({
  args: {
    pieceId: v.optional(v.id("piecesConformite")),
    portId: v.id("ports"),
    clientId: v.id("clients"),
    bienId: v.optional(v.id("biensDomaniaux")),
    typePiece: typePieceConformiteValidator,
    numeroPiece: v.optional(v.string()),
    dateEmission: v.optional(v.number()),
    dateExpiration: v.number(),
    forceRejet: v.optional(v.boolean()),
    pieceJointeR2Key: v.optional(v.string()),
  },
  returns: v.id("piecesConformite"),
  handler: async (ctx, args) => {
    await requireAuthenticatedProfile(ctx);
    const existing = args.pieceId
      ? await ctx.db.get("piecesConformite", args.pieceId)
      : null;
    if (args.pieceId && !existing) throwInvalid("Pièce de conformité introuvable.");

    const actor = existing
      ? await requirePortWriteAccess(ctx, existing.portId)
      : await requirePortWriteAccess(ctx, args.portId);
    if (existing && existing.portId !== args.portId) {
      await requirePortWriteAccess(ctx, args.portId);
    }

    const port = await ctx.db.get("ports", args.portId);
    if (!port) throwInvalid("Port introuvable.");
    const client = await ctx.db.get("clients", args.clientId);
    if (!client || client.portId !== port._id) {
      throwInvalid("Le client est introuvable ou ne relève pas du port cible.");
    }
    if (args.bienId) {
      const bien = await ctx.db.get("biensDomaniaux", args.bienId);
      if (!bien || bien.clientId !== client._id || bien.portId !== port._id) {
        throwInvalid("Le bien est introuvable ou ne relève pas du client et du port cible.");
      }
    }

    const now = Date.now();
    const statutValidite = getPieceStatus(args.dateExpiration, now, args.forceRejet);
    const fields = {
      uniteId: port.uniteId,
      portId: port._id,
      clientId: client._id,
      bienId: args.bienId,
      typePiece: args.typePiece,
      numeroPiece: args.numeroPiece?.trim() || undefined,
      dateEmission: args.dateEmission,
      dateExpiration: args.dateExpiration,
      statutValidite,
      pieceJointeR2Key: args.pieceJointeR2Key,
      updatedAt: now,
    };

    let pieceId: Doc<"piecesConformite">["_id"];
    if (existing) {
      await ctx.db.patch("piecesConformite", existing._id, fields);
      pieceId = existing._id;
    } else {
      pieceId = await ctx.db.insert("piecesConformite", fields);
    }

    await logAuditEvent(ctx, {
      actor,
      portId: port._id,
      uniteId: port.uniteId,
      action: "UPSERT_PIECE_CONFORMITE",
      entityTable: "piecesConformite",
      entityId: String(pieceId),
      before: existing ?? undefined,
      after: fields,
    });

    return pieceId;
  },
});

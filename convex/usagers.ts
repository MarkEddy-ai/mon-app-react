import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { logAuditEvent } from "./lib/audit";
import { requireNationalReadAccess, requirePortWriteAccess } from "./lib/rbac";
import {
  statutClientValidator,
  typeActiviteValidator,
  typeContratValidator,
  typeDateConstatValidator,
} from "./schema";

const categorieBienValidator = v.union(v.literal("flotte"), v.literal("terrestre"));

function normalizeCode(value: string): string {
  return value.trim().toUpperCase();
}

function computeSurfaceM2(longueurM: number, largeurM: number, surfaceM2?: number): number {
  if (surfaceM2 !== undefined) {
    if (surfaceM2 < 0) {
      throw new ConvexError("La surface domaniale ne peut pas être négative.");
    }
    return surfaceM2;
  }
  if (longueurM < 0 || largeurM < 0) {
    throw new ConvexError("Les dimensions du bien ne peuvent pas être négatives.");
  }
  return Number((longueurM * largeurM).toFixed(2));
}

async function getPortOrThrow(ctx: { db: any }, portId: Id<"ports">): Promise<Doc<"ports">> {
  const port = await ctx.db.get(portId);
  if (!port) {
    throw new ConvexError("Port introuvable dans le référentiel national.");
  }
  return port;
}

export const listUsagers = query({
  args: {
    portId: v.optional(v.id("ports")),
    uniteId: v.optional(v.id("unites")),
    statutClient: v.optional(statutClientValidator),
    includeArchived: v.optional(v.boolean()),
    search: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireNationalReadAccess(ctx);

    const searchTerm = args.search?.trim().toLowerCase();
    const maxItems = Math.min(Math.max(args.limit ?? 200, 1), 1000);

    let rows: Doc<"clients">[];
    if (args.portId && args.statutClient) {
      rows = await ctx.db
        .query("clients")
        .withIndex("by_port_statut", (q) =>
          q.eq("portId", args.portId!).eq("statutClient", args.statutClient!)
        )
        .collect();
    } else if (args.portId) {
      rows = await ctx.db
        .query("clients")
        .withIndex("by_portId", (q) => q.eq("portId", args.portId!))
        .collect();
    } else if (args.uniteId) {
      rows = await ctx.db
        .query("clients")
        .withIndex("by_uniteId", (q) => q.eq("uniteId", args.uniteId!))
        .collect();
    } else {
      rows = await ctx.db.query("clients").collect();
    }

    const filtered = rows
      .filter((row) => (args.includeArchived ? true : !row.isArchived))
      .filter((row) => (args.statutClient ? row.statutClient === args.statutClient : true))
      .filter((row) => {
        if (!searchTerm) return true;
        return (
          row.nomProprietaire.toLowerCase().includes(searchTerm) ||
          row.codeClient.toLowerCase().includes(searchTerm) ||
          (row.nomPrenom?.toLowerCase().includes(searchTerm) ?? false) ||
          (row.nin?.toLowerCase().includes(searchTerm) ?? false) ||
          (row.registreCommerce?.toLowerCase().includes(searchTerm) ?? false) ||
          (row.nomBienPrincipal?.toLowerCase().includes(searchTerm) ?? false)
        );
      })
      .sort((a, b) => a.nomProprietaire.localeCompare(b.nomProprietaire, "fr"));

    return filtered.slice(0, maxItems);
  },
});

export const getUsagerDetails = query({
  args: {
    clientId: v.id("clients"),
  },
  handler: async (ctx, args) => {
    await requireNationalReadAccess(ctx);

    const client = await ctx.db.get(args.clientId);
    if (!client) {
      throw new ConvexError("Dossier usager introuvable.");
    }

    const biens = await ctx.db
      .query("biensDomaniaux")
      .withIndex("by_clientId", (q) => q.eq("clientId", client._id))
      .collect();

    const mutations = await ctx.db
      .query("historiqueMutationsNavires")
      .withIndex("by_codeClient", (q) => q.eq("codeClient", client.codeClient))
      .collect();

    return {
      client,
      biens: biens.sort((a, b) => b.updatedAt - a.updatedAt),
      mutations: mutations.sort((a, b) => b.createdAt - a.createdAt),
    };
  },
});

export const listBiensDomaniaux = query({
  args: {
    portId: v.optional(v.id("ports")),
    uniteId: v.optional(v.id("unites")),
    categorie: v.optional(categorieBienValidator),
    typeActivite: v.optional(typeActiviteValidator),
    onlyActive: v.optional(v.boolean()),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireNationalReadAccess(ctx);

    const searchTerm = args.search?.trim().toLowerCase();
    let rows: Doc<"biensDomaniaux">[];

    if (args.portId && args.typeActivite) {
      rows = await ctx.db
        .query("biensDomaniaux")
        .withIndex("by_port_activite", (q) =>
          q.eq("portId", args.portId!).eq("typeActivite", args.typeActivite!)
        )
        .collect();
    } else if (args.portId) {
      rows = await ctx.db
        .query("biensDomaniaux")
        .withIndex("by_portId", (q) => q.eq("portId", args.portId!))
        .collect();
    } else if (args.uniteId) {
      rows = await ctx.db
        .query("biensDomaniaux")
        .withIndex("by_uniteId", (q) => q.eq("uniteId", args.uniteId!))
        .collect();
    } else {
      rows = await ctx.db.query("biensDomaniaux").collect();
    }

    return rows
      .filter((row) => (args.onlyActive ?? true ? row.isActive : true))
      .filter((row) => (args.categorie ? row.categorie === args.categorie : true))
      .filter((row) => (args.typeActivite ? row.typeActivite === args.typeActivite : true))
      .filter((row) => {
        if (!searchTerm) return true;
        return (
          row.nomBien.toLowerCase().includes(searchTerm) ||
          row.immatriculation.toLowerCase().includes(searchTerm) ||
          row.codeClient.toLowerCase().includes(searchTerm)
        );
      })
      .sort((a, b) => a.nomBien.localeCompare(b.nomBien, "fr"));
  },
});

export const upsertUsager = mutation({
  args: {
    clientId: v.optional(v.id("clients")),
    portId: v.id("ports"),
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
    legacyId: v.optional(v.string()),
    importBatchId: v.optional(v.string()),
    reason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const port = await getPortOrThrow(ctx, args.portId);
    const actor = await requirePortWriteAccess(ctx, port._id, [
      "CHEF_PORT",
      "AGENT_DOMAINE",
    ]);

    const now = Date.now();
    const codeClient = normalizeCode(args.codeClient);
    const nomProprietaire = args.nomProprietaire.trim();
    if (!codeClient || !nomProprietaire) {
      throw new ConvexError("Le code usager et le nom du propriétaire sont obligatoires.");
    }

    if (args.clientId) {
      const existing = await ctx.db.get(args.clientId);
      if (!existing) {
        throw new ConvexError("Dossier usager à modifier introuvable.");
      }
      await requirePortWriteAccess(ctx, existing.portId, ["CHEF_PORT", "AGENT_DOMAINE"]);

      await ctx.db.patch(existing._id, {
        portId: port._id,
        uniteId: port.uniteId,
        portCode: port.codePort,
        codeClient,
        nomProprietaire,
        nomPrenom: args.nomPrenom?.trim(),
        nin: args.nin?.trim(),
        registreCommerce: args.registreCommerce?.trim(),
        telephone: args.telephone?.trim(),
        adresse: args.adresse?.trim(),
        statutClient: args.statutClient,
        typeOccupation: args.typeOccupation?.trim(),
        nomBienPrincipal: args.nomBienPrincipal?.trim(),
        updatedAt: now,
      });

      await logAuditEvent(ctx, {
        actor,
        portId: port._id,
        uniteId: port.uniteId,
        action: "USAGER_UPDATED",
        entityTable: "clients",
        entityId: existing._id,
        before: existing,
        after: { codeClient, nomProprietaire, statutClient: args.statutClient },
        reason: args.reason,
      });

      return existing._id;
    }

    const duplicate = await ctx.db
      .query("clients")
      .withIndex("by_codeClient", (q) => q.eq("codeClient", codeClient))
      .unique();
    if (duplicate) {
      throw new ConvexError(`Le code usager ${codeClient} existe déjà.`);
    }

    const clientId = await ctx.db.insert("clients", {
      legacyId: args.legacyId,
      importBatchId: args.importBatchId,
      portId: port._id,
      uniteId: port.uniteId,
      portCode: port.codePort,
      codeClient,
      nomProprietaire,
      nomPrenom: args.nomPrenom?.trim(),
      nin: args.nin?.trim(),
      registreCommerce: args.registreCommerce?.trim(),
      telephone: args.telephone?.trim(),
      adresse: args.adresse?.trim(),
      statutClient: args.statutClient,
      typeOccupation: args.typeOccupation?.trim(),
      nomBienPrincipal: args.nomBienPrincipal?.trim(),
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    });

    await logAuditEvent(ctx, {
      actor,
      portId: port._id,
      uniteId: port.uniteId,
      action: "USAGER_CREATED",
      entityTable: "clients",
      entityId: clientId,
      after: { codeClient, nomProprietaire, statutClient: args.statutClient },
      reason: args.reason,
    });

    return clientId;
  },
});

export const archiverUsager = mutation({
  args: {
    clientId: v.id("clients"),
    motif: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.clientId);
    if (!existing) {
      throw new ConvexError("Dossier usager introuvable.");
    }

    const actor = await requirePortWriteAccess(ctx, existing.portId, ["CHEF_PORT"]);
    const motif = args.motif.trim();
    if (!motif) {
      throw new ConvexError("Un motif d'archivage est obligatoire.");
    }

    const now = Date.now();
    await ctx.db.patch(existing._id, {
      isArchived: true,
      statutClient: "resilie",
      updatedAt: now,
    });

    await logAuditEvent(ctx, {
      actor,
      portId: existing.portId,
      uniteId: existing.uniteId,
      action: "USAGER_ARCHIVED",
      entityTable: "clients",
      entityId: existing._id,
      before: existing,
      after: { isArchived: true, statutClient: "resilie" },
      reason: motif,
    });

    return existing._id;
  },
});

export const upsertBienDomanial = mutation({
  args: {
    bienId: v.optional(v.id("biensDomaniaux")),
    clientId: v.id("clients"),
    portId: v.id("ports"),
    portAttacheId: v.optional(v.id("ports")),
    categorie: categorieBienValidator,
    nomBien: v.string(),
    immatriculation: v.string(),
    prefixeMaritime: v.optional(v.string()),
    typeActivite: typeActiviteValidator,
    typeContrat: v.optional(typeContratValidator),
    numeroContrat: v.optional(v.string()),
    longueurM: v.number(),
    largeurM: v.number(),
    surfaceM2: v.optional(v.number()),
    typeDateConstat: typeDateConstatValidator,
    dateConstat: v.string(),
    pieceJointeR2Key: v.optional(v.string()),
    legacyId: v.optional(v.string()),
    motifActe: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const client = await ctx.db.get(args.clientId);
    if (!client) {
      throw new ConvexError("Usager rattaché introuvable.");
    }

    const port = await getPortOrThrow(ctx, args.portId);
    const portAttacheId = args.portAttacheId ?? port._id;
    await getPortOrThrow(ctx, portAttacheId);

    const actor = await requirePortWriteAccess(ctx, port._id, [
      "CHEF_PORT",
      "AGENT_DOMAINE",
    ]);

    const now = Date.now();
    const immatriculation = normalizeCode(args.immatriculation);
    const nomBien = args.nomBien.trim();
    const surfaceM2 = computeSurfaceM2(args.longueurM, args.largeurM, args.surfaceM2);

    if (args.bienId) {
      const existing = await ctx.db.get(args.bienId);
      if (!existing) {
        throw new ConvexError("Bien domanial introuvable.");
      }
      await requirePortWriteAccess(ctx, existing.portId, ["CHEF_PORT", "AGENT_DOMAINE"]);

      await ctx.db.patch(existing._id, {
        clientId: client._id,
        codeClient: client.codeClient,
        portId: port._id,
        uniteId: port.uniteId,
        portAttacheId,
        portCode: port.codePort,
        categorie: args.categorie,
        nomBien,
        immatriculation,
        prefixeMaritime: args.prefixeMaritime?.trim().toUpperCase(),
        typeActivite: args.typeActivite,
        typeContrat: args.typeContrat,
        numeroContrat: args.numeroContrat?.trim(),
        longueurM: args.longueurM,
        largeurM: args.largeurM,
        surfaceM2,
        typeDateConstat: args.typeDateConstat,
        dateConstat: args.dateConstat,
        pieceJointeR2Key: args.pieceJointeR2Key,
        updatedAt: now,
      });

      if (
        existing.portId !== port._id ||
        existing.clientId !== client._id ||
        existing.immatriculation !== immatriculation
      ) {
        await ctx.db.insert("historiqueMutationsNavires", {
          portId: port._id,
          uniteId: port.uniteId,
          portCode: port.codePort,
          typeMutation: "MISE_A_JOUR_BIEN",
          dateEvenement: args.dateConstat,
          matriculeNavire: immatriculation,
          clientId: client._id,
          codeClient: client.codeClient,
          motifActe: args.motifActe?.trim() || "Mise à jour domaniale / mutation",
          auteurProfileId: actor._id,
          createdAt: now,
        });
      }

      await logAuditEvent(ctx, {
        actor,
        portId: port._id,
        uniteId: port.uniteId,
        action: "BIEN_DOMANIAL_UPDATED",
        entityTable: "biensDomaniaux",
        entityId: existing._id,
        before: existing,
        after: { nomBien, immatriculation, portId: port._id, surfaceM2 },
        reason: args.motifActe,
      });

      return existing._id;
    }

    const bienId = await ctx.db.insert("biensDomaniaux", {
      legacyId: args.legacyId,
      clientId: client._id,
      codeClient: client.codeClient,
      portId: port._id,
      uniteId: port.uniteId,
      portAttacheId,
      portCode: port.codePort,
      categorie: args.categorie,
      nomBien,
      immatriculation,
      prefixeMaritime: args.prefixeMaritime?.trim().toUpperCase(),
      typeActivite: args.typeActivite,
      typeContrat: args.typeContrat,
      numeroContrat: args.numeroContrat?.trim(),
      longueurM: args.longueurM,
      largeurM: args.largeurM,
      surfaceM2,
      typeDateConstat: args.typeDateConstat,
      dateConstat: args.dateConstat,
      pieceJointeR2Key: args.pieceJointeR2Key,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.insert("historiqueMutationsNavires", {
      portId: port._id,
      uniteId: port.uniteId,
      portCode: port.codePort,
      typeMutation: "ENREGISTREMENT_BIEN",
      dateEvenement: args.dateConstat,
      matriculeNavire: immatriculation,
      clientId: client._id,
      codeClient: client.codeClient,
      motifActe: args.motifActe?.trim() || "Enregistrement initial du bien domanial",
      auteurProfileId: actor._id,
      createdAt: now,
    });

    await logAuditEvent(ctx, {
      actor,
      portId: port._id,
      uniteId: port.uniteId,
      action: "BIEN_DOMANIAL_CREATED",
      entityTable: "biensDomaniaux",
      entityId: bienId,
      after: { nomBien, immatriculation, portId: port._id, surfaceM2 },
      reason: args.motifActe,
    });

    return bienId;
  },
});
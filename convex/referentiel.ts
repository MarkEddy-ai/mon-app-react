import { ConvexError, v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internalMutation, mutation, query } from "./_generated/server";
import { logAuditEvent } from "./lib/audit";
import { requireNationalReadAccess, requireSuperAdmin } from "./lib/rbac";

export const listUnites = query({
  args: {
    onlyActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireNationalReadAccess(ctx);
    const unites = args.onlyActive
      ? await ctx.db
          .query("unites")
          .withIndex("by_active", (q) => q.eq("isActive", true))
          .collect()
      : await ctx.db.query("unites").collect();

    return unites.sort((a, b) => a.nomUnite.localeCompare(b.nomUnite, "fr"));
  },
});

export const listPorts = query({
  args: {
    uniteId: v.optional(v.id("unites")),
    onlyActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireNationalReadAccess(ctx);
    const ports = args.uniteId
      ? await ctx.db
          .query("ports")
          .withIndex("by_uniteId", (q) => q.eq("uniteId", args.uniteId!))
          .collect()
      : await ctx.db.query("ports").collect();

    const filtered = args.onlyActive
      ? ports.filter((port) => port.isActive)
      : ports;

    return filtered.sort((a, b) => a.nomPort.localeCompare(b.nomPort, "fr"));
  },
});

export const upsertUnite = mutation({
  args: {
    codeUnite: v.string(),
    nomUnite: v.string(),
    region: v.optional(v.string()),
    wilayaSiege: v.optional(v.string()),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const actor = await requireSuperAdmin(ctx);
    const codeUnite = args.codeUnite.trim().toUpperCase();
    const now = Date.now();

    const existing = await ctx.db
      .query("unites")
      .withIndex("by_codeUnite", (q) => q.eq("codeUnite", codeUnite))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        nomUnite: args.nomUnite.trim(),
        region: args.region?.trim(),
        wilayaSiege: args.wilayaSiege?.trim(),
        isActive: args.isActive ?? existing.isActive,
        updatedAt: now,
      });

      await logAuditEvent(ctx, {
        actor,
        uniteId: existing._id,
        action: "UNITE_UPDATED",
        entityTable: "unites",
        entityId: existing._id,
        before: existing,
        after: { codeUnite, nomUnite: args.nomUnite.trim() },
      });

      return existing._id;
    }

    const uniteId = await ctx.db.insert("unites", {
      codeUnite,
      nomUnite: args.nomUnite.trim(),
      region: args.region?.trim(),
      wilayaSiege: args.wilayaSiege?.trim(),
      isActive: args.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    });

    await logAuditEvent(ctx, {
      actor,
      uniteId,
      action: "UNITE_CREATED",
      entityTable: "unites",
      entityId: uniteId,
      after: { codeUnite, nomUnite: args.nomUnite.trim() },
    });

    return uniteId;
  },
});

export const upsertPort = mutation({
  args: {
    codePort: v.string(),
    nomPort: v.string(),
    uniteId: v.id("unites"),
    wilaya: v.string(),
    prefixeMaritime: v.optional(v.string()),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const actor = await requireSuperAdmin(ctx);
    const unite = await ctx.db.get(args.uniteId);
    if (!unite) {
      throw new ConvexError("Unité introuvable pour le rattachement du port.");
    }

    const codePort = args.codePort.trim().toUpperCase();
    const now = Date.now();

    const existing = await ctx.db
      .query("ports")
      .withIndex("by_codePort", (q) => q.eq("codePort", codePort))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        nomPort: args.nomPort.trim(),
        uniteId: args.uniteId,
        wilaya: args.wilaya.trim(),
        prefixeMaritime: args.prefixeMaritime?.trim().toUpperCase(),
        isActive: args.isActive ?? existing.isActive,
        updatedAt: now,
      });

      await logAuditEvent(ctx, {
        actor,
        portId: existing._id,
        uniteId: args.uniteId,
        action: "PORT_UPDATED",
        entityTable: "ports",
        entityId: existing._id,
        before: existing,
        after: { codePort, nomPort: args.nomPort.trim(), uniteId: args.uniteId },
      });

      return existing._id;
    }

    const portId = await ctx.db.insert("ports", {
      codePort,
      nomPort: args.nomPort.trim(),
      uniteId: args.uniteId,
      wilaya: args.wilaya.trim(),
      prefixeMaritime: args.prefixeMaritime?.trim().toUpperCase(),
      isActive: args.isActive ?? true,
      createdAt: now,
      updatedAt: now,
    });

    await logAuditEvent(ctx, {
      actor,
      portId,
      uniteId: args.uniteId,
      action: "PORT_CREATED",
      entityTable: "ports",
      entityId: portId,
      after: { codePort, nomPort: args.nomPort.trim(), uniteId: args.uniteId },
    });

    return portId;
  },
});

export const seedReferentielBatch = internalMutation({
  args: {
    unites: v.array(
      v.object({
        codeUnite: v.string(),
        nomUnite: v.string(),
        region: v.optional(v.string()),
        wilayaSiege: v.optional(v.string()),
      })
    ),
    ports: v.array(
      v.object({
        codePort: v.string(),
        nomPort: v.string(),
        codeUnite: v.string(),
        wilaya: v.string(),
        prefixeMaritime: v.optional(v.string()),
      })
    ),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const uniteMap = new Map<string, Id<"unites">>();
    let unitesCreated = 0;
    let unitesUpdated = 0;
    let portsCreated = 0;
    let portsUpdated = 0;

    for (const u of args.unites) {
      const codeUnite = u.codeUnite.trim().toUpperCase();
      const existing = await ctx.db
        .query("unites")
        .withIndex("by_codeUnite", (q) => q.eq("codeUnite", codeUnite))
        .unique();

      if (existing) {
        await ctx.db.patch(existing._id, {
          nomUnite: u.nomUnite.trim(),
          region: u.region?.trim(),
          wilayaSiege: u.wilayaSiege?.trim(),
          updatedAt: now,
        });
        uniteMap.set(codeUnite, existing._id);
        unitesUpdated += 1;
      } else {
        const id = await ctx.db.insert("unites", {
          codeUnite,
          nomUnite: u.nomUnite.trim(),
          region: u.region?.trim(),
          wilayaSiege: u.wilayaSiege?.trim(),
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });
        uniteMap.set(codeUnite, id);
        unitesCreated += 1;
      }
    }

    for (const p of args.ports) {
      const codeUnite = p.codeUnite.trim().toUpperCase();
      let uniteId = uniteMap.get(codeUnite);

      if (!uniteId) {
        const dbUnite = await ctx.db
          .query("unites")
          .withIndex("by_codeUnite", (q) => q.eq("codeUnite", codeUnite))
          .unique();
        if (!dbUnite) {
          throw new ConvexError(
            `Impossible d'importer le port ${p.codePort} : unité ${codeUnite} introuvable.`
          );
        }
        uniteId = dbUnite._id;
        uniteMap.set(codeUnite, uniteId);
      }

      const codePort = p.codePort.trim().toUpperCase();
      const existing = await ctx.db
        .query("ports")
        .withIndex("by_codePort", (q) => q.eq("codePort", codePort))
        .unique();

      if (existing) {
        await ctx.db.patch(existing._id, {
          nomPort: p.nomPort.trim(),
          uniteId,
          wilaya: p.wilaya.trim(),
          prefixeMaritime: p.prefixeMaritime?.trim().toUpperCase(),
          updatedAt: now,
        });
        portsUpdated += 1;
      } else {
        await ctx.db.insert("ports", {
          codePort,
          nomPort: p.nomPort.trim(),
          uniteId,
          wilaya: p.wilaya.trim(),
          prefixeMaritime: p.prefixeMaritime?.trim().toUpperCase(),
          isActive: true,
          createdAt: now,
          updatedAt: now,
        });
        portsCreated += 1;
      }
    }

    return { unitesCreated, unitesUpdated, portsCreated, portsUpdated };
  },
});

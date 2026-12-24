import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

type AuthCtx = QueryCtx | MutationCtx;

export async function requireAuthenticatedProfile(
  ctx: AuthCtx
): Promise<Doc<"profiles">> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new ConvexError(
      "Accès refusé : veuillez vous connecter avec l'adresse et le mot de passe de votre poste."
    );
  }

  const profile = await ctx.db
    .query("profiles")
    .withIndex("by_authUserId", (q) => q.eq("authUserId", identity.subject))
    .unique();

  if (!profile || !profile.isActive) {
    throw new ConvexError(
      "Poste désactivé ou non habilité. Contactez la Direction Générale."
    );
  }

  return profile;
}

export async function requireNationalReadAccess(
  ctx: AuthCtx
): Promise<Doc<"profiles">> {
  return await requireAuthenticatedProfile(ctx);
}

export async function requirePortWriteAccess(
  ctx: MutationCtx,
  targetPortId: Id<"ports">,
  allowedPortRoles: Array<Doc<"profiles">["role"]> = [
    "CHEF_PORT",
    "AGENT_DOMAINE",
    "REGISSEUR_CAISSE",
  ]
): Promise<Doc<"profiles">> {
  const profile = await requireAuthenticatedProfile(ctx);

  if (profile.role === "AUDITEUR") {
    throw new ConvexError(
      "Action interdite : un compte Auditeur est strictement en lecture seule."
    );
  }

  if (profile.role === "SUPER_ADMIN") {
    return profile;
  }

  if (profile.niveauAcces === "PORT") {
    if (!allowedPortRoles.includes(profile.role)) {
      throw new ConvexError(
        `Action refusée : votre rôle (${profile.role}) ne permet pas cette opération.`
      );
    }

    if (!profile.portId || profile.portId !== targetPortId) {
      throw new ConvexError(
        "Modification interdite : vous avez un droit de regard sur les autres ports, mais vous ne pouvez créer, modifier ou supprimer que les données de votre propre port d'affectation."
      );
    }

    return profile;
  }

  throw new ConvexError(
    "Action refusée : les opérations de saisie et modification portuaires sont réservées au poste du port concerné."
  );
}

export async function requireSuperAdmin(
  ctx: AuthCtx
): Promise<Doc<"profiles">> {
  const profile = await requireAuthenticatedProfile(ctx);
  if (profile.role !== "SUPER_ADMIN") {
    throw new ConvexError(
      "Action réservée à l'administrateur système de la Direction Générale."
    );
  }
  return profile;
}

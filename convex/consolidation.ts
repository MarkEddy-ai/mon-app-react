import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import type { QueryCtx } from "./_generated/server";
import { logAuditEvent } from "./lib/audit";
import { requireNationalReadAccess, requirePortWriteAccess } from "./lib/rbac";
import { rubriqueInvestissement2027Validator } from "./schema";

const MAX_ROWS = 10_000;
const MAX_PORTS_PER_UNITE = 100;

const investissementsValidator = v.array(
  v.object({
    rubrique: rubriqueInvestissement2027Validator,
    budgetCentimes: v.number(),
    engageCentimes: v.number(),
    realiseCentimes: v.number(),
  }),
);

const RUBRIQUES_2027 = [
  { key: "elevateur" as const, label: "Élévateur" },
  { key: "grues" as const, label: "Grues" },
  { key: "quai_flottant" as const, label: "Quai flottant" },
  { key: "niches_electriques" as const, label: "Niches électriques" },
  { key: "plan_amarrage" as const, label: "Plan d’amarrage" },
];

type InvestmentLine = {
  rubrique:
    | "elevateur"
    | "grues"
    | "quai_flottant"
    | "niches_electriques"
    | "plan_amarrage";
  budgetCentimes: number;
  engageCentimes: number;
  realiseCentimes: number;
};

type Snapshot = Doc<"snapshotsConsolidation">;

function throwInvalid(message: string): never {
  throw new ConvexError(message);
}

function validateCentimes(value: number, label: string): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throwInvalid(`${label} doit être un entier sûr positif ou nul en centimes.`);
  }
  return value;
}

function addCentimes(left: number, right: number, label: string): number {
  const total = left + right;
  if (!Number.isSafeInteger(total)) {
    throwInvalid(`Le total ${label} dépasse la plage sûre des centimes.`);
  }
  return total;
}

function validateYearAndPeriod(annee: number, periode: string): void {
  if (!Number.isSafeInteger(annee) || annee < 1) {
    throwInvalid("L’année doit être un entier positif.");
  }
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periode) || Number(periode.slice(0, 4)) !== annee) {
    throwInvalid("La période doit respecter YYYY-MM et correspondre à l’année indiquée.");
  }
}

function normalizeInvestments(lines?: InvestmentLine[]): InvestmentLine[] {
  const sorted = [...(lines ?? [])].sort((left, right) =>
    left.rubrique.localeCompare(right.rubrique),
  );
  const seen = new Set<string>();
  for (const line of sorted) {
    if (seen.has(line.rubrique)) {
      throwInvalid(`La rubrique ${line.rubrique} ne peut apparaître qu’une fois par instantané.`);
    }
    seen.add(line.rubrique);
    validateCentimes(line.budgetCentimes, `Budget ${line.rubrique}`);
    validateCentimes(line.engageCentimes, `Engagement ${line.rubrique}`);
    validateCentimes(line.realiseCentimes, `Réalisé ${line.rubrique}`);
  }
  return sorted;
}

function sameSnapshotPayload(
  snapshot: Snapshot,
  values: {
    annee: number;
    periode: string;
    realiseCentimes: number;
    budgetCentimes: number;
    previsionClotureCentimes: number;
    source: string;
    motif: string;
    investissements2027: InvestmentLine[];
  },
): boolean {
  return (
    snapshot.annee === values.annee &&
    snapshot.periode === values.periode &&
    snapshot.realiseCentimes === values.realiseCentimes &&
    snapshot.budgetCentimes === values.budgetCentimes &&
    snapshot.previsionClotureCentimes === values.previsionClotureCentimes &&
    snapshot.source === values.source &&
    snapshot.motif === values.motif &&
    JSON.stringify(normalizeInvestments(snapshot.investissements2027)) ===
      JSON.stringify(values.investissements2027)
  );
}

async function readBounded<T>(
  rows: Promise<T[]>,
  label: string,
  maxRows = MAX_ROWS,
): Promise<T[]> {
  const result = await rows;
  if (result.length > maxRows) {
    throwInvalid(`Le périmètre ${label} dépasse la limite de lecture (${maxRows}).`);
  }
  return result;
}

function investmentRateBasisPoints(engaged: number, budget: number): number | null {
  if (budget === 0) return null;
  const rate = (BigInt(engaged) * 10_000n) / BigInt(budget);
  if (rate > BigInt(Number.MAX_SAFE_INTEGER)) {
    throwInvalid("Le taux d’engagement dépasse la plage numérique sûre.");
  }
  return Number(rate);
}

export const getConsolidationUnite = query({
  args: {
    uniteId: v.id("unites"),
    annee: v.number(),
  },
  returns: v.object({
    uniteId: v.id("unites"),
    uniteMonetaire: v.literal("CENTIMES"),
    annee: v.number(),
    nombrePorts: v.number(),
    portsAvecSnapshot: v.number(),
    realiseCentimes: v.union(v.number(), v.null()),
    budgetCentimes: v.union(v.number(), v.null()),
    previsionClotureCentimes: v.union(v.number(), v.null()),
    encaissementsCentimes: v.number(),
    creancesSainesCentimes: v.number(),
    creancesLitigieusesCentimes: v.number(),
    dossiersJuridiquesOuverts: v.number(),
    parPort: v.array(
      v.object({
        portId: v.id("ports"),
        codePort: v.string(),
        nomPort: v.string(),
        snapshotPeriode: v.union(v.string(), v.null()),
        realiseCentimes: v.union(v.number(), v.null()),
        budgetCentimes: v.union(v.number(), v.null()),
        previsionClotureCentimes: v.union(v.number(), v.null()),
        encaissementsCentimes: v.number(),
        creancesSainesCentimes: v.number(),
        creancesLitigieusesCentimes: v.number(),
        dossiersJuridiquesOuverts: v.number(),
      }),
    ),
  }),
  handler: async (ctx, args) => {
    await requireNationalReadAccess(ctx);
    if (!Number.isSafeInteger(args.annee) || args.annee < 1) {
      throwInvalid("L’année doit être un entier positif.");
    }
    const unite = await ctx.db.get("unites", args.uniteId);
    if (!unite) throwInvalid("Unité introuvable.");

    const ports = await readBounded(
      ctx.db
        .query("ports")
        .withIndex("by_uniteId", (q) => q.eq("uniteId", args.uniteId))
        .take(MAX_PORTS_PER_UNITE + 1),
      "des ports de l’unité",
      MAX_PORTS_PER_UNITE,
    );
    const [snapshots, factures, reglements, dossiers] = await Promise.all([
      readBounded(
        ctx.db
          .query("snapshotsConsolidation")
          .withIndex("by_unite_year_period", (q) =>
            q.eq("uniteId", args.uniteId).eq("annee", args.annee),
          )
          .order("desc")
          .take(MAX_ROWS + 1),
        "des instantanés de consolidation",
      ),
      readBounded(
        ctx.db
          .query("factures")
          .withIndex("by_unite_annee_trimestre", (q) => q.eq("uniteId", args.uniteId))
          .take(MAX_ROWS + 1),
        "des factures de l’unité",
      ),
      readBounded(
        ctx.db
          .query("reglements")
          .withIndex("by_unite_date", (q) =>
            q
              .eq("uniteId", args.uniteId)
              .gte("dateReglement", `${args.annee}-01-01`)
              .lt("dateReglement", `${args.annee + 1}-01-01`),
          )
          .take(MAX_ROWS + 1),
        "des règlements annuels de l’unité",
      ),
      readBounded(
        ctx.db
          .query("dossiersJuridiques")
          .withIndex("by_unite_updatedAt", (q) => q.eq("uniteId", args.uniteId))
          .take(MAX_ROWS + 1),
        "des dossiers juridiques de l’unité",
      ),
    ]);

    const portsById = new Map(ports.map((port) => [port._id, port]));
    const latestSnapshotByPort = new Map<Id<"ports">, Snapshot>();
    for (const snapshot of snapshots) {
      if (!latestSnapshotByPort.has(snapshot.portId)) {
        latestSnapshotByPort.set(snapshot.portId, snapshot);
      }
    }

    const byPort = new Map<
      Id<"ports">,
      {
        encaissementsCentimes: number;
        creancesSainesCentimes: number;
        creancesLitigieusesCentimes: number;
        dossiersJuridiquesOuverts: number;
      }
    >();
    for (const port of ports) {
      byPort.set(port._id, {
        encaissementsCentimes: 0,
        creancesSainesCentimes: 0,
        creancesLitigieusesCentimes: 0,
        dossiersJuridiquesOuverts: 0,
      });
    }

    for (const facture of factures) {
      if (
        facture.soldeRestantCentimes <= 0 ||
        facture.statutPaiement === "annule" ||
        facture.annuleParAvoirId
      ) {
        continue;
      }
      validateCentimes(facture.soldeRestantCentimes, "Le solde d’une facture");
      const aggregate = byPort.get(facture.portId);
      if (!aggregate) continue;
      const isHealthy = (facture.statutLitige ?? "SAINE") === "SAINE";
      if (isHealthy) {
        aggregate.creancesSainesCentimes = addCentimes(
          aggregate.creancesSainesCentimes,
          facture.soldeRestantCentimes,
          "des créances saines",
        );
      } else {
        aggregate.creancesLitigieusesCentimes = addCentimes(
          aggregate.creancesLitigieusesCentimes,
          facture.soldeRestantCentimes,
          "des créances litigieuses",
        );
      }
    }

    for (const reglement of reglements) {
      const aggregate = byPort.get(reglement.portId);
      if (!aggregate) continue;
      validateCentimes(reglement.montantVerseCentimes, "Le montant d’un règlement");
      const signedAmount = reglement.estContrePassation
        ? -reglement.montantVerseCentimes
        : reglement.montantVerseCentimes;
      const updated = aggregate.encaissementsCentimes + signedAmount;
      if (!Number.isSafeInteger(updated)) {
        throwInvalid("Le total des encaissements dépasse la plage sûre des centimes.");
      }
      aggregate.encaissementsCentimes = updated;
    }

    for (const dossier of dossiers) {
      if (dossier.statutDossier === "resolu" || dossier.statutDossier === "cloture") continue;
      const aggregate = byPort.get(dossier.portId);
      if (aggregate) aggregate.dossiersJuridiquesOuverts += 1;
    }

    let realiseTotal = 0;
    let budgetTotal = 0;
    let forecastTotal = 0;
    let snapshotCount = 0;
    let encaissementsTotal = 0;
    let creancesSainesTotal = 0;
    let creancesLitigieusesTotal = 0;
    let legalCasesTotal = 0;
    const parPort = ports.map((port) => {
      const snapshot = latestSnapshotByPort.get(port._id);
      const aggregate = byPort.get(port._id)!;
      if (snapshot) {
        validateCentimes(snapshot.realiseCentimes, "Le réalisé de l’instantané");
        validateCentimes(snapshot.budgetCentimes, "Le budget de l’instantané");
        validateCentimes(snapshot.previsionClotureCentimes, "La prévision de clôture");
        realiseTotal = addCentimes(realiseTotal, snapshot.realiseCentimes, "du réalisé");
        budgetTotal = addCentimes(budgetTotal, snapshot.budgetCentimes, "du budget");
        forecastTotal = addCentimes(
          forecastTotal,
          snapshot.previsionClotureCentimes,
          "des prévisions de clôture",
        );
        snapshotCount += 1;
      }
      encaissementsTotal = addCentimes(
        encaissementsTotal,
        aggregate.encaissementsCentimes,
        "des encaissements",
      );
      creancesSainesTotal = addCentimes(
        creancesSainesTotal,
        aggregate.creancesSainesCentimes,
        "des créances saines",
      );
      creancesLitigieusesTotal = addCentimes(
        creancesLitigieusesTotal,
        aggregate.creancesLitigieusesCentimes,
        "des créances litigieuses",
      );
      legalCasesTotal += aggregate.dossiersJuridiquesOuverts;
      return {
        portId: port._id,
        codePort: port.codePort,
        nomPort: port.nomPort,
        snapshotPeriode: snapshot?.periode ?? null,
        realiseCentimes: snapshot?.realiseCentimes ?? null,
        budgetCentimes: snapshot?.budgetCentimes ?? null,
        previsionClotureCentimes: snapshot?.previsionClotureCentimes ?? null,
        ...aggregate,
      };
    });

    return {
      uniteId: unite._id,
      uniteMonetaire: "CENTIMES" as const,
      annee: args.annee,
      nombrePorts: ports.length,
      portsAvecSnapshot: snapshotCount,
      realiseCentimes: snapshotCount ? realiseTotal : null,
      budgetCentimes: snapshotCount ? budgetTotal : null,
      previsionClotureCentimes: snapshotCount ? forecastTotal : null,
      encaissementsCentimes: encaissementsTotal,
      creancesSainesCentimes: creancesSainesTotal,
      creancesLitigieusesCentimes: creancesLitigieusesTotal,
      dossiersJuridiquesOuverts: legalCasesTotal,
      parPort,
    };
  },
});

export const getProgrammeInvestissement2027 = query({
  args: {
    uniteId: v.optional(v.id("unites")),
    portId: v.optional(v.id("ports")),
  },
  returns: v.object({
    annee: v.literal(2027),
    uniteMonetaire: v.literal("CENTIMES"),
    nombrePorts: v.number(),
    parRubrique: v.array(
      v.object({
        rubrique: rubriqueInvestissement2027Validator,
        libelle: v.string(),
        budgetCentimes: v.number(),
        engageCentimes: v.number(),
        realiseCentimes: v.number(),
        tauxEngagementBasisPoints: v.union(v.number(), v.null()),
        portsRenseignes: v.number(),
      }),
    ),
    parPort: v.array(
      v.object({
        portId: v.id("ports"),
        codePort: v.string(),
        nomPort: v.string(),
        rubrique: rubriqueInvestissement2027Validator,
        budgetCentimes: v.union(v.number(), v.null()),
        engageCentimes: v.union(v.number(), v.null()),
        realiseCentimes: v.union(v.number(), v.null()),
        tauxEngagementBasisPoints: v.union(v.number(), v.null()),
      }),
    ),
  }),
  handler: async (ctx, args) => {
    await requireNationalReadAccess(ctx);
    if (args.portId && args.uniteId) {
      const port = await ctx.db.get("ports", args.portId);
      if (!port || port.uniteId !== args.uniteId) {
        throwInvalid("Le port ne relève pas de l’unité demandée.");
      }
    }

    let ports: Doc<"ports">[];
    if (args.portId) {
      const port = await ctx.db.get("ports", args.portId);
      ports = port ? [port] : [];
    } else if (args.uniteId) {
      ports = await readBounded(
        ctx.db
          .query("ports")
          .withIndex("by_uniteId", (q) => q.eq("uniteId", args.uniteId!))
          .take(MAX_PORTS_PER_UNITE + 1),
        "des ports du programme",
        MAX_PORTS_PER_UNITE,
      );
    } else {
      ports = await readBounded(
        ctx.db.query("ports").withIndex("by_codePort").take(1000 + 1),
        "des ports du programme",
        1000,
      );
    }

    const snapshots = args.portId
      ? await readBounded(
          ctx.db
            .query("snapshotsConsolidation")
            .withIndex("by_port_year_period", (q) =>
              q.eq("portId", args.portId!).eq("annee", 2027),
            )
            .order("desc")
            .take(MAX_ROWS + 1),
          "des instantanés d’investissement 2027",
        )
      : args.uniteId
        ? await readBounded(
            ctx.db
              .query("snapshotsConsolidation")
              .withIndex("by_unite_year_period", (q) =>
                q.eq("uniteId", args.uniteId!).eq("annee", 2027),
              )
              .order("desc")
              .take(MAX_ROWS + 1),
            "des instantanés d’investissement 2027",
          )
        : await readBounded(
            ctx.db
              .query("snapshotsConsolidation")
              .withIndex("by_year_period", (q) => q.eq("annee", 2027))
              .order("desc")
              .take(MAX_ROWS + 1),
            "des instantanés d’investissement 2027",
          );

    const allowedPortIds = new Set(ports.map((port) => port._id));
    const latestSnapshot = new Map<Id<"ports">, Snapshot>();
    for (const snapshot of snapshots) {
      if (
        allowedPortIds.has(snapshot.portId) &&
        snapshot.investissements2027?.length &&
        !latestSnapshot.has(snapshot.portId)
      ) {
        latestSnapshot.set(snapshot.portId, snapshot);
      }
    }

    const portTotals = new Map<
      string,
      {
        budgetCentimes: number;
        engageCentimes: number;
        realiseCentimes: number;
        portsRenseignes: number;
      }
    >();
    const parPort = [];
    for (const port of ports) {
      const snapshot = latestSnapshot.get(port._id);
      const linesByKey = new Map(
        (snapshot?.investissements2027 ?? []).map((line) => [line.rubrique, line]),
      );
      for (const rubric of RUBRIQUES_2027) {
        const line = linesByKey.get(rubric.key);
        if (!line) {
          parPort.push({
            portId: port._id,
            codePort: port.codePort,
            nomPort: port.nomPort,
            rubrique: rubric.key,
            budgetCentimes: null,
            engageCentimes: null,
            realiseCentimes: null,
            tauxEngagementBasisPoints: null,
          });
          continue;
        }
        validateCentimes(line.budgetCentimes, `Budget ${rubric.key}`);
        validateCentimes(line.engageCentimes, `Engagement ${rubric.key}`);
        validateCentimes(line.realiseCentimes, `Réalisé ${rubric.key}`);
        const current = portTotals.get(rubric.key) ?? {
          budgetCentimes: 0,
          engageCentimes: 0,
          realiseCentimes: 0,
          portsRenseignes: 0,
        };
        current.budgetCentimes = addCentimes(
          current.budgetCentimes,
          line.budgetCentimes,
          `du budget ${rubric.key}`,
        );
        current.engageCentimes = addCentimes(
          current.engageCentimes,
          line.engageCentimes,
          `des engagements ${rubric.key}`,
        );
        current.realiseCentimes = addCentimes(
          current.realiseCentimes,
          line.realiseCentimes,
          `du réalisé ${rubric.key}`,
        );
        current.portsRenseignes += 1;
        portTotals.set(rubric.key, current);
        parPort.push({
          portId: port._id,
          codePort: port.codePort,
          nomPort: port.nomPort,
          rubrique: rubric.key,
          budgetCentimes: line.budgetCentimes,
          engageCentimes: line.engageCentimes,
          realiseCentimes: line.realiseCentimes,
          tauxEngagementBasisPoints: investmentRateBasisPoints(
            line.engageCentimes,
            line.budgetCentimes,
          ),
        });
      }
    }

    return {
      annee: 2027 as const,
      uniteMonetaire: "CENTIMES" as const,
      nombrePorts: ports.length,
      parRubrique: RUBRIQUES_2027.map((rubric) => {
        const totals = portTotals.get(rubric.key) ?? {
          budgetCentimes: 0,
          engageCentimes: 0,
          realiseCentimes: 0,
          portsRenseignes: 0,
        };
        return {
          rubrique: rubric.key,
          libelle: rubric.label,
          ...totals,
          tauxEngagementBasisPoints: investmentRateBasisPoints(
            totals.engageCentimes,
            totals.budgetCentimes,
          ),
        };
      }),
      parPort,
    };
  },
});

export const enregistrerSnapshotConsolidation = mutation({
  args: {
    portId: v.id("ports"),
    annee: v.number(),
    periode: v.string(),
    realiseCentimes: v.number(),
    budgetCentimes: v.number(),
    previsionClotureCentimes: v.number(),
    source: v.string(),
    motif: v.string(),
    investissements2027: v.optional(investissementsValidator),
  },
  returns: v.id("snapshotsConsolidation"),
  handler: async (ctx, args) => {
    const actor = await requirePortWriteAccess(ctx, args.portId);
    const port = await ctx.db.get("ports", args.portId);
    if (!port) throwInvalid("Port introuvable.");
    validateYearAndPeriod(args.annee, args.periode);
    validateCentimes(args.realiseCentimes, "Le réalisé");
    validateCentimes(args.budgetCentimes, "Le budget");
    validateCentimes(args.previsionClotureCentimes, "La prévision de clôture");
    const source = args.source.trim();
    const motif = args.motif.trim();
    if (!source) throwInvalid("La source de l’instantané est obligatoire.");
    if (!motif) throwInvalid("Le motif de l’instantané est obligatoire.");
    const investissements2027 = normalizeInvestments(args.investissements2027);
    if (investissements2027.length && args.annee !== 2027) {
      throwInvalid("Les rubriques d’investissement ne peuvent être enregistrées que sur l’année 2027.");
    }

    const values = {
      annee: args.annee,
      periode: args.periode,
      realiseCentimes: args.realiseCentimes,
      budgetCentimes: args.budgetCentimes,
      previsionClotureCentimes: args.previsionClotureCentimes,
      source,
      motif,
      investissements2027,
    };
    const existing = await ctx.db
      .query("snapshotsConsolidation")
      .withIndex("by_port_period", (q) =>
        q.eq("portId", port._id).eq("periode", args.periode),
      )
      .unique();
    if (existing) {
      if (sameSnapshotPayload(existing, values)) return existing._id;
      throwInvalid("Un instantané existe déjà pour ce port et cette période avec un contenu différent.");
    }

    const snapshotId = await ctx.db.insert("snapshotsConsolidation", {
      uniteId: port.uniteId,
      portId: port._id,
      ...values,
      investissements2027:
        investissements2027.length > 0 ? investissements2027 : undefined,
      createdByProfileId: actor._id,
      createdAt: Date.now(),
    });
    await logAuditEvent(ctx, {
      actor,
      portId: port._id,
      uniteId: port.uniteId,
      action: "RECORD_CONSOLIDATION_SNAPSHOT",
      entityTable: "snapshotsConsolidation",
      entityId: String(snapshotId),
      after: {
        ...values,
        investissements2027: values.investissements2027,
      },
      reason: motif,
    });
    return snapshotId;
  },
});

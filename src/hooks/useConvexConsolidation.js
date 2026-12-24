import { useCallback } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

export function useConvexConsolidation({ uniteId, annee, enabled = true } = {}) {
  const args = enabled && uniteId
    ? { uniteId, annee }
    : "skip";
  const consolidation = useQuery(
    api.consolidation.getConsolidationUnite,
    args,
  );
  const programmeInvestissement = useQuery(
    api.consolidation.getProgrammeInvestissement2027,
    enabled && uniteId ? { uniteId } : "skip",
  );
  const saveSnapshot = useMutation(
    api.consolidation.enregistrerSnapshotConsolidation,
  );

  const enregistrerSnapshotConsolidation = useCallback(
    async (payload) => {
      try {
        return await saveSnapshot(payload);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Erreur inconnue.";
        throw new Error(`Impossible d’enregistrer l’instantané : ${message}`);
      }
    },
    [saveSnapshot],
  );

  return {
    consolidation,
    programmeInvestissement,
    isLoading:
      enabled &&
      Boolean(uniteId) &&
      (consolidation === undefined || programmeInvestissement === undefined),
    enregistrerSnapshotConsolidation,
  };
}

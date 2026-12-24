import { useCallback, useMemo } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

function describeError(error, action) {
  const message = error instanceof Error ? error.message : "Erreur inconnue.";
  return new Error(`${action} : ${message}`);
}

export function useConvexCreances({
  portId,
  uniteId,
  clientId,
  statutLitige,
  soldeMinCentimes,
  soldeMaxCentimes,
  enabled = true,
} = {}) {
  const listArgs = useMemo(
    () => ({
      portId: portId || undefined,
      uniteId: uniteId || undefined,
      clientId: clientId || undefined,
      statutLitige: statutLitige || undefined,
      soldeMinCentimes,
      soldeMaxCentimes,
      limit: 500,
    }),
    [
      portId,
      uniteId,
      clientId,
      statutLitige,
      soldeMinCentimes,
      soldeMaxCentimes,
    ],
  );

  const creances = useQuery(
    api.creances.listCreances,
    enabled && (portId || uniteId || clientId) ? listArgs : "skip",
  );
  const resume = useQuery(
    api.creances.getResumeCreancesUnite,
    enabled && uniteId
      ? { uniteId, portId: portId || undefined }
      : "skip",
  );

  const qualifierMutation = useMutation(api.creances.qualifierCreanceLitige);
  const relanceMutation = useMutation(
    api.creances.enregistrerRelanceOuEcheancier,
  );
  const lierDossierMutation = useMutation(api.creances.lierDossierJuridique);

  const qualifierCreanceLitige = useCallback(
    async (payload) => {
      try {
        return await qualifierMutation(payload);
      } catch (error) {
        throw describeError(error, "Impossible de qualifier la créance");
      }
    },
    [qualifierMutation],
  );

  const enregistrerRelanceOuEcheancier = useCallback(
    async (payload) => {
      try {
        return await relanceMutation(payload);
      } catch (error) {
        throw describeError(error, "Impossible d'enregistrer l'action de recouvrement");
      }
    },
    [relanceMutation],
  );

  const lierDossierJuridique = useCallback(
    async (payload) => {
      try {
        return await lierDossierMutation(payload);
      } catch (error) {
        throw describeError(error, "Impossible de lier le dossier juridique");
      }
    },
    [lierDossierMutation],
  );

  return {
    creances: creances || [],
    resume,
    isLoading:
      enabled &&
      (Boolean(portId || uniteId || clientId) && creances === undefined ||
        Boolean(uniteId) && resume === undefined),
    qualifierCreanceLitige,
    enregistrerRelanceOuEcheancier,
    lierDossierJuridique,
  };
}

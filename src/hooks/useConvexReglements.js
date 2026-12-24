import { useCallback, useMemo } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

function describeError(error, action) {
  const message = error instanceof Error ? error.message : "Erreur inconnue.";
  return new Error(`${action} : ${message}`);
}

export function useConvexReglements({
  portId,
  uniteId,
  clientId,
  factureId,
  annee,
  quitusAnnee,
} = {}) {
  const anneeQuitus = quitusAnnee ?? annee;
  const listArgs = useMemo(
    () => ({
      portId: portId || undefined,
      uniteId: uniteId || undefined,
      clientId: clientId || undefined,
      factureId: factureId || undefined,
      annee: annee || undefined,
      limit: 500,
    }),
    [portId, uniteId, clientId, factureId, annee],
  );

  const reglements = useQuery(
    api.reglements.listReglements,
    clientId ? listArgs : "skip",
  );
  const quitusClient = useQuery(
    api.reglements.getQuitusClient,
    clientId && anneeQuitus ? { clientId, annee: anneeQuitus } : "skip",
  );

  const enregistrerMutation = useMutation(api.reglements.enregistrerReglement);
  const contrePasserMutation = useMutation(api.reglements.contrePasserReglement);
  const delivrerQuitusMutation = useMutation(api.reglements.delivrerQuitus);

  const enregistrerReglement = useCallback(
    async (payload) => {
      try {
        return await enregistrerMutation(payload);
      } catch (error) {
        throw describeError(error, "Impossible d'enregistrer le règlement");
      }
    },
    [enregistrerMutation],
  );

  const contrePasserReglement = useCallback(
    async (payload) => {
      try {
        return await contrePasserMutation(payload);
      } catch (error) {
        throw describeError(error, "Impossible de contre-passer le règlement");
      }
    },
    [contrePasserMutation],
  );

  const delivrerQuitus = useCallback(
    async (payload) => {
      try {
        return await delivrerQuitusMutation(payload);
      } catch (error) {
        throw describeError(error, "Impossible de délivrer le quitus");
      }
    },
    [delivrerQuitusMutation],
  );

  return {
    reglements: reglements || [],
    quitusClient,
    isLoading:
      Boolean(clientId) &&
      (reglements === undefined ||
        (Boolean(anneeQuitus) && quitusClient === undefined)),
    enregistrerReglement,
    contrePasserReglement,
    delivrerQuitus,
  };
}

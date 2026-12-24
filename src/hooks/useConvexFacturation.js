import { useCallback, useMemo } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

function describeError(error, action) {
  const message = error instanceof Error ? error.message : "Erreur inconnue.";
  return new Error(`${action} : ${message}`);
}

export function useConvexFacturation({
  portId,
  uniteId,
  clientId,
  annee,
  trimestre,
  statutPaiement,
  source,
  selectedFactureId,
} = {}) {
  const listArgs = useMemo(
    () => ({
      portId: portId || undefined,
      uniteId: uniteId || undefined,
      clientId: clientId || undefined,
      annee: annee || undefined,
      trimestre: trimestre || undefined,
      statutPaiement: statutPaiement || undefined,
      source: source || undefined,
      limit: 500,
    }),
    [portId, uniteId, clientId, annee, trimestre, statutPaiement, source],
  );

  const factures = useQuery(api.facturation.listFactures, listArgs);
  const factureDetail = useQuery(
    api.facturation.getFactureDetail,
    selectedFactureId ? { factureId: selectedFactureId } : "skip",
  );

  const creerFactureMutation = useMutation(api.facturation.creerFacture);
  const mettreAJourFactureMutation = useMutation(
    api.facturation.mettreAJourFactureBrouillon,
  );
  const emettreAvoirMutation = useMutation(
    api.facturation.emettreAvoirAnnulation,
  );

  const creerFacture = useCallback(
    async (payload) => {
      try {
        return await creerFactureMutation(payload);
      } catch (error) {
        throw describeError(error, "Impossible de créer la facture");
      }
    },
    [creerFactureMutation],
  );

  const mettreAJourFactureBrouillon = useCallback(
    async (payload) => {
      try {
        return await mettreAJourFactureMutation(payload);
      } catch (error) {
        throw describeError(error, "Impossible de modifier la facture");
      }
    },
    [mettreAJourFactureMutation],
  );

  const emettreAvoirAnnulation = useCallback(
    async (payload) => {
      try {
        return await emettreAvoirMutation(payload);
      } catch (error) {
        throw describeError(error, "Impossible d'émettre l'avoir");
      }
    },
    [emettreAvoirMutation],
  );

  return {
    factures: factures || [],
    factureDetail,
    isLoading: factures === undefined ||
      (Boolean(selectedFactureId) && factureDetail === undefined),
    creerFacture,
    mettreAJourFactureBrouillon,
    emettreAvoirAnnulation,
  };
}

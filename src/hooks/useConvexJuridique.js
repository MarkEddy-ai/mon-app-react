import { useCallback, useMemo } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

function describeError(error, action) {
  const message = error instanceof Error ? error.message : "Erreur inconnue.";
  return new Error(`${action} : ${message}`);
}

export function useConvexJuridique({
  portId,
  uniteId,
  statutDossier,
  typeProcedure,
  search = "",
  limit = 200,
  dossierId,
  clientId,
  enabled = true,
} = {}) {
  const listArgs = useMemo(
    () => ({
      portId: portId || undefined,
      uniteId: uniteId || undefined,
      statutDossier: statutDossier || undefined,
      typeProcedure: typeProcedure || undefined,
      search: search.trim() || undefined,
      limit,
    }),
    [portId, uniteId, statutDossier, typeProcedure, search, limit],
  );

  const dossiers = useQuery(
    api.juridique.listDossiersJuridiques,
    enabled ? listArgs : "skip",
  );
  const detail = useQuery(
    api.juridique.getDossierDetail,
    dossierId ? { dossierId } : "skip",
  );
  const syntheseClient = useQuery(
    api.juridique.getSyntheseJuridiqueClient,
    clientId ? { clientId } : "skip",
  );

  const ouvrirDossierMutation = useMutation(api.juridique.ouvrirDossierJuridique);
  const ajouterActeMutation = useMutation(api.juridique.ajouterActeJuridique);
  const cloturerDossierMutation = useMutation(
    api.juridique.cloturerDossierJuridique,
  );
  const upsertPieceMutation = useMutation(api.juridique.upsertPieceConformite);

  const ouvrirDossierJuridique = useCallback(
    async (payload) => {
      try {
        return await ouvrirDossierMutation(payload);
      } catch (error) {
        throw describeError(error, "Impossible d'ouvrir le dossier juridique");
      }
    },
    [ouvrirDossierMutation],
  );

  const ajouterActeJuridique = useCallback(
    async (payload) => {
      try {
        return await ajouterActeMutation(payload);
      } catch (error) {
        throw describeError(error, "Impossible d'ajouter l'acte juridique");
      }
    },
    [ajouterActeMutation],
  );

  const cloturerDossierJuridique = useCallback(
    async (payload) => {
      try {
        return await cloturerDossierMutation(payload);
      } catch (error) {
        throw describeError(error, "Impossible de clôturer le dossier juridique");
      }
    },
    [cloturerDossierMutation],
  );

  const upsertPieceConformite = useCallback(
    async (payload) => {
      try {
        return await upsertPieceMutation(payload);
      } catch (error) {
        throw describeError(error, "Impossible de mettre à jour la pièce de conformité");
      }
    },
    [upsertPieceMutation],
  );

  return {
    dossiers: dossiers || [],
    detail,
    syntheseClient,
    isLoading:
      (enabled && dossiers === undefined) ||
      (Boolean(dossierId) && detail === undefined) ||
      (Boolean(clientId) && syntheseClient === undefined),
    ouvrirDossierJuridique,
    ajouterActeJuridique,
    cloturerDossierJuridique,
    upsertPieceConformite,
  };
}

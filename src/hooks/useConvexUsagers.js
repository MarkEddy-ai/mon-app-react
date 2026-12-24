import { useCallback, useMemo } from "react";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { createPortLookup, normalizePortCode } from "../lib/portCodes";

export function useConvexUsagers({
  activePort = "Direction",
  portId = undefined,
  uniteId = undefined,
  statutClient = undefined,
  search = "",
  includeArchived = false,
  enabled = true,
} = {}) {
  const { isLoading: isAuthLoading, isAuthenticated } = useConvexAuth();
  const canQuery = Boolean(enabled) && !isAuthLoading && isAuthenticated;

  const portsReferentiel = useQuery(
    api.referentiel.listPorts,
    canQuery
      ? {
          uniteId: uniteId || undefined,
          onlyActive: false,
        }
      : "skip"
  );

  const { portMapByCode, portMapById } = useMemo(() => {
    const { byKey, byId } = createPortLookup(portsReferentiel);
    return { portMapByCode: byKey, portMapById: byId };
  }, [portsReferentiel]);

  const resolvedPortId = useMemo(() => {
    if (portId) return portId;
    const norm = normalizePortCode(activePort);
    if (!norm || norm === "DIRECTION" || norm === "VUE GLOBALE") return undefined;
    return portMapByCode.get(norm)?._id;
  }, [portId, activePort, portMapByCode]);

  const usagersRows = useQuery(
    api.usagers.listUsagers,
    canQuery
      ? {
          portId: resolvedPortId,
          uniteId: uniteId || undefined,
          statutClient: statutClient || undefined,
          includeArchived,
          search: search?.trim() || undefined,
          limit: 500,
        }
      : "skip"
  );

  const biensRows = useQuery(
    api.usagers.listBiensDomaniaux,
    canQuery
      ? {
          portId: resolvedPortId,
          uniteId: uniteId || undefined,
          onlyActive: !includeArchived,
          search: search?.trim() || undefined,
        }
      : "skip"
  );

  const upsertUsagerMutation = useMutation(api.usagers.upsertUsager);
  const archiverUsagerMutation = useMutation(api.usagers.archiverUsager);
  const upsertBienDomanialMutation = useMutation(api.usagers.upsertBienDomanial);

  const resolvePortIdFromLabel = useCallback(
    (labelOrId) => {
      if (!labelOrId) return undefined;
      if (portMapById.has(labelOrId)) return labelOrId;
      return portMapByCode.get(normalizePortCode(labelOrId))?._id;
    },
    [portMapByCode, portMapById]
  );

  const clientsList = useMemo(() => {
    if (!Array.isArray(usagersRows)) return [];
    const biensParClient = new Map();

    if (Array.isArray(biensRows)) {
      for (const bien of biensRows) {
        const list = biensParClient.get(bien.clientId) || [];
        list.push({
          ...bien,
          id: bien._id,
          nom_bien: bien.nomBien,
          immatriculation: bien.immatriculation,
          type_activite: bien.typeActivite,
          type_contrat: bien.typeContrat,
          numero_contrat: bien.numeroContrat,
          longueur_m: bien.longueurM,
          largeur_m: bien.largeurM,
          surface_m2: bien.surfaceM2,
          type_date: bien.typeDateConstat,
          date_constat: bien.dateConstat,
          port_attache: portMapById.get(bien.portAttacheId)?.nomPort || bien.portCode || "",
          port_recensement: portMapById.get(bien.portId)?.nomPort || bien.portCode || "",
        });
        biensParClient.set(bien.clientId, list);
      }
    }

    return usagersRows.map((client) => ({
      ...client,
      id: client._id,
      code_client: client.codeClient,
      nom_proprietaire: client.nomProprietaire,
      nom_prenom: client.nomPrenom,
      registre_commerce: client.registreCommerce,
      statut_client: client.statutClient,
      type_occupation: client.typeOccupation,
      nom_bien_principal: client.nomBienPrincipal,
      port_attache: portMapById.get(client.portId)?.nomPort || client.portCode || activePort,
      embarcations: biensParClient.get(client._id) || [],
    }));
  }, [usagersRows, biensRows, portMapById, activePort]);

  const saveUsager = useCallback(
    async (payload) => {
      const targetPortId = payload.portId || resolvePortIdFromLabel(payload.portLabel || activePort);
      if (!targetPortId) throw new Error("Port cible introuvable (portId manquant).");
      return await upsertUsagerMutation({
        clientId: payload.clientId || undefined,
        portId: targetPortId,
        codeClient: payload.codeClient,
        nomProprietaire: payload.nomProprietaire,
        nomPrenom: payload.nomPrenom || undefined,
        nin: payload.nin || undefined,
        registreCommerce: payload.registreCommerce || undefined,
        telephone: payload.telephone || undefined,
        adresse: payload.adresse || undefined,
        statutClient: payload.statutClient || "actif",
        typeOccupation: payload.typeOccupation || undefined,
        nomBienPrincipal: payload.nomBienPrincipal || undefined,
        legacyId: payload.legacyId || undefined,
        importBatchId: payload.importBatchId || undefined,
        reason: payload.reason || undefined,
      });
    },
    [upsertUsagerMutation, resolvePortIdFromLabel, activePort]
  );

  const archiveUsager = useCallback(
    async ({ clientId, motif }) => archiverUsagerMutation({ clientId, motif }),
    [archiverUsagerMutation]
  );

  const saveBienDomanial = useCallback(
    async (payload) => {
      const targetPortId = payload.portId || resolvePortIdFromLabel(payload.portLabel || activePort);
      if (!targetPortId) throw new Error("Port du bien domanial introuvable.");
      const targetPortAttacheId =
        payload.portAttacheId || resolvePortIdFromLabel(payload.portAttacheLabel) || targetPortId;
      return await upsertBienDomanialMutation({
        bienId: payload.bienId || undefined,
        clientId: payload.clientId,
        portId: targetPortId,
        portAttacheId: targetPortAttacheId,
        categorie: payload.categorie || "flotte",
        nomBien: payload.nomBien,
        immatriculation: payload.immatriculation,
        prefixeMaritime: payload.prefixeMaritime || undefined,
        typeActivite: payload.typeActivite,
        typeContrat: payload.typeContrat || undefined,
        numeroContrat: payload.numeroContrat || undefined,
        longueurM: Number(payload.longueurM ?? 0),
        largeurM: Number(payload.largeurM ?? 0),
        surfaceM2: payload.surfaceM2 !== undefined ? Number(payload.surfaceM2) : undefined,
        typeDateConstat: payload.typeDateConstat || "entree_port",
        dateConstat: payload.dateConstat,
        pieceJointeR2Key: payload.pieceJointeR2Key || undefined,
        legacyId: payload.legacyId || undefined,
        motifActe: payload.motifActe || undefined,
      });
    },
    [upsertBienDomanialMutation, resolvePortIdFromLabel, activePort]
  );

  return {
    portsReferentiel: portsReferentiel || [],
    resolvedPortId,
    resolvePortIdFromLabel,
    clientsList,
    biensList: biensRows || [],
    isLoading: portsReferentiel === undefined || usagersRows === undefined || biensRows === undefined,
    saveUsager,
    archiveUsager,
    saveBienDomanial,
  };
}

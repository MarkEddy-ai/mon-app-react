import React, { useMemo, useState } from "react";
import { useConvexJuridique } from "../hooks/useConvexJuridique";
import { useConvexUsagers } from "../hooks/useConvexUsagers";
import {
  DossierCreateForm,
  DossierDetailSection,
  JURIDIQUE_STATUTS,
} from "./Module6JuridiqueSections";

export default function Module6Juridique({
  activePort = "Direction",
  canEdit = false,
}) {
  const [statutDossier, setStatutDossier] = useState("");
  const [search, setSearch] = useState("");
  const [dossierId, setDossierId] = useState("");
  const [clientId, setClientId] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const {
    clientsList,
    portsReferentiel,
    resolvedPortId,
    isLoading: clientsLoading,
  } = useConvexUsagers({ activePort });
  const portIsResolved =
    activePort === "Direction" || activePort === "Vue Globale" || Boolean(resolvedPortId);
  const {
    dossiers,
    detail,
    syntheseClient,
    isLoading,
    ouvrirDossierJuridique,
    ajouterActeJuridique,
    cloturerDossierJuridique,
  } = useConvexJuridique({
    portId: resolvedPortId,
    statutDossier: statutDossier || undefined,
    search,
    dossierId: dossierId || undefined,
    clientId: clientId || undefined,
    enabled: portIsResolved,
  });

  const clientsById = useMemo(
    () => new Map(clientsList.map((client) => [client._id, client])),
    [clientsList],
  );

  const perform = async (action, label) => {
    setPending(label);
    setError("");
    setNotice("");
    try {
      const result = await action();
      setNotice(label === "ouvrir" ? "Dossier juridique ouvert." : "Modification enregistrée.");
      return result;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Une erreur inattendue est survenue.");
      throw caught;
    } finally {
      setPending("");
    }
  };

  const handleCreate = async (payload) => {
    const id = await perform(() => ouvrirDossierJuridique(payload), "ouvrir");
    if (id) {
      setDossierId(id);
      setClientId(payload.clientId);
    }
  };

  const handleAddAct = (payload) =>
    perform(() => ajouterActeJuridique(payload), "acte");

  const handleClose = (payload) =>
    perform(() => cloturerDossierJuridique(payload), "clôture");

  const selectDossier = (dossier) => {
    setDossierId(dossier._id);
    setClientId(dossier.clientId);
    setError("");
    setNotice("");
  };

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-white">Module 6 — Juridique & Contentieux</h2>
          <p className="mt-1 text-xs text-slate-400">
            Dossiers, actes motivés, échéances et pièces de conformité · {activePort}
          </p>
        </div>
        {canEdit && !resolvedPortId && activePort !== "Direction" && (
          <span role="status" className="text-xs text-amber-300">Port non résolu : écriture indisponible.</span>
        )}
      </header>

      {error && <p role="alert" className="rounded-lg border border-red-900 bg-red-950/50 p-3 text-xs text-red-200">{error}</p>}
      {notice && <p role="status" className="rounded-lg border border-emerald-900 bg-emerald-950/50 p-3 text-xs text-emerald-200">{notice}</p>}

      {canEdit && resolvedPortId && (
        <DossierCreateForm
          clients={clientsList}
          disabled={pending === "ouvrir" || clientsLoading || !portIsResolved}
          onCreate={handleCreate}
        />
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(250px,0.8fr)_minmax(0,1.6fr)]">
        <section className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-300">Dossiers juridiques</h3>
          <label className="block text-xs text-slate-300">
            Rechercher référence / motif
            <input value={search} onChange={(event) => setSearch(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white" />
          </label>
          <label className="block text-xs text-slate-300">
            Statut
            <select value={statutDossier} onChange={(event) => setStatutDossier(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white">
              <option value="">Tous les statuts</option>
              {Object.entries(JURIDIQUE_STATUTS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {!portIsResolved ? (
            <p className="text-xs text-amber-300">Référentiel portuaire en cours de résolution.</p>
          ) : isLoading ? (
            <p role="status" className="text-xs text-slate-400">Chargement des dossiers…</p>
          ) : dossiers.length === 0 ? (
            <p className="text-xs text-slate-400">Aucun dossier pour ces filtres.</p>
          ) : (
            <ul className="max-h-[32rem] space-y-2 overflow-y-auto">
              {dossiers.map((dossier) => {
                const client = clientsById.get(dossier.clientId);
                return (
                  <li key={dossier._id}>
                    <button
                      type="button"
                      aria-pressed={dossierId === dossier._id}
                      onClick={() => selectDossier(dossier)}
                      className={`w-full rounded-lg border p-3 text-left transition ${
                        dossierId === dossier._id ? "border-cyan-700 bg-cyan-950/30" : "border-slate-800 bg-slate-900 hover:border-slate-600"
                      }`}
                    >
                      <span className="block font-mono text-xs font-bold text-white">{dossier.referenceDossier}</span>
                      <span className="mt-1 block text-[11px] text-slate-400">{client?.nomProprietaire || "Client"} · {JURIDIQUE_STATUTS[dossier.statutDossier] || dossier.statutDossier}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {portsReferentiel?.length === 0 && <p className="text-[11px] text-amber-300">Aucun port actif dans le référentiel.</p>}
        </section>

        <div className="space-y-4">
          {dossierId && detail === undefined ? (
            <p role="status" className="rounded-xl border border-slate-800 p-5 text-sm text-slate-400">Chargement du dossier…</p>
          ) : (
            <DossierDetailSection
              detail={detail}
              clientName={clientsById.get(clientId)?.nomProprietaire || "Client"}
              synthese={syntheseClient}
              canEdit={canEdit && Boolean(resolvedPortId)}
              disabled={Boolean(pending)}
              onAddAct={handleAddAct}
              onClose={handleClose}
            />
          )}
          {clientId && syntheseClient && (
            <p className="rounded-lg border border-slate-800 p-3 text-xs text-slate-400">
              Synthèse client : {syntheseClient.statutJuridique || "aucun statut juridique"} · blocage facturation {syntheseClient.bloqueFacturation ? "actif" : "inactif"} · blocage exploitation {syntheseClient.bloqueExploitation ? "actif" : "inactif"}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

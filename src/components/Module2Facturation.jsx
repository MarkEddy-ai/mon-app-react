import React, { useMemo, useState } from "react";
import { useConvexFacturation } from "../hooks/useConvexFacturation";
import { useConvexUsagers } from "../hooks/useConvexUsagers";

const TRIMESTRES = [
  { value: 1, label: "TRM 1" },
  { value: 2, label: "TRM 2" },
  { value: 3, label: "TRM 3" },
  { value: 4, label: "TRM 4" },
];

function createInitialForm() {
  const now = new Date();
  return {
    clientId: "",
    bienId: "",
    immatriculation: "",
    trimestre: Math.ceil((now.getMonth() + 1) / 3),
    annee: now.getFullYear(),
    dateFacturation: now.toISOString().slice(0, 10),
    montantDzd: "",
  };
}

function formatMontant(centimes) {
  return `${new Intl.NumberFormat("fr-DZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format((centimes || 0) / 100)} DA`;
}

function formatStatut(statut) {
  const labels = {
    a_jour: "Soldée",
    impaye: "Impayée",
    partiellement_paye: "Partiellement payée",
    annule: "Annulée",
  };
  return labels[statut] || statut?.replaceAll("_", " ") || "Inconnu";
}

function isFactureAnnulee(facture) {
  return facture.statutPaiement === "annule" || Boolean(facture.annuleParAvoirId);
}

export default function Module2Facturation({ activePort = "Direction", canEdit = false }) {
  const [selectedFactureId, setSelectedFactureId] = useState(null);
  const [searchClient, setSearchClient] = useState("");
  const [form, setForm] = useState(createInitialForm);
  const [annulationFacture, setAnnulationFacture] = useState(null);
  const [motifAnnulation, setMotifAnnulation] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const {
    clientsList,
    resolvedPortId,
    isLoading: isLoadingClients,
  } = useConvexUsagers({ activePort });
  const {
    factures,
    factureDetail,
    isLoading: isLoadingFactures,
    creerFacture,
    mettreAJourFactureBrouillon,
    emettreAvoirAnnulation,
  } = useConvexFacturation({
    portId: resolvedPortId,
    selectedFactureId,
  });

  const selectedClient = useMemo(
    () => clientsList.find((client) => client._id === form.clientId),
    [clientsList, form.clientId],
  );
  const biensClient = selectedClient?.embarcations || [];
  const selectedFacture = factures.find((facture) => facture._id === selectedFactureId);
  const suggestionsClients = useMemo(() => {
    const query = searchClient.trim().toLocaleLowerCase("fr");
    if (!query || selectedFactureId) return [];
    return clientsList
      .filter((client) => {
        const searchable = [
          client.codeClient,
          client.nomProprietaire,
          client.nomPrenom,
          ...client.embarcations.flatMap((bien) => [
            bien.nomBien,
            bien.immatriculation,
          ]),
        ];
        return searchable.some((value) =>
          value?.toLocaleLowerCase("fr").includes(query),
        );
      })
      .slice(0, 6);
  }, [clientsList, searchClient, selectedFactureId]);

  const handleSelectClient = (client) => {
    setForm((current) => ({
      ...current,
      clientId: client._id,
      bienId: "",
      immatriculation: "",
    }));
    setSearchClient("");
    setErrorMessage("");
  };

  const handleLoadFacture = (facture) => {
    setSelectedFactureId(facture._id);
    setForm({
      clientId: facture.clientId,
      bienId: facture.bienId || "",
      immatriculation: facture.immatriculation || "",
      trimestre: facture.trimestre,
      annee: facture.annee,
      dateFacturation: facture.dateFacturation,
      montantDzd: String(facture.montantFactureCentimes / 100),
    });
    setErrorMessage("");
    setSuccessMessage("");
  };

  const handleReset = () => {
    setSelectedFactureId(null);
    setForm(createInitialForm());
    setSearchClient("");
    setErrorMessage("");
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    if (!canEdit) {
      setErrorMessage("Action refusée : profil en consultation seule.");
      return;
    }

    const amountDzd = Number(form.montantDzd);
    const montantFactureCentimes = Math.round(amountDzd * 100);
    if (
      !Number.isFinite(amountDzd) ||
      !Number.isSafeInteger(montantFactureCentimes) ||
      montantFactureCentimes < 0
    ) {
      setErrorMessage("Saisissez un montant valide en DZD.");
      return;
    }
    if (!form.dateFacturation) {
      setErrorMessage("La date de facturation est obligatoire.");
      return;
    }

    setIsSaving(true);
    try {
      if (selectedFactureId && selectedFacture) {
        await mettreAJourFactureBrouillon({
          portId: selectedFacture.portId,
          factureId: selectedFactureId,
          montantFactureCentimes,
          dateFacturation: form.dateFacturation,
          bienId: form.bienId || null,
        });
        setSuccessMessage("Facture brouillon mise à jour.");
      } else {
        if (!selectedClient?.portId) {
          throw new Error("Sélectionnez un usager rattaché à un port.");
        }
        await creerFacture({
          portId: selectedClient.portId,
          clientId: selectedClient._id,
          bienId: form.bienId || undefined,
          immatriculation: form.immatriculation.trim() || undefined,
          source: "domanial",
          trimestre: Number(form.trimestre),
          annee: Number(form.annee),
          dateFacturation: form.dateFacturation,
          montantFactureCentimes,
        });
        setSuccessMessage("Nouvelle facture créée.");
      }
      handleReset();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Erreur inattendue.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleEmitAvoir = async (event) => {
    event.preventDefault();
    if (!annulationFacture || !motifAnnulation.trim()) return;
    setErrorMessage("");
    setSuccessMessage("");
    setIsSaving(true);
    try {
      await emettreAvoirAnnulation({
        portId: annulationFacture.portId,
        factureId: annulationFacture._id,
        motif: motifAnnulation.trim(),
      });
      setSuccessMessage(`Avoir d'annulation émis pour ${annulationFacture.numeroFacture}.`);
      setAnnulationFacture(null);
      setMotifAnnulation("");
      if (selectedFactureId === annulationFacture._id) handleReset();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Erreur inattendue.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-xl sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-base font-bold text-cyan-400">
              {selectedFactureId ? "Modifier une facture brouillon" : "Facturation domaniale"}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Port actif : {activePort}. Le numéro de facture est attribué par le serveur.
            </p>
          </div>
          {selectedFactureId && (
            <span className="rounded-lg border border-cyan-800 bg-cyan-950/50 px-3 py-2 font-mono text-xs text-cyan-200">
              {selectedFacture?.numeroFacture || "Chargement…"}
            </span>
          )}
        </div>

        {errorMessage && (
          <div role="alert" className="rounded-lg border border-red-800 bg-red-950/40 p-3 text-sm text-red-300">
            {errorMessage}
          </div>
        )}
        {successMessage && (
          <div role="status" className="rounded-lg border border-emerald-800 bg-emerald-950/40 p-3 text-sm text-emerald-300">
            {successMessage}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="relative">
              <label htmlFor="facture-client" className="mb-1 block text-xs font-semibold text-slate-300">
                Usager / client *
              </label>
              {selectedFactureId ? (
                <div className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-300">
                  {selectedClient?.codeClient || selectedFacture?.codeClient} —{" "}
                  {selectedClient?.nomProprietaire || selectedFacture?.client?.nomRaisonSociale}
                </div>
              ) : (
                <>
                  <input
                    id="facture-client"
                    value={searchClient}
                    onChange={(event) => setSearchClient(event.target.value)}
                    disabled={isLoadingClients}
                    placeholder="Rechercher par code, nom ou immatriculation…"
                    autoComplete="off"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-500"
                  />
                  {selectedClient && (
                    <p className="mt-1 text-xs text-cyan-300">
                      Sélectionné : {selectedClient.codeClient} — {selectedClient.nomProprietaire}
                    </p>
                  )}
                  {suggestionsClients.length > 0 && (
                    <div className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-slate-700 bg-slate-900 shadow-xl">
                      {suggestionsClients.map((client) => (
                        <button
                          key={client._id}
                          type="button"
                          onClick={() => handleSelectClient(client)}
                          className="flex w-full items-center justify-between gap-3 border-b border-slate-800 px-3 py-2.5 text-left text-xs hover:bg-slate-800"
                        >
                          <span className="font-semibold text-cyan-200">
                            {client.codeClient} — {client.nomProprietaire}
                          </span>
                          <span className="text-slate-400">
                            {client.embarcations[0]?.nomBien || ""}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            <div>
              <label htmlFor="facture-bien" className="mb-1 block text-xs font-semibold text-slate-300">
                Bien domanial
              </label>
              <select
                id="facture-bien"
                value={form.bienId}
                onChange={(event) => {
                  const bien = biensClient.find((item) => item._id === event.target.value);
                  setForm((current) => ({
                    ...current,
                    bienId: event.target.value,
                    immatriculation: bien?.immatriculation || "",
                  }));
                }}
                disabled={!selectedClient}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-500 disabled:opacity-50"
              >
                <option value="">Aucun bien associé</option>
                {biensClient.map((bien) => (
                  <option key={bien._id} value={bien._id}>
                    {bien.nomBien || "Bien"}{bien.immatriculation ? ` — ${bien.immatriculation}` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="facture-immatriculation" className="mb-1 block text-xs font-semibold text-slate-300">
                Immatriculation (facultative)
              </label>
              <input
                id="facture-immatriculation"
                value={form.immatriculation}
                onChange={(event) => setForm((current) => ({ ...current, immatriculation: event.target.value }))}
                disabled={Boolean(selectedFactureId)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 font-mono text-sm text-white outline-none focus:border-cyan-500 disabled:opacity-50"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="facture-trimestre" className="mb-1 block text-xs font-semibold text-slate-300">
                  Trimestre
                </label>
                <select
                  id="facture-trimestre"
                  value={form.trimestre}
                  onChange={(event) => setForm((current) => ({ ...current, trimestre: Number(event.target.value) }))}
                  disabled={Boolean(selectedFactureId)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white disabled:opacity-50"
                >
                  {TRIMESTRES.map((trimestre) => (
                    <option key={trimestre.value} value={trimestre.value}>{trimestre.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="facture-annee" className="mb-1 block text-xs font-semibold text-slate-300">
                  Année
                </label>
                <input
                  id="facture-annee"
                  type="number"
                  min="1"
                  value={form.annee}
                  onChange={(event) => setForm((current) => ({ ...current, annee: event.target.value }))}
                  disabled={Boolean(selectedFactureId)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white disabled:opacity-50"
                />
              </div>
            </div>

            <div>
              <label htmlFor="facture-date" className="mb-1 block text-xs font-semibold text-slate-300">
                Date de facturation *
              </label>
              <input
                id="facture-date"
                type="date"
                required
                value={form.dateFacturation}
                onChange={(event) => setForm((current) => ({ ...current, dateFacturation: event.target.value }))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label htmlFor="facture-montant" className="mb-1 block text-xs font-semibold text-slate-300">
                Montant (DZD) *
              </label>
              <input
                id="facture-montant"
                type="number"
                min="0"
                step="0.01"
                required
                value={form.montantDzd}
                onChange={(event) => setForm((current) => ({ ...current, montantDzd: event.target.value }))}
                className="w-full rounded-lg border border-cyan-700 bg-slate-950 px-3 py-2.5 font-mono text-sm font-bold text-cyan-200"
              />
              {form.montantDzd && Number.isFinite(Number(form.montantDzd)) && (
                <p className="mt-1 text-xs text-slate-400">
                  Enregistré en centimes : {Math.round(Number(form.montantDzd) * 100)}
                </p>
              )}
            </div>
          </div>

          {selectedFactureId && factureDetail && (
            <p className="text-xs text-slate-400">
              {factureDetail.prestations.length} prestation(s) liée(s) à cette facture.
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={!canEdit || isSaving || (selectedFactureId && !selectedFacture)}
              className="rounded-lg bg-cyan-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? "Enregistrement…" : selectedFactureId ? "Enregistrer les modifications" : "Créer la facture"}
            </button>
            {selectedFactureId && (
              <button
                type="button"
                onClick={handleReset}
                className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs text-slate-200 hover:bg-slate-700"
              >
                Nouvelle facture
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/70 p-4">
          <h3 className="text-sm font-bold text-slate-200">
            Factures ({factures.length}) — {activePort}
          </h3>
          {isLoadingFactures && <span className="text-xs text-slate-400">Chargement…</span>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-slate-950 text-slate-400">
              <tr>
                <th className="p-3">N° Facture</th>
                <th className="p-3">Client</th>
                <th className="p-3">Période</th>
                <th className="p-3">Date</th>
                <th className="p-3">Montant</th>
                <th className="p-3">Encaissé</th>
                <th className="p-3">Solde dû</th>
                <th className="p-3">Statut</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {factures.map((facture) => {
                const editable = facture.montantEncaisseCentimes === 0 && !isFactureAnnulee(facture);
                return (
                  <tr key={facture._id} className="hover:bg-slate-800/40">
                    <td className="whitespace-nowrap p-3 font-mono font-bold text-white">{facture.numeroFacture}</td>
                    <td className="p-3">
                      <span className="font-semibold text-cyan-300">{facture.client?.codeClient || facture.codeClient}</span>
                      <span className="ml-1 text-slate-400">{facture.client?.nomRaisonSociale || ""}</span>
                    </td>
                    <td className="whitespace-nowrap p-3">TRM {facture.trimestre} {facture.annee}</td>
                    <td className="whitespace-nowrap p-3 text-slate-400">{new Date(`${facture.dateFacturation}T00:00:00`).toLocaleDateString("fr-FR")}</td>
                    <td className="whitespace-nowrap p-3 font-mono">{formatMontant(facture.montantFactureCentimes)}</td>
                    <td className="whitespace-nowrap p-3 font-mono text-emerald-400">{formatMontant(facture.montantEncaisseCentimes)}</td>
                    <td className="whitespace-nowrap p-3 font-mono font-bold text-amber-300">{formatMontant(facture.soldeRestantCentimes)}</td>
                    <td className="whitespace-nowrap p-3">
                      <span className={`rounded border px-2 py-0.5 text-[10px] font-bold ${isFactureAnnulee(facture) ? "border-red-800 bg-red-950 text-red-300" : facture.statutPaiement === "a_jour" ? "border-emerald-800 bg-emerald-950 text-emerald-300" : "border-amber-800 bg-amber-950 text-amber-300"}`}>
                        {formatStatut(facture.statutPaiement)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap p-3 text-right">
                      <div className="flex justify-end gap-2">
                        {canEdit && editable && (
                          <button
                            type="button"
                            onClick={() => handleLoadFacture(facture)}
                            className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-cyan-200 hover:bg-slate-700"
                          >
                            Modifier
                          </button>
                        )}
                        {canEdit && !isFactureAnnulee(facture) && facture.montantFactureCentimes > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setAnnulationFacture(facture);
                              setMotifAnnulation("");
                            }}
                            className="rounded border border-red-800 bg-red-950/60 px-2.5 py-1 text-red-300 hover:bg-red-900"
                          >
                            Émettre un avoir
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!isLoadingFactures && factures.length === 0 && (
                <tr>
                  <td colSpan="9" className="p-8 text-center text-slate-400">Aucune facture pour ce périmètre.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {annulationFacture && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="avoir-title"
            onSubmit={handleEmitAvoir}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl"
          >
            <div>
              <h3 id="avoir-title" className="font-bold text-red-300">Émettre un avoir d'annulation</h3>
              <p className="mt-1 text-sm text-slate-400">
                La facture {annulationFacture.numeroFacture} sera conservée dans l'historique.
              </p>
            </div>
            <label htmlFor="motif-avoir" className="block text-xs font-semibold text-slate-300">
              Motif obligatoire
              <textarea
                id="motif-avoir"
                required
                minLength={1}
                value={motifAnnulation}
                onChange={(event) => setMotifAnnulation(event.target.value)}
                rows={4}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-sm text-white outline-none focus:border-red-500"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAnnulationFacture(null)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-200"
              >
                Retour
              </button>
              <button
                type="submit"
                disabled={!canEdit || isSaving || !motifAnnulation.trim()}
                className="rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-600 disabled:opacity-50"
              >
                {isSaving ? "Traitement…" : "Confirmer l'avoir"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

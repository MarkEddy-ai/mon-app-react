import React, { useState } from "react";

const champ =
  "mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20";

const libelleStatut = {
  enregistree: "Enregistrée",
  validee: "Validée",
  facturee: "Facturée",
  annulee: "Annulée",
};

function statutEffectif(prestation) {
  return prestation.statut || (prestation.factureId ? "facturee" : "enregistree");
}

export default function Module5PrestationsTable({
  prestations,
  filterOptions,
  formatDzd,
  canEdit,
  isLoading,
  pendingAction,
  onValider,
  onAnnuler,
}) {
  const [annulationId, setAnnulationId] = useState("");
  const [motifAnnulation, setMotifAnnulation] = useState("");

  const submitAnnulation = async (event, prestationId) => {
    event.preventDefault();
    const motif = motifAnnulation.trim();
    if (!motif) return;
    const result = await onAnnuler({ prestationId, motifAnnulation: motif });
    if (result) {
      setAnnulationId("");
      setMotifAnnulation("");
    }
  };

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/60">
      <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
        <caption className="sr-only">Liste des prestations et fluides</caption>
        <thead className="bg-slate-950/70 text-xs uppercase tracking-wide text-slate-400">
          <tr>
            {["Date", "Client / bien", "Service", "Quantité", "Montant", "Statut", "Actions"].map(
              (heading) => (
                <th key={heading} scope="col" className="px-4 py-3">
                  {heading}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/80">
          {isLoading ? (
            <tr>
              <td colSpan="7" className="px-4 py-8 text-center text-slate-400" role="status">
                Chargement des prestations…
              </td>
            </tr>
          ) : prestations.length === 0 ? (
            <tr>
              <td colSpan="7" className="px-4 py-8 text-center text-slate-400">
                Aucune prestation pour ces filtres.
              </td>
            </tr>
          ) : (
            prestations.map((prestation) => {
              const status = statutEffectif(prestation);
              const facturee = Boolean(prestation.factureId) || status === "facturee";
              const actionKey = `valider-${prestation._id}`;
              return (
                <React.Fragment key={prestation._id}>
                  <tr className="align-top text-slate-200">
                    <td className="whitespace-nowrap px-4 py-3 text-slate-300">
                      {prestation.datePrestation}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">
                        {prestation.client?.nomRaisonSociale || "Client indisponible"}
                      </p>
                      <p className="text-xs text-slate-400">
                        {prestation.client?.codeClient || ""}
                        {prestation.bien?.nomNavireOuLocal
                          ? ` · ${prestation.bien.nomNavireOuLocal}`
                          : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      {filterOptions.TYPES_SERVICE.find(
                        (option) => option.value === prestation.typeService,
                      )?.label || prestation.typeService}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {prestation.quantite} {prestation.unite}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold">
                      {formatDzd(prestation.montantTotalCentimes)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-bold text-slate-200">
                        {libelleStatut[status] || status}
                      </span>
                    </td>
                    <td className="min-w-44 space-y-2 px-4 py-3">
                      {canEdit && status === "enregistree" && !facturee && (
                        <button
                          type="button"
                          disabled={pendingAction === actionKey}
                          onClick={() => onValider({ prestationId: prestation._id })}
                          className="block rounded-lg border border-cyan-800 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-950/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:opacity-60"
                        >
                          Valider pour facturation
                        </button>
                      )}
                      {canEdit && !facturee && status !== "annulee" && (
                        <button
                          type="button"
                          onClick={() => {
                            setAnnulationId(
                              annulationId === prestation._id ? "" : prestation._id,
                            );
                            setMotifAnnulation("");
                          }}
                          className="block rounded-lg border border-red-900 px-3 py-1.5 text-xs font-bold text-red-200 hover:bg-red-950/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300"
                        >
                          Annuler
                        </button>
                      )}
                    </td>
                  </tr>
                  {annulationId === prestation._id && (
                    <tr>
                      <td colSpan="7" className="bg-slate-950/70 px-4 py-3">
                        <form
                          onSubmit={(event) => submitAnnulation(event, prestation._id)}
                          className="flex flex-col gap-2 sm:flex-row sm:items-end"
                        >
                          <label className="flex-1 text-xs font-semibold text-slate-300">
                            Motif d'annulation (obligatoire)
                            <input
                              className={champ}
                              value={motifAnnulation}
                              onChange={(event) =>
                                setMotifAnnulation(event.target.value)
                              }
                              required
                              autoFocus
                            />
                          </label>
                          <button
                            type="submit"
                            disabled={
                              !motifAnnulation.trim() ||
                              pendingAction === `annuler-${prestation._id}`
                            }
                            className="rounded-lg bg-red-700 px-4 py-2 text-xs font-bold text-white hover:bg-red-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300 disabled:opacity-60"
                          >
                            Confirmer l'annulation
                          </button>
                        </form>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

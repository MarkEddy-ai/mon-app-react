import React from "react";

export function formatMontant(centimes) {
  return `${new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format((centimes || 0) / 100)} DZD`;
}

function formatDate(date) {
  if (!date) return "—";
  const parsed = new Date(`${date.slice(0, 10)}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? date : parsed.toLocaleDateString("fr-FR");
}

export function QuitusPanel({
  annee,
  setAnnee,
  quitusClient,
  canEdit,
  isSaving,
  onDelivrer,
}) {
  const totalFacture = quitusClient?.totalFactureCentimes || 0;
  const soldeDu = quitusClient?.soldeDuCentimes || 0;
  const eligible = Boolean(quitusClient?.estEligible) && totalFacture > 0;

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2 text-right">
        <span className="block text-[10px] uppercase text-slate-400">Facturé {annee}</span>
        <span className="font-mono font-bold text-white">
          {quitusClient ? formatMontant(totalFacture) : "—"}
        </span>
      </div>
      <div className="rounded-xl border border-slate-800 bg-slate-950 px-4 py-2 text-right">
        <span className="block text-[10px] uppercase text-slate-400">Solde dû {annee}</span>
        <span className={`font-mono font-bold ${soldeDu > 0 ? "text-red-400" : "text-emerald-400"}`}>
          {quitusClient ? formatMontant(soldeDu) : "—"}
        </span>
      </div>
      <label className="text-xs text-slate-300">
        Année du quitus
        <input
          type="number"
          min="1"
          value={annee}
          onChange={(event) => setAnnee(event.target.value)}
          className="ml-2 w-24 rounded border border-slate-700 bg-slate-950 px-2 py-1.5 text-white"
        />
      </label>
      {eligible && canEdit && (
        <button
          type="button"
          onClick={onDelivrer}
          disabled={isSaving}
          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          {isSaving ? "Traitement…" : `Délivrer le quitus ${annee}`}
        </button>
      )}
      {quitusClient && !quitusClient.estEligible && (
        <p className="w-full text-xs text-amber-300" role="status">
          Quitus indisponible : {quitusClient.facturesEnSolde.length} facture(s) ont un solde exigible.
        </p>
      )}
    </div>
  );
}

export function ReglementForm({
  facture,
  form,
  setForm,
  canEdit,
  isSaving,
  onClose,
  onSubmit,
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-xl border-2 border-cyan-600 bg-slate-950 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <h3 className="text-sm font-bold text-cyan-300">
          Encaissement — {facture.numeroFacture}
        </h3>
        <span className="text-xs text-slate-400">
          Solde : {formatMontant(facture.soldeRestantCentimes)}
        </span>
      </div>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs text-slate-300">
          Montant versé (DZD) *
          <input
            type="number"
            min="0.01"
            step="0.01"
            required
            value={form.montantDzd}
            onChange={(event) => setForm((current) => ({ ...current, montantDzd: event.target.value }))}
            className="mt-1 w-full rounded border border-cyan-700 bg-slate-900 p-2 font-mono text-white"
          />
        </label>
        <label className="text-xs text-slate-300">
          Mode de règlement *
          <select
            value={form.modeReglement}
            onChange={(event) => setForm((current) => ({ ...current, modeReglement: event.target.value }))}
            className="mt-1 w-full rounded border border-slate-700 bg-slate-900 p-2 text-white"
          >
            <option value="espece">Espèces</option>
            <option value="cheque">Chèque</option>
            <option value="virement">Virement</option>
          </select>
        </label>
        <label className="text-xs text-slate-300">
          Date du versement *
          <input
            type="date"
            required
            value={form.dateReglement}
            onChange={(event) => setForm((current) => ({ ...current, dateReglement: event.target.value }))}
            className="mt-1 w-full rounded border border-slate-700 bg-slate-900 p-2 text-white"
          />
        </label>
        <label className="text-xs text-slate-300">
          {form.modeReglement === "espece" ? "N° pièce de caisse *" : "Référence bancaire *"}
          <input
            required
            value={form.modeReglement === "espece" ? form.numeroPiece : form.referencePaiement}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                [current.modeReglement === "espece" ? "numeroPiece" : "referencePaiement"]: event.target.value,
              }))
            }
            className="mt-1 w-full rounded border border-slate-700 bg-slate-900 p-2 text-white"
          />
        </label>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300">
          Fermer
        </button>
        <button type="submit" disabled={!canEdit || isSaving} className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50">
          {isSaving ? "Enregistrement…" : "Comptabiliser le règlement"}
        </button>
      </div>
    </form>
  );
}

export function FacturesTable({ factures, isLoading, canEdit, onEncaisser }) {
  return (
    <div className="space-y-2">
      <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400">
        Factures ({factures.length})
      </h3>
      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-left text-xs">
          <caption className="sr-only">Factures et soldes de l'usager sélectionné</caption>
          <thead className="bg-slate-950 text-slate-400">
            <tr>
              <th scope="col" className="p-3">N° Facture</th>
              <th scope="col" className="p-3">Période</th>
              <th scope="col" className="p-3">Date</th>
              <th scope="col" className="p-3">Montant</th>
              <th scope="col" className="p-3">Encaissé</th>
              <th scope="col" className="p-3">Solde</th>
              <th scope="col" className="p-3">Statut</th>
              <th scope="col" className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {factures.map((facture) => (
              <tr key={facture._id}>
                <td className="p-3 font-mono font-bold text-white">{facture.numeroFacture}</td>
                <td className="p-3">TRM {facture.trimestre} {facture.annee}</td>
                <td className="p-3 text-slate-400">{formatDate(facture.dateFacturation)}</td>
                <td className="p-3 font-mono">{formatMontant(facture.montantFactureCentimes)}</td>
                <td className="p-3 font-mono text-emerald-400">{formatMontant(facture.montantEncaisseCentimes)}</td>
                <td className="p-3 font-mono font-bold text-amber-300">{formatMontant(facture.soldeRestantCentimes)}</td>
                <td className="p-3 text-slate-300">{facture.statutPaiement}</td>
                <td className="p-3 text-right">
                  {canEdit && facture.soldeRestantCentimes > 0 && facture.statutPaiement !== "annule" && (
                    <button
                      type="button"
                      onClick={() => onEncaisser(facture)}
                      className="rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white hover:bg-emerald-600"
                    >
                      Encaisser
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {isLoading && <tr><td colSpan="8" className="p-5 text-center text-slate-400">Chargement des factures…</td></tr>}
            {!isLoading && factures.length === 0 && <tr><td colSpan="8" className="p-5 text-center text-slate-400">Aucune facture pour cet usager.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ReglementsTable({ reglements, isLoading }) {
  return (
    <div className="space-y-2 border-t border-slate-800 pt-4">
      <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
        Historique des règlements ({reglements.length})
      </h3>
      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-left text-xs">
          <caption className="sr-only">Historique des règlements de l'usager sélectionné</caption>
          <thead className="bg-slate-950 text-slate-400">
            <tr>
              <th scope="col" className="p-3">N° Reçu</th>
              <th scope="col" className="p-3">Facture</th>
              <th scope="col" className="p-3">Date</th>
              <th scope="col" className="p-3">Mode</th>
              <th scope="col" className="p-3">Référence</th>
              <th scope="col" className="p-3">Montant</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {reglements.map((reglement) => (
              <tr key={reglement._id}>
                <td className="p-3 font-mono text-white">{reglement.numeroRecu}</td>
                <td className="p-3">{reglement.numeroFacture || "—"}</td>
                <td className="p-3 text-slate-400">{formatDate(reglement.dateReglement)}</td>
                <td className="p-3 uppercase text-cyan-300">{reglement.modeReglement}</td>
                <td className="p-3 font-mono text-slate-300">{reglement.referencePaiement || "—"}</td>
                <td className={`p-3 font-mono font-bold ${reglement.estContrePassation ? "text-red-300" : "text-emerald-400"}`}>
                  {formatMontant(reglement.montantVerseCentimes)}
                  {reglement.estContrePassation ? " · contre-passation" : ""}
                </td>
              </tr>
            ))}
            {!isLoading && reglements.length === 0 && (
              <tr><td colSpan="6" className="p-5 text-center text-slate-400">Aucun règlement enregistré.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function QuitusHistory({ quitus, annee }) {
  if (quitus.length === 0) return null;
  return (
    <div className="border-t border-slate-800 pt-4">
      <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-300">
        Quitus délivrés pour {annee}
      </h3>
      <ul className="space-y-1 text-xs text-slate-400">
        {quitus.map((item) => (
          <li key={item._id}>
            <span className="font-mono text-cyan-300">{item.numeroQuitus}</span>
            {" · "}{formatDate(item.dateDelivrance)}
            {" · Solde figé : "}{formatMontant(item.soldeAuMomentCentimes)}
          </li>
        ))}
      </ul>
    </div>
  );
}

import React from "react";
import Module5PrestationForm from "./Module5PrestationForm";
import Module5PrestationsTable from "./Module5PrestationsTable";

const champ =
  "mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20";

export default function Module5Prestations({
  prestations,
  clientsList,
  filters,
  filterOptions,
  onFilterChange,
  indicateurs,
  formatDzd,
  canEdit,
  isLoading,
  pendingAction,
  onEnregistrer,
  onValider,
  onAnnuler,
  portId,
}) {
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Total prestations", indicateurs.total],
          ["Prêtes à facturer", indicateurs.aFacturer],
          ["Montant non facturé", formatDzd(indicateurs.totalNonFactureCentimes)],
        ].map(([label, value]) => (
          <article
            key={label}
            className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 shadow-lg shadow-black/10"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              {label}
            </p>
            <p className="mt-2 text-2xl font-black text-white">{value}</p>
          </article>
        ))}
      </div>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-semibold text-slate-300">
            Type de service
            <select
              className={champ}
              value={filters.typeService}
              onChange={(event) => onFilterChange.setTypeService(event.target.value)}
            >
              <option value="">Tous les services</option>
              {filterOptions.TYPES_SERVICE.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-300">
            Statut
            <select
              className={champ}
              value={filters.statut}
              onChange={(event) => onFilterChange.setStatut(event.target.value)}
            >
              <option value="">Tous les statuts</option>
              {filterOptions.STATUTS_PRESTATION.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 self-end rounded-lg border border-slate-700 px-3 py-2.5 text-sm text-slate-300 sm:col-span-2 lg:col-span-2">
            <input
              type="checkbox"
              checked={filters.nonFactureesSeulement}
              onChange={(event) =>
                onFilterChange.setNonFactureesSeulement(event.target.checked)
              }
              className="h-4 w-4 rounded border-slate-600 bg-slate-950 text-cyan-500 focus:ring-cyan-400"
            />
            Non facturées uniquement
          </label>
        </div>
      </section>

      {canEdit && (
        <Module5PrestationForm
          clientsList={clientsList}
          serviceOptions={filterOptions.TYPES_SERVICE}
          portId={portId}
          isSaving={pendingAction === "enregistrer-prestation"}
          onEnregistrer={onEnregistrer}
        />
      )}

      <Module5PrestationsTable
        prestations={prestations}
        filterOptions={filterOptions}
        formatDzd={formatDzd}
        canEdit={canEdit}
        isLoading={isLoading}
        pendingAction={pendingAction}
        onValider={onValider}
        onAnnuler={onAnnuler}
      />
    </div>
  );
}

import React, { useMemo, useState } from "react";

const champ =
  "mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20";

const TYPES_MUTATION = [
  { value: "entree_port", label: "Entrée au port" },
  { value: "sortie_definitive", label: "Sortie définitive" },
  { value: "cession_vente", label: "Cession / vente" },
  { value: "changement_poste", label: "Changement de poste" },
  { value: "changement_nom", label: "Changement de nom" },
];

const dateLocale = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

export default function Module5Mutations({
  mutations,
  clientsList,
  filtres,
  onFilterChange,
  canEdit,
  isLoading,
  pendingAction,
  onEnregistrer,
  portId,
}) {
  const [showForm, setShowForm] = useState(false);
  const [typeMutation, setTypeMutation] = useState("entree_port");
  const [dateEvenement, setDateEvenement] = useState(dateLocale);
  const [matriculeNavire, setMatriculeNavire] = useState("");
  const [clientId, setClientId] = useState("");
  const [codeClient, setCodeClient] = useState("");
  const [motifActe, setMotifActe] = useState("");
  const [formError, setFormError] = useState("");

  const clientsOptions = useMemo(
    () =>
      clientsList.map((client) => ({
        id: client._id || client.id,
        code: client.codeClient || client.code_client || "",
        nom: client.nomProprietaire || client.nom_proprietaire || "Client",
      })),
    [clientsList],
  );

  const submitMutation = async (event) => {
    event.preventDefault();
    setFormError("");
    if (!portId || !matriculeNavire.trim() || !codeClient.trim() || !motifActe.trim()) {
      setFormError("Renseignez le port, le matricule, le code client et le motif.");
      return;
    }
    const result = await onEnregistrer({
      portId,
      typeMutation,
      dateEvenement,
      matriculeNavire: matriculeNavire.trim(),
      clientId: clientId || undefined,
      codeClient: codeClient.trim(),
      motifActe: motifActe.trim(),
    });
    if (result) {
      setMatriculeNavire("");
      setClientId("");
      setCodeClient("");
      setMotifActe("");
      setDateEvenement(dateLocale());
      setShowForm(false);
    }
  };

  const orderedMutations = useMemo(
    () =>
      [...mutations].sort(
        (a, b) =>
          b.dateEvenement.localeCompare(a.dateEvenement) || b.createdAt - a.createdAt,
      ),
    [mutations],
  );

  return (
    <div className="space-y-5">
      {canEdit && (
        <div>
          <button
            type="button"
            aria-expanded={showForm}
            aria-controls="nouvelle-mutation"
            onClick={() => {
              setShowForm((value) => !value);
              setFormError("");
            }}
            className="rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-black text-slate-950 transition hover:bg-cyan-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            {showForm ? "Fermer le formulaire" : "+ Enregistrer une mutation"}
          </button>
          {showForm && (
            <form
              id="nouvelle-mutation"
              onSubmit={submitMutation}
              className="mt-4 rounded-2xl border border-cyan-900/70 bg-slate-900/80 p-4"
            >
              <h3 className="mb-4 text-lg font-bold text-white">
                Acte de mutation navale
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label className="text-xs font-semibold text-slate-300">
                  Type de mutation
                  <select
                    className={champ}
                    value={typeMutation}
                    onChange={(event) => setTypeMutation(event.target.value)}
                  >
                    {TYPES_MUTATION.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-300">
                  Date de l'événement
                  <input
                    className={champ}
                    type="date"
                    value={dateEvenement}
                    onChange={(event) => setDateEvenement(event.target.value)}
                    required
                  />
                </label>
                <label className="text-xs font-semibold text-slate-300">
                  Matricule du navire
                  <input
                    className={champ}
                    value={matriculeNavire}
                    onChange={(event) => setMatriculeNavire(event.target.value)}
                    required
                  />
                </label>
                <label className="text-xs font-semibold text-slate-300">
                  Client (facultatif)
                  <select
                    className={champ}
                    value={clientId}
                    onChange={(event) => {
                      const selectedId = event.target.value;
                      setClientId(selectedId);
                      const selected = clientsOptions.find(
                        (client) => client.id === selectedId,
                      );
                      if (selected) setCodeClient(selected.code);
                    }}
                  >
                    <option value="">Aucun client lié</option>
                    {clientsOptions.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.code} — {client.nom}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-300">
                  Code client
                  <input
                    className={champ}
                    value={codeClient}
                    onChange={(event) => setCodeClient(event.target.value)}
                    required
                  />
                </label>
                <label className="text-xs font-semibold text-slate-300 sm:col-span-2 lg:col-span-1">
                  Motif de l'acte
                  <input
                    className={champ}
                    value={motifActe}
                    onChange={(event) => setMotifActe(event.target.value)}
                    required
                  />
                </label>
              </div>
              {formError && (
                <p role="alert" className="mt-3 text-sm text-red-300">
                  {formError}
                </p>
              )}
              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={pendingAction}
                  className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-wait disabled:opacity-60"
                >
                  {pendingAction ? "Enregistrement…" : "Ajouter à l'historique"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      <section className="grid gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-300">
          Filtrer par matricule
          <input
            className={champ}
            value={filtres.matriculeNavire}
            onChange={(event) => onFilterChange.setMatriculeNavire(event.target.value)}
            placeholder="Ex. TIP-123"
          />
        </label>
        <label className="text-xs font-semibold text-slate-300">
          Filtrer par code client
          <input
            className={champ}
            value={filtres.codeClientFiltre}
            onChange={(event) => onFilterChange.setCodeClientFiltre(event.target.value)}
            placeholder="Ex. CL-001"
          />
        </label>
      </section>

      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/60">
        <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
          <caption className="sr-only">
            Historique chronologique des mutations navales, sans modification ni suppression
          </caption>
          <thead className="bg-slate-950/70 text-xs uppercase tracking-wide text-slate-400">
            <tr>
              {["Date", "Type d'acte", "Navire", "Client", "Motif"].map((heading) => (
                <th key={heading} scope="col" className="px-4 py-3">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {isLoading ? (
              <tr>
                <td colSpan="5" className="px-4 py-8 text-center text-slate-400" role="status">
                  Chargement de l'historique…
                </td>
              </tr>
            ) : orderedMutations.length === 0 ? (
              <tr>
                <td colSpan="5" className="px-4 py-8 text-center text-slate-400">
                  Aucune mutation pour ces filtres.
                </td>
              </tr>
            ) : (
              orderedMutations.map((mutation) => (
                <tr key={mutation._id} className="text-slate-200">
                  <td className="whitespace-nowrap px-4 py-3 text-slate-300">
                    {mutation.dateEvenement}
                  </td>
                  <td className="px-4 py-3">
                    {TYPES_MUTATION.find((item) => item.value === mutation.typeMutation)?.label ||
                      mutation.typeMutation}
                  </td>
                  <td className="px-4 py-3 font-semibold">{mutation.matriculeNavire}</td>
                  <td className="px-4 py-3">
                    <p>{mutation.codeClient}</p>
                    {mutation.clientId && (
                      <p className="text-xs text-slate-500">Client lié</p>
                    )}
                  </td>
                  <td className="max-w-sm px-4 py-3 text-slate-300">{mutation.motifActe}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">
        L'historique est append-only : les actes enregistrés ne sont ni modifiables ni supprimables.
      </p>
    </div>
  );
}

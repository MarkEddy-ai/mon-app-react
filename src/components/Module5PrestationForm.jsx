import React, { useMemo, useState } from "react";

const champ =
  "mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20";

const dateLocale = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

const montantDzd = (centimes) =>
  `${new Intl.NumberFormat("fr-DZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format((centimes || 0) / 100)} DA`;

export default function Module5PrestationForm({
  clientsList,
  serviceOptions,
  portId,
  isSaving,
  onEnregistrer,
}) {
  const [showForm, setShowForm] = useState(false);
  const [modeSaisie, setModeSaisie] = useState("index");
  const [clientId, setClientId] = useState("");
  const [bienId, setBienId] = useState("");
  const [typeService, setTypeService] = useState("eau_potable");
  const [datePrestation, setDatePrestation] = useState(dateLocale);
  const [indexDebut, setIndexDebut] = useState("");
  const [indexFin, setIndexFin] = useState("");
  const [quantiteDirecte, setQuantiteDirecte] = useState("");
  const [unite, setUnite] = useState("m³");
  const [tarifDa, setTarifDa] = useState("");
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
  const clientChoisi = clientsList.find((client) => (client._id || client.id) === clientId);
  const biensClient = clientChoisi?.embarcations || [];
  const quantiteIndex =
    indexDebut !== "" && indexFin !== ""
      ? Number(indexFin) - Number(indexDebut)
      : undefined;
  const quantite =
    modeSaisie === "index" ? quantiteIndex : Number(quantiteDirecte);
  const tarifCentimes = Math.round(Number(tarifDa) * 100);
  const montantApercu =
    Number.isFinite(quantite) && Number.isFinite(tarifCentimes)
      ? Math.round(quantite * tarifCentimes)
      : 0;

  const submitPrestation = async (event) => {
    event.preventDefault();
    setFormError("");
    if (!portId || !clientId) {
      setFormError("Sélectionnez un port et un client.");
      return;
    }
    if (modeSaisie === "index" && (indexDebut === "" || indexFin === "")) {
      setFormError("Renseignez les deux index de consommation.");
      return;
    }
    if (
      !Number.isFinite(quantite) ||
      quantite < 0 ||
      (modeSaisie === "direct" && quantite <= 0)
    ) {
      setFormError("La quantité ou les index sont invalides.");
      return;
    }
    if (!tarifDa.trim() || !Number.isSafeInteger(tarifCentimes) || tarifCentimes < 0) {
      setFormError("Saisissez un tarif valide en DA.");
      return;
    }

    const result = await onEnregistrer({
      portId,
      clientId,
      bienId: bienId || undefined,
      typeService,
      indexDebut: modeSaisie === "index" ? Number(indexDebut) : undefined,
      indexFin: modeSaisie === "index" ? Number(indexFin) : undefined,
      quantite: modeSaisie === "direct" ? quantite : undefined,
      unite,
      tarifUnitaireCentimes: tarifCentimes,
      datePrestation,
    });
    if (result) {
      setClientId("");
      setBienId("");
      setIndexDebut("");
      setIndexFin("");
      setQuantiteDirecte("");
      setTarifDa("");
      setDatePrestation(dateLocale());
      setShowForm(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        aria-expanded={showForm}
        aria-controls="nouvelle-prestation"
        onClick={() => {
          setShowForm((value) => !value);
          setFormError("");
        }}
        className="rounded-xl bg-cyan-500 px-4 py-2.5 text-sm font-black text-slate-950 transition hover:bg-cyan-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
      >
        {showForm ? "Fermer le formulaire" : "+ Nouvelle prestation"}
      </button>
      {showForm && (
        <form
          id="nouvelle-prestation"
          onSubmit={submitPrestation}
          className="mt-4 rounded-2xl border border-cyan-900/70 bg-slate-900/80 p-4"
        >
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-white">Constat de prestation</h3>
              <p className="text-xs text-slate-400">
                Les tarifs et montants sont transmis en centimes DZD.
              </p>
            </div>
            <p
              aria-live="polite"
              aria-atomic="true"
              className="rounded-lg bg-slate-950 px-3 py-2 text-sm font-bold text-cyan-200"
            >
              Aperçu : {montantDzd(montantApercu)}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-xs font-semibold text-slate-300">
              Client <span aria-hidden="true">*</span>
              <select
                className={champ}
                value={clientId}
                onChange={(event) => {
                  setClientId(event.target.value);
                  setBienId("");
                }}
                required
              >
                <option value="">Sélectionner un client</option>
                {clientsOptions.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.code} — {client.nom}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-300">
              Bien domanial (facultatif)
              <select
                className={champ}
                value={bienId}
                onChange={(event) => setBienId(event.target.value)}
                disabled={!clientId}
              >
                <option value="">Aucun bien associé</option>
                {biensClient.map((bien) => (
                  <option key={bien._id || bien.id} value={bien._id || bien.id}>
                    {bien.nomBien || bien.nom_bien} · {bien.immatriculation}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-300">
              Type de service
              <select
                className={champ}
                value={typeService}
                onChange={(event) => setTypeService(event.target.value)}
              >
                {serviceOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-300">
              Date de prestation
              <input
                className={champ}
                type="date"
                value={datePrestation}
                onChange={(event) => setDatePrestation(event.target.value)}
                required
              />
            </label>
            <label className="text-xs font-semibold text-slate-300">
              Mode de saisie
              <select
                className={champ}
                value={modeSaisie}
                onChange={(event) => setModeSaisie(event.target.value)}
              >
                <option value="index">Relevé d'index</option>
                <option value="direct">Quantité directe</option>
              </select>
            </label>
            {modeSaisie === "index" ? (
              <>
                <label className="text-xs font-semibold text-slate-300">
                  Index de début
                  <input
                    className={champ}
                    type="number"
                    step="any"
                    min="0"
                    value={indexDebut}
                    onChange={(event) => setIndexDebut(event.target.value)}
                    required
                  />
                </label>
                <label className="text-xs font-semibold text-slate-300">
                  Index de fin
                  <input
                    className={champ}
                    type="number"
                    step="any"
                    min={indexDebut || "0"}
                    value={indexFin}
                    onChange={(event) => setIndexFin(event.target.value)}
                    required
                  />
                </label>
                <p className="self-end rounded-lg bg-slate-950 px-3 py-2 text-sm text-slate-300">
                  Quantité calculée : {Number.isFinite(quantiteIndex) ? quantiteIndex : "—"}
                </p>
              </>
            ) : (
              <label className="text-xs font-semibold text-slate-300">
                Quantité
                <input
                  className={champ}
                  type="number"
                  step="any"
                  min="0.001"
                  value={quantiteDirecte}
                  onChange={(event) => setQuantiteDirecte(event.target.value)}
                  required
                />
              </label>
            )}
            <label className="text-xs font-semibold text-slate-300">
              Unité
              <select
                className={champ}
                value={unite}
                onChange={(event) => setUnite(event.target.value)}
              >
                {["m³", "kWh", "jour", "forfait"].map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-slate-300">
              Tarif unitaire (DA)
              <input
                className={champ}
                type="number"
                step="0.01"
                min="0"
                value={tarifDa}
                onChange={(event) => setTarifDa(event.target.value)}
                required
              />
            </label>
          </div>
          {formError && (
            <p role="alert" className="mt-3 text-sm text-red-300">
              {formError}
            </p>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:cursor-wait disabled:opacity-60"
            >
              {isSaving ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

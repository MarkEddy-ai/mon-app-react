import React, { useState } from "react";
import { parseCentimes } from "../lib/formatMoney";

const INVESTMENT_RUBRICS = [
  ["elevateur", "Élévateur"],
  ["grues", "Grues"],
  ["quai_flottant", "Quai flottant"],
  ["niches_electriques", "Niches électriques"],
  ["plan_amarrage", "Plan d’amarrage"],
];

const fieldClass =
  "mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white";

function readCentimes(data, name, label, required = true) {
  const raw = String(data.get(name) || "").trim();
  if (!raw && !required) return undefined;
  const value = parseCentimes(raw);
  if (value === null || value < 0) {
    throw new Error(`${label} doit être un entier positif ou nul en centimes.`);
  }
  return value;
}

export default function Module4SnapshotForm({
  port,
  periode,
  onPeriodeChange,
  enabled,
  pending,
  onSave,
}) {
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const annee = Number(periode.slice(0, 4));
      const investments = [];
      if (annee === 2027) {
        for (const [rubrique] of INVESTMENT_RUBRICS) {
          const budgetCentimes = readCentimes(data, `${rubrique}-budget`, "Budget", false);
          const engageCentimes = readCentimes(data, `${rubrique}-engage`, "Engagé", false);
          const realiseCentimes = readCentimes(data, `${rubrique}-realise`, "Réalisé", false);
          const provided = [budgetCentimes, engageCentimes, realiseCentimes].filter(
            (value) => value !== undefined,
          ).length;
          if (provided && provided !== 3) {
            throw new Error(`Renseignez budget, engagé et réalisé pour ${rubrique}.`);
          }
          if (provided) {
            investments.push({
              rubrique,
              budgetCentimes,
              engageCentimes,
              realiseCentimes,
            });
          }
        }
      }

      await onSave({
        portId: port._id,
        annee,
        periode,
        realiseCentimes: readCentimes(data, "realise", "Réalisé"),
        budgetCentimes: readCentimes(data, "budget", "Budget"),
        previsionClotureCentimes: readCentimes(
          data,
          "prevision",
          "Prévision de clôture",
        ),
        source: String(data.get("source") || "").trim(),
        motif: String(data.get("motif") || "").trim(),
        investissements2027: investments.length ? investments : undefined,
      });
      setError("");
      form.reset();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Échec de l’enregistrement.");
    }
  };

  return (
    <details className="rounded-xl border border-slate-800 bg-slate-950/60">
      <summary className="cursor-pointer px-4 py-3 text-sm font-bold text-cyan-200">
        Enregistrer un snapshot — {port?.nomPort || "port non sélectionné"}
      </summary>
      <form onSubmit={handleSubmit} className="grid gap-3 border-t border-slate-800 p-4 md:grid-cols-2">
        {error && <p role="alert" className="text-xs text-red-300 md:col-span-2">{error}</p>}
        <label className="block text-xs text-slate-300">
          Période
          <input
            required
            type="month"
            value={periode}
            onChange={(event) => onPeriodeChange(event.target.value)}
            className={fieldClass}
          />
        </label>
        <p className="self-end text-[11px] text-slate-400">
          Montants saisis en centimes DZD, sans décimales.
        </p>
        {[
          ["realise", "Réalisé (centimes)"],
          ["budget", "Budget (centimes)"],
          ["prevision", "Prévision de clôture (centimes)"],
        ].map(([name, label]) => (
          <label key={name} className="block text-xs text-slate-300">
            {label}
            <input required type="number" min="0" step="1" name={name} className={fieldClass} />
          </label>
        ))}
        <label className="block text-xs text-slate-300">
          Source obligatoire
          <input required name="source" className={fieldClass} />
        </label>
        <label className="block text-xs text-slate-300 md:col-span-2">
          Motif obligatoire
          <textarea required name="motif" rows={2} className={fieldClass} />
        </label>
        {Number(periode.slice(0, 4)) === 2027 && (
          <fieldset className="space-y-3 rounded-lg border border-slate-800 p-3 md:col-span-2">
            <legend className="px-1 text-xs font-bold text-slate-300">
              Programme d’investissement 2027 (centimes, facultatif)
            </legend>
            {INVESTMENT_RUBRICS.map(([key, label]) => (
              <div key={key} className="grid gap-2 sm:grid-cols-4">
                <span className="self-center text-xs text-slate-300">{label}</span>
                {[
                  ["budget", "Budget"],
                  ["engage", "Engagé"],
                  ["realise", "Réalisé"],
                ].map(([field, fieldLabel]) => (
                  <label key={field} className="text-[11px] text-slate-400">
                    {fieldLabel}
                    <input
                      type="number"
                      min="0"
                      step="1"
                      name={`${key}-${field}`}
                      className={fieldClass}
                    />
                  </label>
                ))}
              </div>
            ))}
          </fieldset>
        )}
        <button
          type="submit"
          disabled={!enabled || pending}
          className="w-fit rounded-lg bg-cyan-700 px-4 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Enregistrement…" : "Enregistrer l’instantané"}
        </button>
      </form>
    </details>
  );
}

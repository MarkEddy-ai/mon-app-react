import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useConvexConsolidation } from "../hooks/useConvexConsolidation";
import Module4SnapshotForm from "./Module4SnapshotForm";

function formatCentimes(value, scale) {
  if (value === null || value === undefined) return "Non renseigné";
  if (!Number.isSafeInteger(value)) return "Montant invalide";
  const absolute = Math.abs(value);
  const divisor = scale === "kDA" ? 100_000 : 100;
  const fractionDigits = scale === "kDA" ? 5 : 2;
  const whole = Math.floor(absolute / divisor);
  const fraction = String(absolute % divisor)
    .padStart(fractionDigits, "0")
    .replace(/0+$/, "");
  const formatted =
    new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(whole) +
    (fraction ? `,${fraction}` : "");
  return `${value < 0 ? "−" : ""}${formatted} ${scale}`;
}

function formatRate(basisPoints) {
  if (basisPoints === null || basisPoints === undefined) return "—";
  return `${(basisPoints / 100).toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} %`;
}

function Metric({ label, value, scale, detail, monetary = true }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
      <dt className="text-xs text-slate-400">{label}</dt>
      <dd className="mt-1 text-lg font-bold text-white">
        {monetary ? formatCentimes(value, scale) : value}
      </dd>
      {detail && <p className="mt-1 text-[11px] text-slate-500">{detail}</p>}
    </div>
  );
}

export default function Module4Consolidation({
  activePort = "Direction",
  canEdit = false,
  currentYear = new Date().getFullYear(),
}) {
  const [uniteId, setUniteId] = useState("");
  const [portId, setPortId] = useState("");
  const [periode, setPeriode] = useState(
    () => `${currentYear}-${String(new Date().getMonth() + 1).padStart(2, "0")}`,
  );
  const [scale, setScale] = useState("DA");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const unites = useQuery(api.referentiel.listUnites, { onlyActive: true });
  const ports = useQuery(api.referentiel.listPorts, { onlyActive: false });
  const activePortRecord = useMemo(
    () =>
      ports?.find(
        (port) => port.nomPort === activePort || port.codePort === activePort,
      ),
    [ports, activePort],
  );

  useEffect(() => {
    if (!unites?.length || uniteId) return;
    setUniteId(activePortRecord?.uniteId || unites[0]._id);
  }, [unites, uniteId, activePortRecord]);

  const unitPorts = useMemo(
    () => ports?.filter((port) => port.uniteId === uniteId) || [],
    [ports, uniteId],
  );
  useEffect(() => {
    if (!unitPorts.length) {
      setPortId("");
      return;
    }
    if (unitPorts.some((port) => port._id === portId)) return;
    setPortId(
      activePortRecord?.uniteId === uniteId
        ? activePortRecord._id
        : unitPorts[0]._id,
    );
  }, [unitPorts, portId, activePortRecord, uniteId]);

  const selectedUnit = unites?.find((unit) => unit._id === uniteId);
  const selectedPort = unitPorts.find((port) => port._id === portId);
  const year = Number(periode.slice(0, 4));
  const validPeriod = /^\d{4}-(0[1-9]|1[0-2])$/.test(periode);
  const {
    consolidation,
    programmeInvestissement,
    isLoading,
    enregistrerSnapshotConsolidation,
  } = useConvexConsolidation({
    uniteId: uniteId || undefined,
    annee: year,
    enabled: Boolean(uniteId && validPeriod),
  });
  const writeAllowed = Boolean(
    canEdit &&
      selectedPort &&
      activePortRecord &&
      activePortRecord._id === selectedPort._id,
  );
  const currencyValid = consolidation?.uniteMonetaire === "CENTIMES";

  const handleSave = async (payload) => {
    setPending(true);
    setError("");
    setNotice("");
    try {
      const id = await enregistrerSnapshotConsolidation(payload);
      setNotice(`Snapshot enregistré ou déjà présent (${String(id)}).`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Échec de l’enregistrement.");
      throw caught;
    } finally {
      setPending(false);
    }
  };

  const amount = (value) =>
    currencyValid
      ? formatCentimes(value, scale)
      : "Unité monétaire incompatible — conversion bloquée";

  return (
    <section className="space-y-5">
      <header>
        <h3 className="text-sm font-black text-white">Consolidation & pilotage d’Unité</h3>
        <p className="mt-1 text-xs text-slate-400">
          Agrégation des ports configurés dans l’unité sélectionnée. Les montants Convex restent en centimes.
        </p>
      </header>

      <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:grid-cols-3">
        <label className="text-xs text-slate-300">
          Unité
          <select
            value={uniteId}
            onChange={(event) => setUniteId(event.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
          >
            {!unites?.length && <option value="">Aucune unité disponible</option>}
            {unites?.map((unit) => (
              <option key={unit._id} value={unit._id}>{unit.nomUnite}</option>
            ))}
          </select>
        </label>
        <label className="text-xs text-slate-300">
          Période de consolidation
          <input
            type="month"
            value={periode}
            onChange={(event) => setPeriode(event.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
          />
        </label>
        <fieldset className="text-xs text-slate-300">
          <legend>Unité d’affichage uniquement</legend>
          <div className="mt-2 flex gap-4">
            {["DA", "kDA"].map((unit) => (
              <label key={unit} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="consolidation-display-unit"
                  value={unit}
                  checked={scale === unit}
                  onChange={() => setScale(unit)}
                  className="accent-cyan-500"
                />
                {unit}
              </label>
            ))}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Valeurs stockées et transmises en centimes.
          </p>
        </fieldset>
      </div>

      {error && <p role="alert" className="rounded-lg border border-red-900 bg-red-950/40 p-3 text-xs text-red-200">{error}</p>}
      {notice && <p role="status" className="rounded-lg border border-emerald-900 bg-emerald-950/40 p-3 text-xs text-emerald-200">{notice}</p>}
      {isLoading && <p role="status" className="text-xs text-slate-400">Chargement des indicateurs…</p>}
      {consolidation && !currencyValid && (
        <p role="alert" className="text-xs text-red-300">
          La réponse n’est pas verrouillée sur CENTIMES ; aucun montant n’est converti ou affiché.
        </p>
      )}
      {consolidation && (
        <>
          <div>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-cyan-200">
              {selectedUnit?.nomUnite || "Unité"} · {consolidation.nombrePorts} port(s) · {consolidation.annee}
            </h4>
            <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Metric label="Réalisé" value={consolidation.realiseCentimes} scale={scale} detail={`${consolidation.portsAvecSnapshot}/${consolidation.nombrePorts} ports avec snapshot`} />
              <Metric label="Budget" value={consolidation.budgetCentimes} scale={scale} detail="Dernier snapshot annuel de chaque port" />
              <Metric label="Prévision clôture" value={consolidation.previsionClotureCentimes} scale={scale} />
              <Metric label="Encaissements nets" value={consolidation.encaissementsCentimes} scale={scale} />
              <Metric label="Créances saines" value={consolidation.creancesSainesCentimes} scale={scale} />
              <Metric label="Créances litigieuses" value={consolidation.creancesLitigieusesCentimes} scale={scale} />
              <Metric label="Dossiers juridiques ouverts" value={consolidation.dossiersJuridiquesOuverts} scale={scale} monetary={false} />
            </dl>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full min-w-[1050px] text-left text-xs">
              <caption className="bg-slate-950 p-3 text-left font-bold text-slate-200">Détail par port — {consolidation.uniteMonetaire}</caption>
              <thead className="bg-slate-900 text-slate-400">
                <tr>
                  {["Port", "Snapshot", "Réalisé", "Budget", "Prévision clôture", "Encaissements", "Créances saines", "Litigieuses", "Dossiers ouverts"].map((heading) => (
                    <th key={heading} scope="col" className="p-3">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {consolidation.parPort.map((port) => (
                  <tr key={port.portId}>
                    <th scope="row" className="p-3 text-white">{port.nomPort}</th>
                    <td className="p-3 text-slate-400">{port.snapshotPeriode || "—"}</td>
                    <td className="p-3">{amount(port.realiseCentimes)}</td>
                    <td className="p-3">{amount(port.budgetCentimes)}</td>
                    <td className="p-3">{amount(port.previsionClotureCentimes)}</td>
                    <td className="p-3">{amount(port.encaissementsCentimes)}</td>
                    <td className="p-3 text-emerald-300">{amount(port.creancesSainesCentimes)}</td>
                    <td className="p-3 text-amber-300">{amount(port.creancesLitigieusesCentimes)}</td>
                    <td className="p-3">{port.dossiersJuridiquesOuverts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {programmeInvestissement && (
        <section className="overflow-x-auto rounded-xl border border-slate-800">
          <h4 className="bg-slate-950 p-3 text-xs font-bold uppercase tracking-wide text-cyan-200">
            Programme d’investissement 2027 — {programmeInvestissement.nombrePorts} port(s)
          </h4>
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="bg-slate-900 text-slate-400">
              <tr>
                <th scope="col" className="p-3">Rubrique</th>
                <th scope="col" className="p-3">Budget</th>
                <th scope="col" className="p-3">Engagé</th>
                <th scope="col" className="p-3">Réalisé</th>
                <th scope="col" className="p-3">Taux d’engagement</th>
                <th scope="col" className="p-3">Ports renseignés</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {programmeInvestissement.parRubrique.map((line) => (
                <tr key={line.rubrique}>
                  <th scope="row" className="p-3 text-white">{line.libelle}</th>
                  <td className="p-3">{amount(line.budgetCentimes)}</td>
                  <td className="p-3">{amount(line.engageCentimes)}</td>
                  <td className="p-3">{amount(line.realiseCentimes)}</td>
                  <td className="p-3">{formatRate(line.tauxEngagementBasisPoints)}</td>
                  <td className="p-3">{line.portsRenseignes}/{programmeInvestissement.nombrePorts}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!programmeInvestissement.parRubrique.some((line) => line.portsRenseignes > 0) && (
            <p className="p-3 text-xs text-amber-200">Aucune donnée d’investissement 2027 renseignée.</p>
          )}
        </section>
      )}

      <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-950/50 p-4 md:grid-cols-[1fr_auto]">
        <label className="text-xs text-slate-300">
          Port cible du snapshot
          <select
            value={portId}
            onChange={(event) => setPortId(event.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
          >
            {unitPorts.map((port) => <option key={port._id} value={port._id}>{port.nomPort}</option>)}
          </select>
        </label>
        {selectedPort && (
          <Module4SnapshotForm
            port={selectedPort}
            periode={periode}
            onPeriodeChange={setPeriode}
            enabled={writeAllowed && validPeriod}
            pending={pending}
            onSave={handleSave}
          />
        )}
      </div>
      {canEdit && !writeAllowed && (
        <p className="text-[11px] text-slate-500">
          L’enregistrement n’est activé que pour le port d’affectation. Le contrôle d’accès serveur reste obligatoire.
        </p>
      )}
    </section>
  );
}

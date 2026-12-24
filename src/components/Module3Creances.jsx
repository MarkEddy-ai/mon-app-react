import React, { useState } from "react";
import { useConvexCreances } from "../hooks/useConvexCreances";

const STATUTS = [
  { value: "SAINE", label: "Saine — exigible" },
  { value: "CONTESTEE", label: "Contestée" },
  { value: "RECOURS_SUR_PLACE", label: "Recours sur place" },
  { value: "INDU_A_AUDITER", label: "Indu à auditer" },
  { value: "RECOUVREMENT_CONTENTIEUX", label: "Recouvrement contentieux" },
];

function formatMontant(centimes) {
  return `${new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(centimes / 100)} DZD`;
}

export default function Module3Creances({
  clientId,
  portId,
  uniteId,
  canEdit,
}) {
  const [filtreStatut, setFiltreStatut] = useState("");
  const [statutsChoisis, setStatutsChoisis] = useState({});
  const [motifs, setMotifs] = useState({});
  const [erreur, setErreur] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [enCours, setEnCours] = useState(null);
  const {
    creances,
    resume,
    isLoading,
    qualifierCreanceLitige,
  } = useConvexCreances({
    portId,
    uniteId,
    clientId,
    statutLitige: filtreStatut || undefined,
  });

  const handleQualifier = async (event, creance) => {
    event.preventDefault();
    const statutLitige = statutsChoisis[creance.facture._id] || creance.statutLitige;
    const motif = motifs[creance.facture._id]?.trim() || "";
    if (!motif) {
      setErreur("Le motif de qualification est obligatoire.");
      setConfirmation("");
      return;
    }
    setEnCours(creance.facture._id);
    setErreur("");
    setConfirmation("");
    try {
      await qualifierCreanceLitige({
        portId: creance.facture.portId,
        factureId: creance.facture._id,
        statutLitige,
        motif,
      });
      setConfirmation(`Qualification enregistrée pour ${creance.facture.numeroFacture}.`);
      setMotifs((current) => ({ ...current, [creance.facture._id]: "" }));
    } catch (error) {
      setErreur(error instanceof Error ? error.message : "Erreur inattendue.");
    } finally {
      setEnCours(null);
    }
  };

  const resumePort = resume?.parPort.find((item) => item.portId === portId);

  return (
    <section className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Créances & qualification
          </h3>
          <p className="mt-1 text-[11px] text-slate-400">
            Consultation des soldes et qualification motivée au niveau du poste habilité.
          </p>
        </div>
        {resumePort && (
          <div className="flex flex-wrap gap-3 text-[11px]">
            <span className="text-slate-300">
              Exigible : <strong className="text-amber-300">{formatMontant(resumePort.totalExigibleCentimes)}</strong>
            </span>
            <span className="text-slate-300">
              Litigieux / à auditer : <strong className="text-orange-300">{formatMontant(resumePort.totalLitigieuxOuAAuditerCentimes)}</strong>
            </span>
          </div>
        )}
      </div>

      <div className="max-w-sm">
        <label htmlFor="filtre-statut-creance" className="mb-1 block text-[11px] font-semibold text-slate-300">
          Filtrer par qualification
        </label>
        <select
          id="filtre-statut-creance"
          value={filtreStatut}
          onChange={(event) => setFiltreStatut(event.target.value)}
          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          <option value="">Tous les statuts</option>
          {STATUTS.map((statut) => (
            <option key={statut.value} value={statut.value}>{statut.label}</option>
          ))}
        </select>
      </div>

      {erreur && <p role="alert" className="text-xs text-red-300">{erreur}</p>}
      {confirmation && <p role="status" className="text-xs text-emerald-300">{confirmation}</p>}

      {isLoading ? (
        <p role="status" className="text-xs text-slate-400">Chargement des créances…</p>
      ) : creances.length === 0 ? (
        <p className="text-xs text-slate-400">Aucune créance exigible pour ce filtre.</p>
      ) : (
        <ul className="space-y-3">
          {creances.map((creance) => {
            const factureId = creance.facture._id;
            const selectedStatus = statutsChoisis[factureId] || creance.statutLitige;
            return (
              <li key={factureId} className="rounded-lg border border-slate-800 bg-slate-900 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-bold text-white">
                      {creance.facture.numeroFacture}
                      <span className="ml-2 font-sans font-normal text-slate-400">
                        {creance.client?.codeClient} — {creance.client?.nomProprietaire}
                      </span>
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {creance.dossierJuridique
                        ? `Dossier ${creance.dossierJuridique.referenceDossier}`
                        : "Sans dossier juridique lié"}
                    </p>
                  </div>
                  <span className="rounded border border-amber-800 bg-amber-950/60 px-2 py-1 text-[11px] font-bold text-amber-200">
                    Solde : {formatMontant(creance.soldeCentimes)}
                  </span>
                </div>
                {creance.facture.motifLitige && (
                  <p className="mt-2 text-[11px] text-slate-400">
                    Motif actuel : {creance.facture.motifLitige}
                  </p>
                )}
                {canEdit && (
                  <form
                    onSubmit={(event) => handleQualifier(event, creance)}
                    className="mt-3 grid gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]"
                  >
                    <label className="text-[11px] text-slate-300">
                      Statut
                      <select
                        value={selectedStatus}
                        onChange={(event) =>
                          setStatutsChoisis((current) => ({
                            ...current,
                            [factureId]: event.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded border border-slate-700 bg-slate-950 p-2 text-xs text-white"
                      >
                        {STATUTS.map((statut) => (
                          <option key={statut.value} value={statut.value}>{statut.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-[11px] text-slate-300">
                      Motif obligatoire
                      <input
                        required
                        value={motifs[factureId] || ""}
                        onChange={(event) =>
                          setMotifs((current) => ({
                            ...current,
                            [factureId]: event.target.value,
                          }))
                        }
                        className="mt-1 w-full rounded border border-slate-700 bg-slate-950 p-2 text-xs text-white"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={enCours === factureId}
                      className="self-end rounded bg-cyan-700 px-3 py-2 text-xs font-bold text-white hover:bg-cyan-600 disabled:opacity-50"
                    >
                      {enCours === factureId ? "Enregistrement…" : "Qualifier"}
                    </button>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

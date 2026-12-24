import React, { useState } from "react";
import { parseCentimes } from "../lib/formatMoney";

const PROCEDURES = [
  ["mise_en_demeure", "Mise en demeure"],
  ["contentieux", "Contentieux"],
  ["suspension", "Suspension"],
  ["resiliation", "Résiliation"],
  ["litige_domanial", "Litige domanial"],
];

const ACTES = [
  ["relance_ecrite", "Relance écrite"],
  ["mise_en_demeure", "Mise en demeure"],
  ["notification_huissier", "Notification par huissier"],
  ["avenant", "Avenant"],
  ["decision_suspension", "Décision de suspension"],
  ["decision_resiliation", "Décision de résiliation"],
  ["mainlevee", "Mainlevée"],
  ["jugement", "Jugement"],
];

const CANAUX = [
  ["courrier", "Courrier"],
  ["huissier", "Huissier"],
  ["email", "E-mail"],
  ["main_propre", "Remise en main propre"],
];

const PIECE_TYPES = [
  ["assurance", "Assurance"],
  ["registre_commerce", "Registre de commerce"],
  ["permis_navigation", "Permis de navigation"],
  ["role_equipage", "Rôle d’équipage"],
  ["titre_occupation", "Titre d’occupation"],
  ["autre", "Autre"],
];

const PIECE_STATUS = {
  valide: "Valide",
  expire_bientot: "Expire bientôt",
  expiree: "Expirée",
  rejetee: "Rejetée",
};

const DOSSIER_STATUS = {
  ouvert: "Ouvert",
  en_cours: "En cours",
  en_attente_delai: "En attente de délai",
  resolu: "Résolu",
  cloture: "Clôturé",
};

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white";
const labelClass = "block text-xs font-medium text-slate-300";

function toTimestamp(dateString) {
  return dateString ? new Date(`${dateString}T00:00:00.000Z`).getTime() : undefined;
}

function formatDate(timestamp) {
  return timestamp
    ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(timestamp)
    : "—";
}

function formatOption([value, label]) {
  return <option key={value} value={value}>{label}</option>;
}

export function DossierCreateForm({ clients, disabled, onCreate }) {
  const [formError, setFormError] = useState("");
  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      const data = new FormData(form);
      const client = clients.find((item) => item._id === data.get("clientId"));
      const motifOuverture = String(data.get("motif") || "").trim();
      const referenceDossier = String(data.get("reference") || "").trim();
      const montant = String(data.get("montant") || "").trim();
      const montantEnJeu = montant ? parseCentimes(montant) : undefined;

      if (!client?.portId) throw new Error("Le port du client est introuvable.");
      if (!referenceDossier || !motifOuverture) {
        throw new Error("La référence et le motif d’ouverture sont obligatoires.");
      }
      if (
        montant &&
        (montantEnJeu === null || montantEnJeu < 0)
      ) {
        throw new Error("Le montant doit être un entier positif en centimes DZD.");
      }

      await onCreate({
        portId: client.portId,
        clientId: client._id,
        referenceDossier,
        typeProcedure: data.get("typeProcedure"),
        motifOuverture,
        montantEnJeu,
        echeanceLegaleAt: toTimestamp(String(data.get("echeance") || "")),
      });
      setFormError("");
      form.reset();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Échec de l’ouverture.");
    }
  };

  return (
    <details className="rounded-xl border border-slate-800 bg-slate-950/60">
      <summary className="cursor-pointer px-4 py-3 text-sm font-bold text-cyan-200">
        Ouvrir un dossier juridique
      </summary>
      <form onSubmit={handleSubmit} className="grid gap-3 border-t border-slate-800 p-4 md:grid-cols-2">
        {formError && <p role="alert" className="text-xs text-red-300 md:col-span-2">{formError}</p>}
        <label className={labelClass}>
          Client
          <select required name="clientId" className={inputClass} defaultValue="">
            <option value="" disabled>Sélectionner un client</option>
            {clients.map((client) => (
              <option key={client._id} value={client._id}>
                {client.codeClient} — {client.nomProprietaire}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Référence du dossier
          <input required name="reference" className={inputClass} />
        </label>
        <label className={labelClass}>
          Type de procédure
          <select name="typeProcedure" className={inputClass}>
            {PROCEDURES.map(formatOption)}
          </select>
        </label>
        <label className={labelClass}>
          Montant en jeu (centimes DZD)
          <input name="montant" inputMode="numeric" pattern="[0-9]*" className={inputClass} />
        </label>
        <label className={labelClass}>
          Échéance légale
          <input name="echeance" type="date" className={inputClass} />
        </label>
        <label className={`${labelClass} md:col-span-2`}>
          Motif d’ouverture obligatoire
          <textarea required name="motif" rows={3} className={inputClass} />
        </label>
        <button disabled={disabled || clients.length === 0} className="w-fit rounded-lg bg-cyan-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
          {disabled ? "Enregistrement…" : "Ouvrir le dossier"}
        </button>
      </form>
    </details>
  );
}

export function DossierDetailSection({
  detail,
  clientName,
  synthese,
  canEdit,
  disabled,
  onAddAct,
  onClose,
}) {
  const [formError, setFormError] = useState("");
  if (!detail) {
    return <p className="rounded-xl border border-slate-800 p-5 text-sm text-slate-400">Sélectionnez un dossier pour consulter ses actes et pièces.</p>;
  }

  const { dossier, actes, pieces } = detail;
  const handleActSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      const data = new FormData(form);
      const motif = String(data.get("motif") || "").trim();
      const statutEpave = String(data.get("statutEpave") || "").trim();
      const orientation = String(data.get("orientation") || "");
      const contexte = [
        statutEpave ? `Statut d’épave (suivi) : ${statutEpave}` : "",
        orientation ? `Orientation juridictionnelle : ${orientation}` : "",
      ].filter(Boolean);
      const resume = [...contexte, `Motif : ${motif}`].join(" — ");
      const delayText = String(data.get("delai") || "").trim();
      const delaiJours = delayText ? Number(delayText) : undefined;
      if (!motif) throw new Error("Le motif de l’acte est obligatoire.");
      if (delaiJours !== undefined && (!Number.isSafeInteger(delaiJours) || delaiJours < 0)) {
        throw new Error("Le délai doit être un entier positif de jours.");
      }

      await onAddAct({
        dossierId: dossier._id,
        typeActe: data.get("typeActe"),
        referenceActe: String(data.get("reference") || "").trim(),
        dateActe: toTimestamp(String(data.get("dateActe") || "")),
        dateNotification: toTimestamp(String(data.get("dateNotification") || "")),
        delaiJours,
        canal: data.get("canal"),
        resume,
      });
      setFormError("");
      form.reset();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Échec de l’ajout de l’acte.");
    }
  };

  const handleClose = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      const data = new FormData(form);
      const motifCloture = String(data.get("motifCloture") || "").trim();
      if (!motifCloture) throw new Error("Le motif de clôture est obligatoire.");
      await onClose({
        dossierId: dossier._id,
        motifCloture,
        statutFinal: data.get("statutFinal"),
      });
      setFormError("");
      form.reset();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Échec de la clôture.");
    }
  };

  return (
    <article className="space-y-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-mono text-sm font-bold text-white">{dossier.referenceDossier}</h3>
          <p className="mt-1 text-xs text-slate-400">{clientName} · {dossier.typeProcedure.replaceAll("_", " ")}</p>
        </div>
        <span className="rounded-full border border-cyan-800 bg-cyan-950/60 px-3 py-1 text-xs text-cyan-200">
          {DOSSIER_STATUS[dossier.statutDossier] || dossier.statutDossier}
        </span>
      </header>
      <p className="text-xs text-slate-300">{dossier.motifOuverture}</p>
      {dossier.motifCloture && <p className="text-xs text-slate-400">Clôture : {dossier.motifCloture}</p>}
      {synthese && (
        <p className="text-xs text-slate-400">
          Synthèse client — pièces expirées : {synthese.piecesExpireesCount} · échéance : {formatDate(synthese.echeanceLegaleAt)}
        </p>
      )}

      {canEdit && dossier.statutDossier !== "cloture" && (
        <form onSubmit={handleActSubmit} className="grid gap-3 rounded-lg border border-slate-800 p-3 md:grid-cols-2">
          <h4 className="text-xs font-bold text-cyan-200 md:col-span-2">Ajouter un acte / PV / annonce</h4>
          {formError && <p role="alert" className="text-xs text-red-300 md:col-span-2">{formError}</p>}
          <label className={labelClass}>Type d’acte<select name="typeActe" className={inputClass}>{ACTES.map(formatOption)}</select></label>
          <label className={labelClass}>Référence acte / PV / annonce<input required name="reference" className={inputClass} /></label>
          <label className={labelClass}>Date de l’acte<input required type="date" name="dateActe" defaultValue={new Date().toISOString().slice(0, 10)} className={inputClass} /></label>
          <label className={labelClass}>Canal<select name="canal" className={inputClass}>{CANAUX.map(formatOption)}</select></label>
          <label className={labelClass}>Date de notification<input type="date" name="dateNotification" className={inputClass} /></label>
          <label className={labelClass}>Délai (jours, entier)<input name="delai" type="number" min="0" step="1" className={inputClass} /></label>
          <label className={labelClass}>Statut d’épave (suivi)<input name="statutEpave" className={inputClass} placeholder="Valeur à consigner" /></label>
          <label className={labelClass}>Orientation juridictionnelle
            <select name="orientation" className={inputClass}>
              <option value="">Non renseignée</option>
              <option value="commercial">Commerciale</option>
              <option value="administratif">Administrative</option>
              <option value="pénal">Pénale</option>
            </select>
          </label>
          <label className={`${labelClass} md:col-span-2`}>Motif obligatoire
            <textarea required name="motif" rows={2} className={inputClass} />
          </label>
          <p className="text-[11px] text-amber-200 md:col-span-2">
            Le statut d’épave et l’orientation sont consignés dans le résumé append-only de l’acte : l’API ne fournit pas de champs dédiés.
          </p>
          <button disabled={disabled} className="w-fit rounded-lg bg-cyan-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">
            {disabled ? "Enregistrement…" : "Ajouter à l’historique"}
          </button>
        </form>
      )}

      <section>
        <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-300">Historique des actes</h4>
        {actes.length === 0 ? <p className="text-xs text-slate-500">Aucun acte enregistré.</p> : (
          <ol className="space-y-2">
            {actes.map((acte) => (
              <li key={acte._id} className="rounded-lg border border-slate-800 p-3">
                <div className="flex flex-wrap justify-between gap-2 text-xs">
                  <strong className="text-white">{acte.typeActe.replaceAll("_", " ")} — {acte.referenceActe}</strong>
                  <time className="text-slate-400">{formatDate(acte.dateActe)}</time>
                </div>
                <p className="mt-1 text-xs text-slate-300">{acte.resume}</p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-300">Pièces de conformité</h4>
        {pieces.length === 0 ? <p className="text-xs text-slate-500">Aucune pièce enregistrée.</p> : (
          <ul className="space-y-2">
            {pieces.map((piece) => (
              <li key={piece._id} className="flex flex-wrap justify-between gap-2 rounded-lg border border-slate-800 p-3 text-xs">
                <span>{PIECE_TYPES.find(([value]) => value === piece.typePiece)?.[1] || piece.typePiece} · {piece.numeroPiece || "Sans numéro"}</span>
                <span className="text-slate-400">{PIECE_STATUS[piece.statutValidite]} · échéance {formatDate(piece.dateExpiration)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[11px] text-amber-200">
          La mutation existante de pièce ne reçoit pas de motif et met à jour la pièce en place ; sa modification est donc consultable ici mais non proposée comme action append-only.
        </p>
      </section>

      {canEdit && dossier.statutDossier !== "cloture" && (
        <form onSubmit={handleClose} className="grid gap-2 rounded-lg border border-red-950 p-3 sm:grid-cols-[1fr_auto_auto]">
          {formError && <p role="alert" className="text-xs text-red-300 sm:col-span-3">{formError}</p>}
          <label className={labelClass}>Motif obligatoire de clôture<textarea required name="motifCloture" rows={2} className={inputClass} /></label>
          <label className={labelClass}>Statut final<select name="statutFinal" className={inputClass}><option value="cloture">Clôturé</option><option value="resolu">Résolu</option></select></label>
          <button disabled={disabled} className="self-end rounded-lg bg-red-900 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Clôturer</button>
        </form>
      )}
    </article>
  );
}

export const JURIDIQUE_STATUTS = DOSSIER_STATUS;

import React, { useCallback, useMemo, useState } from "react";
import { useConvexUsagers } from "../hooks/useConvexUsagers";
import { useConvexExploitation } from "../hooks/useConvexExploitation";
import Module5Mutations from "./Module5Mutations";
import Module5Prestations from "./Module5Prestations";

const TYPES_SERVICE = [
  { value: "mise_a_quai", label: "Mise à quai" },
  { value: "eau_potable", label: "Eau potable" },
  { value: "electricite", label: "Électricité" },
  { value: "cale_halage", label: "Cale de halage" },
  { value: "autre", label: "Autre" },
];

const STATUTS_PRESTATION = [
  { value: "enregistree", label: "Enregistrée" },
  { value: "validee", label: "Validée" },
  { value: "facturee", label: "Facturée" },
  { value: "annulee", label: "Annulée" },
];

const formatDzd = (centimes) =>
  `${new Intl.NumberFormat("fr-DZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format((centimes || 0) / 100)} DA`;

export default function Module5Services({
  activePort = "Direction",
  portId,
  uniteId,
  canEdit = true,
} = {}) {
  const [onglet, setOnglet] = useState("prestationsFluides");
  const [typeService, setTypeService] = useState("");
  const [statut, setStatut] = useState("");
  const [nonFactureesSeulement, setNonFactureesSeulement] = useState(false);
  const [matriculeNavire, setMatriculeNavire] = useState("");
  const [codeClientFiltre, setCodeClientFiltre] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [pendingAction, setPendingAction] = useState("");

  const {
    clientsList,
    resolvedPortId,
    isLoading: clientsLoading,
  } = useConvexUsagers({ activePort, portId, uniteId });
  const activePortId = portId || resolvedPortId;
  const {
    prestations,
    mutationsNavires,
    isLoading,
    enregistrerPrestation,
    validerPrestationPourFacturation,
    annulerPrestation,
    enregistrerMutationNavire,
  } = useConvexExploitation({
    portId: activePortId,
    uniteId,
    typeService,
    statut,
    nonFactureesSeulement,
    matriculeNavire,
    codeClient: codeClientFiltre,
  });

  const indicateurs = useMemo(() => {
    const totalNonFactureCentimes = prestations.reduce((total, prestation) => {
      const currentStatus =
        prestation.statut || (prestation.factureId ? "facturee" : "enregistree");
      if (
        prestation.factureId ||
        currentStatus === "facturee" ||
        currentStatus === "annulee"
      ) {
        return total;
      }
      return total + prestation.montantTotalCentimes;
    }, 0);
    return {
      total: prestations.length,
      aFacturer: prestations.filter(
        (prestation) => prestation.statut === "validee" && !prestation.factureId,
      ).length,
      totalNonFactureCentimes,
    };
  }, [prestations]);

  const lancerAction = useCallback(async (key, action, payload, message) => {
    setPendingAction(key);
    setFeedback(null);
    try {
      const result = await action(payload);
      setFeedback({ type: "success", message });
      return result;
    } catch (error) {
      setFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "L'opération a échoué. Veuillez réessayer.",
      });
      return null;
    } finally {
      setPendingAction("");
    }
  }, []);

  const chargement = clientsLoading || isLoading;

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-400">
            Module 5 · Exploitation
          </p>
          <h2 className="mt-1 text-2xl font-black text-white">
            Services & mouvements navals
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Prestations portuaires, suivi de facturation et actes append-only.
          </p>
        </div>
        <span className="w-fit rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-300">
          {activePort}
        </span>
      </header>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Sections du module">
        <button
          type="button"
          aria-pressed={onglet === "prestationsFluides"}
          onClick={() => setOnglet("prestationsFluides")}
          className={`rounded-xl border px-4 py-2.5 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
            onglet === "prestationsFluides"
              ? "border-cyan-400/40 bg-cyan-400/10 text-cyan-200"
              : "border-slate-700 bg-slate-900 text-slate-400 hover:text-white"
          }`}
        >
          Prestations & Fluides
        </button>
        <button
          type="button"
          aria-pressed={onglet === "historiqueMutationsNavires"}
          onClick={() => setOnglet("historiqueMutationsNavires")}
          className={`rounded-xl border px-4 py-2.5 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
            onglet === "historiqueMutationsNavires"
              ? "border-cyan-400/40 bg-cyan-400/10 text-cyan-200"
              : "border-slate-700 bg-slate-900 text-slate-400 hover:text-white"
          }`}
        >
          Mutations Navires
        </button>
      </div>

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          aria-live={feedback.type === "error" ? "assertive" : "polite"}
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "error"
              ? "border-red-800 bg-red-950/50 text-red-200"
              : "border-emerald-800 bg-emerald-950/40 text-emerald-200"
          }`}
        >
          {feedback.message}
        </div>
      )}

      {onglet === "prestationsFluides" ? (
        <Module5Prestations
          prestations={prestations}
          clientsList={clientsList}
          filters={{ typeService, statut, nonFactureesSeulement }}
          filterOptions={{ TYPES_SERVICE, STATUTS_PRESTATION }}
          onFilterChange={{ setTypeService, setStatut, setNonFactureesSeulement }}
          indicateurs={indicateurs}
          formatDzd={formatDzd}
          canEdit={canEdit && Boolean(activePortId)}
          isLoading={chargement}
          pendingAction={pendingAction}
          onEnregistrer={(payload) =>
            lancerAction(
              "enregistrer-prestation",
              enregistrerPrestation,
              payload,
              "Prestation enregistrée.",
            )
          }
          onValider={(payload) =>
            lancerAction(
              `valider-${payload.prestationId}`,
              validerPrestationPourFacturation,
              payload,
              "Prestation validée pour facturation.",
            )
          }
          onAnnuler={(payload) =>
            lancerAction(
              `annuler-${payload.prestationId}`,
              annulerPrestation,
              payload,
              "Prestation annulée.",
            )
          }
          portId={activePortId}
        />
      ) : (
        <Module5Mutations
          mutations={mutationsNavires}
          clientsList={clientsList}
          filtres={{ matriculeNavire, codeClientFiltre }}
          onFilterChange={{ setMatriculeNavire, setCodeClientFiltre }}
          canEdit={canEdit && Boolean(activePortId)}
          isLoading={chargement}
          pendingAction={pendingAction === "enregistrer-mutation"}
          onEnregistrer={(payload) =>
            lancerAction(
              "enregistrer-mutation",
              enregistrerMutationNavire,
              payload,
              "Mutation navale ajoutée à l'historique.",
            )
          }
          portId={activePortId}
        />
      )}
    </section>
  );
}

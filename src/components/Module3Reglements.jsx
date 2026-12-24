import React, { useEffect, useMemo, useState } from "react";
import { useConvexAuth, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useConvexUsagers } from "../hooks/useConvexUsagers";
import { useConvexReglements } from "../hooks/useConvexReglements";
import { formatCentimesInput, formatMoney, parseDzdToCentimes } from "../lib/formatMoney";
import Module3Creances from "./Module3Creances";
import {
  FacturesTable,
  QuitusHistory,
  QuitusPanel,
  ReglementForm,
  ReglementsTable,
} from "./Module3ReglementsSections";

function createInitialPaymentForm() {
  return {
    montantDzd: "",
    modeReglement: "espece",
    numeroPiece: "",
    referencePaiement: "",
    dateReglement: new Date().toISOString().slice(0, 10),
  };
}

export default function Module3Reglements({
  activePort = "Bouharoun",
  canEdit = false,
}) {
  const [rechercheGuichet, setRechercheGuichet] = useState("");
  const [selectedClientId, setSelectedClientId] = useState(null);
  const [factureEnCoursPaiementId, setFactureEnCoursPaiementId] = useState(null);
  const [formCaisse, setFormCaisse] = useState(createInitialPaymentForm);
  const [anneeQuitus, setAnneeQuitus] = useState(String(new Date().getFullYear()));
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const { clientsList, isLoading: isLoadingClients } = useConvexUsagers({ activePort });

  useEffect(() => {
    if (clientsList.length === 0) {
      setSelectedClientId(null);
      return;
    }
    setSelectedClientId((current) =>
      current && clientsList.some((client) => client._id === current)
        ? current
        : clientsList[0]._id,
    );
  }, [clientsList]);

  const usagersTrouves = useMemo(() => {
    const query = rechercheGuichet.trim().toLocaleLowerCase("fr");
    if (!query) return clientsList;
    return clientsList.filter((client) => {
      const values = [
        client.code_client,
        client.nom_proprietaire,
        client.nom_prenom,
        ...client.embarcations.flatMap((bien) => [bien.nom_bien, bien.immatriculation]),
      ];
      return values.some((value) => value?.toLocaleLowerCase("fr").includes(query));
    });
  }, [clientsList, rechercheGuichet]);

  const usagerSelectionne = clientsList.find((client) => client._id === selectedClientId);
  const { isLoading: isAuthLoading, isAuthenticated } = useConvexAuth();
  const facturesAuthReady = !isAuthLoading && isAuthenticated;
  const facturesArgs = useMemo(
    () =>
      usagerSelectionne
        ? {
            portId: usagerSelectionne.portId,
            clientId: usagerSelectionne._id,
            limit: 500,
          }
        : "skip",
    [usagerSelectionne],
  );
  const facturesRows = useQuery(api.facturation.listFactures, facturesAuthReady ? facturesArgs : "skip");
  const facturesUsager = facturesRows || [];
  const factureEnCoursPaiement = facturesUsager.find(
    (facture) => facture._id === factureEnCoursPaiementId,
  );

  const {
    reglements: reglementsUsager,
    quitusClient,
    isLoading: isLoadingReglements,
    enregistrerReglement,
    delivrerQuitus,
  } = useConvexReglements({
    portId: usagerSelectionne?.portId,
    clientId: usagerSelectionne?._id,
    quitusAnnee: Number(anneeQuitus),
  });

  const handleOuvrirEncaissement = (facture) => {
    setFactureEnCoursPaiementId(facture._id);
    setFormCaisse({
      ...createInitialPaymentForm(),
      montantDzd: formatCentimesInput(facture.soldeRestantCentimes),
    });
    setErrorMessage("");
    setSuccessMessage("");
  };

  const handleExecuterEncaissement = async (event) => {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    if (!canEdit) {
      setErrorMessage("Action refusée : profil en consultation seule.");
      return;
    }
    if (!factureEnCoursPaiement || !usagerSelectionne?.portId) {
      setErrorMessage("Sélectionnez une facture et vérifiez son port de rattachement.");
      return;
    }

    const montantCentimes = parseDzdToCentimes(formCaisse.montantDzd);
    if (montantCentimes === null || montantCentimes <= 0) {
      setErrorMessage("Le montant versé doit être positif et comporter au plus deux décimales.");
      return;
    }
    if (montantCentimes > factureEnCoursPaiement.soldeRestantCentimes) {
      setErrorMessage("Le versement dépasse le solde de la facture.");
      return;
    }
    if (formCaisse.modeReglement !== "espece" && !formCaisse.referencePaiement.trim()) {
      setErrorMessage("La référence bancaire est obligatoire pour ce mode de règlement.");
      return;
    }
    if (formCaisse.modeReglement === "espece" && !formCaisse.numeroPiece.trim()) {
      setErrorMessage("Le numéro de pièce de caisse est obligatoire.");
      return;
    }

    const referencePaiement =
      formCaisse.modeReglement === "espece"
        ? `Pièce de caisse : ${formCaisse.numeroPiece.trim()}`
        : `${formCaisse.modeReglement.toUpperCase()} : ${formCaisse.referencePaiement.trim()}`;
    setIsSaving(true);
    try {
      await enregistrerReglement({
        portId: usagerSelectionne.portId,
        factureId: factureEnCoursPaiement._id,
        montantCentimes,
        modeReglement: formCaisse.modeReglement,
        dateReglement: formCaisse.dateReglement,
        referencePaiement,
      });
      setSuccessMessage("Règlement enregistré; le reçu a été numéroté côté serveur.");
      setFactureEnCoursPaiementId(null);
      setFormCaisse(createInitialPaymentForm());
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Erreur inattendue.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelivrerQuitus = async () => {
    if (!usagerSelectionne?.portId || !quitusClient?.estEligible || !canEdit) return;
    setErrorMessage("");
    setSuccessMessage("");
    const printWindow = window.open("", "_blank", "width=850,height=650");
    setIsSaving(true);
    try {
      await delivrerQuitus({
        portId: usagerSelectionne.portId,
        clientId: usagerSelectionne._id,
        annee: Number(anneeQuitus),
      });
      setSuccessMessage(`Quitus ${anneeQuitus} enregistré.`);
      if (printWindow) {
        printWindow.document.title = `Quitus ${usagerSelectionne.code_client}`;
        printWindow.document.body.textContent = [
          "ENTREPRISE DE GESTION DES PORTS DE PÊCHE — SGPP",
          `PORT DE ${(usagerSelectionne.port_attache || activePort).toUpperCase()}`,
          "ATTESTATION D'APUREMENT DES COMPTES (QUITUS)",
          "",
          `Usager : ${usagerSelectionne.nom_proprietaire}`,
          `Code client : ${usagerSelectionne.code_client}`,
          `Année : ${anneeQuitus}`,
          `Total facturé : ${formatMoney(quitusClient.totalFactureCentimes)}`,
          `Solde dû au moment de la délivrance : ${formatMoney(quitusClient.soldeDuCentimes)}`,
          "",
          "Attestation délivrée pour servir et valoir ce que de droit.",
          `Date : ${new Date().toLocaleDateString("fr-FR")}`,
        ].join("\n");
        printWindow.focus();
        printWindow.print();
      } else {
        setSuccessMessage("Quitus enregistré. Autorisez les fenêtres contextuelles pour l'imprimer.");
      }
    } catch (error) {
      printWindow?.close();
      setErrorMessage(error instanceof Error ? error.message : "Erreur inattendue.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {errorMessage && (
        <div role="alert" className="rounded-xl border border-red-800 bg-red-950/40 p-3 text-sm text-red-300">
          {errorMessage}
        </div>
      )}
      {successMessage && (
        <div role="status" className="rounded-xl border border-emerald-800 bg-emerald-950/40 p-3 text-sm text-emerald-300">
          {successMessage}
        </div>
      )}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-xl">
        <div className="w-full md:w-96">
          <label htmlFor="recherche-usager-caisse" className="mb-1 block text-xs font-bold text-cyan-400">
            Identifier l'usager au guichet
          </label>
          <input
            id="recherche-usager-caisse"
            type="search"
            value={rechercheGuichet}
            onChange={(event) => setRechercheGuichet(event.target.value)}
            placeholder="Nom, code client ou immatriculation…"
            className="w-full rounded-xl border border-cyan-700/80 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-cyan-400"
          />
        </div>
        <div className="flex flex-1 items-center gap-2 overflow-x-auto pb-1">
          {usagersTrouves.slice(0, 6).map((client) => (
            <button
              key={client._id}
              type="button"
              onClick={() => {
                setSelectedClientId(client._id);
                setFactureEnCoursPaiementId(null);
              }}
              aria-pressed={selectedClientId === client._id}
              className={`flex max-w-48 flex-col rounded-xl px-3 py-2 text-left text-xs font-bold ${selectedClientId === client._id ? "bg-cyan-600 text-white" : "border border-slate-800 bg-slate-950 text-slate-300 hover:bg-slate-800"}`}
            >
              <span className="font-mono">[{client.code_client}]</span>
              <span className="truncate">{client.nom_proprietaire}</span>
            </button>
          ))}
          {isLoadingClients && <span className="text-xs text-slate-400">Chargement des usagers…</span>}
        </div>
      </section>

      {usagerSelectionne && (
        <section className="space-y-5 rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-400">Compte client</span>
              <h2 className="text-xl font-black text-white">{usagerSelectionne.nom_proprietaire}</h2>
              <p className="mt-1 text-xs text-slate-400">
                Code : <span className="font-mono text-cyan-300">{usagerSelectionne.code_client}</span>
                {" · "}Port : {activePort}
              </p>
            </div>
            <QuitusPanel
              annee={anneeQuitus}
              setAnnee={setAnneeQuitus}
              quitusClient={quitusClient}
              canEdit={canEdit}
              isSaving={isSaving}
              onDelivrer={handleDelivrerQuitus}
            />
          </div>

          {factureEnCoursPaiement && (
            <ReglementForm
              facture={factureEnCoursPaiement}
              form={formCaisse}
              setForm={setFormCaisse}
              canEdit={canEdit}
              isSaving={isSaving}
              onClose={() => setFactureEnCoursPaiementId(null)}
              onSubmit={handleExecuterEncaissement}
            />
          )}

          <FacturesTable
            factures={facturesUsager}
            isLoading={facturesRows === undefined}
            canEdit={canEdit}
            onEncaisser={handleOuvrirEncaissement}
          />
          <Module3Creances
            clientId={usagerSelectionne._id}
            portId={usagerSelectionne.portId}
            uniteId={usagerSelectionne.uniteId}
            canEdit={canEdit}
          />
          <ReglementsTable
            reglements={reglementsUsager}
            isLoading={isLoadingReglements}
          />
          <QuitusHistory quitus={quitusClient?.quitus || []} annee={anneeQuitus} />
        </section>
      )}
    </div>
  );
}


/**
 * Configuration centralisée de la navigation SGPP-ERP (Sidebar + Sous-modules + RBAC UI).
 * Note : le filtrage UI reste un confort d'affichage ; l'autorité réelle est assurée
 * côté serveur par convex/lib/rbac.ts et côté requêtes par les gardes "skip".
 */

export const ROLES_RBAC = Object.freeze({
  SUPER_ADMIN: "SUPER_ADMIN",
  CHEF_PORT: "CHEF_PORT",
  AGENT_DOMAINE: "AGENT_DOMAINE",
  REGISSEUR_CAISSE: "REGISSEUR_CAISSE",
  AUDITEUR: "AUDITEUR",
});

export const ACCESS_SCOPES = Object.freeze({
  NATIONAL: "NATIONAL",
  PORT: "PORT",
});

export const ROLE_BADGES = Object.freeze({
  [ROLES_RBAC.SUPER_ADMIN]: {
    label: "Direction · Super Admin",
    shortLabel: "SUPER_ADMIN",
    tone: "accent",
    canWrite: true,
    scopeRequired: ACCESS_SCOPES.NATIONAL,
  },
  [ROLES_RBAC.CHEF_PORT]: {
    label: "Chef de Port",
    shortLabel: "CHEF_PORT",
    tone: "info",
    canWrite: true,
    scopeRequired: ACCESS_SCOPES.PORT,
  },
  [ROLES_RBAC.AGENT_DOMAINE]: {
    label: "Agent Domaine",
    shortLabel: "AGENT_DOMAINE",
    tone: "success",
    canWrite: true,
    scopeRequired: ACCESS_SCOPES.PORT,
  },
  [ROLES_RBAC.REGISSEUR_CAISSE]: {
    label: "Régisseur Caisse",
    shortLabel: "REGISSEUR_CAISSE",
    tone: "warning",
    canWrite: true,
    scopeRequired: ACCESS_SCOPES.PORT,
  },
  [ROLES_RBAC.AUDITEUR]: {
    label: "Auditeur (Lecture seule)",
    shortLabel: "AUDITEUR",
    tone: "neutral",
    canWrite: false,
    scopeRequired: ACCESS_SCOPES.NATIONAL,
  },
});

const ALL_READ_ROLES = Object.freeze(Object.values(ROLES_RBAC));
const WRITE_ROLES = Object.freeze([
  ROLES_RBAC.SUPER_ADMIN,
  ROLES_RBAC.CHEF_PORT,
  ROLES_RBAC.AGENT_DOMAINE,
  ROLES_RBAC.REGISSEUR_CAISSE,
]);
const DIRECTION_ONLY_ROLES = Object.freeze([
  ROLES_RBAC.SUPER_ADMIN,
  ROLES_RBAC.AUDITEUR,
]);

export const NAVIGATION_MODULES = Object.freeze([
  {
    id: "module-1",
    code: "M1",
    label: "Registre Domanial",
    icon: "anchor",
    defaultSubModule: "recensement",
    allowedRoles: ALL_READ_ROLES,
    badge: { text: "Port / Flotte", tone: "neutral" },
    subModules: [
      {
        id: "recensement",
        label: "Recensement & Fiche Usager",
        componentKey: "Module1Usagers",
        section: "recensement",
        requiresWrite: false,
      },
      {
        id: "embarcations",
        label: "Embarcations & Flotte",
        componentKey: "Module1Usagers",
        section: "embarcations",
        requiresWrite: false,
      },
      {
        id: "biens-domaniaux",
        label: "Biens & Terres-pleins",
        componentKey: "Module1Usagers",
        section: "biens",
        requiresWrite: false,
      },
      {
        id: "presence-trimestrielle",
        label: "Contrôle de Présence",
        componentKey: "Module1Usagers",
        section: "presence",
        requiresWrite: true,
      },
    ],
  },
  {
    id: "module-5",
    code: "M5",
    label: "Exploitation & Prestations",
    icon: "layers",
    defaultSubModule: "services",
    allowedRoles: ALL_READ_ROLES,
    badge: { text: "Opérations", tone: "info" },
    subModules: [
      {
        id: "services",
        label: "Services Portuaires",
        componentKey: "Module5Services",
        section: "services",
        requiresWrite: false,
      },
      {
        id: "prestations",
        label: "Saisie Prestation",
        componentKey: "Module5Services",
        section: "prestation-form",
        requiresWrite: true,
      },
      {
        id: "mutations",
        label: "Mutations & Sorties",
        componentKey: "Module5Services",
        section: "mutations",
        requiresWrite: true,
      },
    ],
  },
  {
    id: "module-2",
    code: "M2",
    label: "Facturation",
    icon: "file-text",
    defaultSubModule: "emission",
    allowedRoles: ALL_READ_ROLES,
    badge: { text: "DA / Centimes", tone: "neutral" },
    subModules: [
      {
        id: "emission",
        label: "Émission Factures",
        componentKey: "Module2Facturation",
        section: "emission",
        requiresWrite: true,
      },
      {
        id: "baremes",
        label: "Barèmes & Catégories",
        componentKey: "Module2Facturation",
        section: "baremes",
        requiresWrite: false,
      },
      {
        id: "journal-factures",
        label: "Journal & Validations",
        componentKey: "Module2Facturation",
        section: "journal",
        requiresWrite: false,
      },
    ],
  },
  {
    id: "module-3",
    code: "M3",
    label: "Règlements & Caisse",
    icon: "wallet",
    defaultSubModule: "guichet",
    allowedRoles: ALL_READ_ROLES,
    badge: { text: "Append-only", tone: "success" },
    subModules: [
      {
        id: "guichet",
        label: "Guichet & Encaissement",
        componentKey: "Module3Reglements",
        section: "guichet",
        requiresWrite: true,
      },
      {
        id: "quitus",
        label: "Quitus & Historique",
        componentKey: "Module3Reglements",
        section: "quitus",
        requiresWrite: false,
      },
    ],
  },
  {
    id: "module-4",
    code: "M4",
    label: "Analyses & Créances",
    icon: "bar-chart",
    defaultSubModule: "trimestres",
    allowedRoles: ALL_READ_ROLES,
    badge: { text: "Synthèse", tone: "neutral" },
    subModules: [
      {
        id: "trimestres",
        label: "Ventilation Trimestrielle",
        componentKey: "Module4Consolidation",
        section: "trimestres",
        requiresWrite: false,
      },
      {
        id: "balance-agee",
        label: "Balance Âgée & Débiteurs",
        componentKey: "Module4Consolidation",
        section: "balance",
        requiresWrite: false,
      },
      {
        id: "snapshots",
        label: "Snapshots & Clôtures",
        componentKey: "Module4Consolidation",
        section: "snapshots",
        requiresWrite: true,
      },
    ],
  },
  {
    id: "module-6",
    code: "M6",
    label: "Juridique & Contentieux",
    icon: "scale",
    defaultSubModule: "dossiers",
    allowedRoles: ALL_READ_ROLES,
    badge: { text: "Litiges", tone: "warning" },
    subModules: [
      {
        id: "dossiers",
        label: "Dossiers Contentieux",
        componentKey: "Module6Juridique",
        section: "dossiers",
        requiresWrite: false,
      },
      {
        id: "mises-en-demeure",
        label: "Mises en Demeure",
        componentKey: "Module6Juridique",
        section: "mises-en-demeure",
        requiresWrite: true,
      },
    ],
  },
  {
    id: "module-7",
    code: "M7",
    label: "Pilote Direction Générale",
    icon: "compass",
    defaultSubModule: "consolidation-nationale",
    allowedRoles: DIRECTION_ONLY_ROLES,
    badge: { text: "DG · 5 Ports", tone: "accent" },
    subModules: [
      {
        id: "consolidation-nationale",
        label: "Consolidation Nationale",
        componentKey: "Module7PiloteDG",
        section: "consolidation",
        requiresWrite: false,
      },
      {
        id: "comparatif-ports",
        label: "Comparatif Ports & Unité",
        componentKey: "Module7PiloteDG",
        section: "comparatif",
        requiresWrite: false,
      },
      {
        id: "alertes-recouvrement",
        label: "Alertes & Risques DG",
        componentKey: "Module7PiloteDG",
        section: "alertes",
        requiresWrite: false,
      },
    ],
  },
]);

export function getRoleBadge(role) {
  return ROLE_BADGES[role] ?? {
    label: "Poste non habilité",
    shortLabel: role || "INCONNU",
    tone: "danger",
    canWrite: false,
    scopeRequired: ACCESS_SCOPES.PORT,
  };
}

export function canAccessModule(profile, moduleConfig) {
  if (!profile || profile.isActive === false || !moduleConfig) return false;
  return moduleConfig.allowedRoles.includes(profile.role);
}

export function canWriteInPort(profile, targetPortId) {
  if (!profile || profile.isActive === false) return false;
  if (profile.role === ROLES_RBAC.AUDITEUR) return false;
  if (profile.role === ROLES_RBAC.SUPER_ADMIN) return true;
  if (!WRITE_ROLES.includes(profile.role)) return false;
  if (profile.niveauAcces !== ACCESS_SCOPES.PORT) return false;
  return Boolean(profile.portId && targetPortId && profile.portId === targetPortId);
}

export function getVisibleNavigation(profile) {
  if (!profile || profile.isActive === false) return [];
  return NAVIGATION_MODULES
    .filter((mod) => canAccessModule(profile, mod))
    .map((mod) => ({
      ...mod,
      subModules: mod.subModules.filter((sub) =>
        sub.requiresWrite ? profile.role !== ROLES_RBAC.AUDITEUR : true
      ),
    }));
}
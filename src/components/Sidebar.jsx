import React, { useEffect, useMemo, useState } from "react";
import {
  getRoleBadge,
  getVisibleNavigation,
  ROLES_RBAC,
} from "../config/navigationModules";
import { normalizePortCode } from "../lib/portCodes";

const ICON_MAP = Object.freeze({
  anchor: "⚓",
  layers: "❖",
  "file-text": "📄",
  wallet: "💳",
  "bar-chart": "📊",
  scale: "⚖️",
  compass: "🧭",
});

function renderModuleIcon(iconKey) {
  return ICON_MAP[iconKey] ?? "•";
}

export default function Sidebar({
  profile = null,
  activeModuleId = "module-1",
  activeSubModuleId = "recensement",
  onSelectSubModule,
  activePort = null,
  theme = "dark",
  onToggleTheme,
  collapsed = false,
  onToggleCollapse,
  isAuthLoading = false,
  isAuthenticated = false,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedModules, setExpandedModules] = useState(() => ({
    [activeModuleId]: true,
  }));

  useEffect(() => {
    if (!activeModuleId) return;
    setExpandedModules((prev) => ({
      ...prev,
      [activeModuleId]: true,
    }));
  }, [activeModuleId]);

  const roleBadge = useMemo(
    () => getRoleBadge(profile?.role),
    [profile?.role]
  );

  const visibleModules = useMemo(() => {
    if (!isAuthenticated || !profile || profile.isActive === false) {
      return [];
    }

    const baseModules = getVisibleNavigation(profile);
    const normalizedSearch = searchQuery.trim().toLowerCase();
    if (!normalizedSearch) return baseModules;

    return baseModules
      .map((mod) => {
        const moduleMatches =
          mod.label.toLowerCase().includes(normalizedSearch) ||
          mod.code.toLowerCase().includes(normalizedSearch);

        const matchingSubs = mod.subModules.filter((sub) =>
          sub.label.toLowerCase().includes(normalizedSearch)
        );

        if (!moduleMatches && matchingSubs.length === 0) return null;

        return {
          ...mod,
          subModules: moduleMatches ? mod.subModules : matchingSubs,
        };
      })
      .filter(Boolean);
  }, [isAuthenticated, profile, searchQuery]);

  const portLabel = useMemo(() => {
    if (profile?.niveauAcces === "NATIONAL" || profile?.role === ROLES_RBAC.SUPER_ADMIN) {
      const code = normalizePortCode(activePort?.codePort);
      return code ? `Direction · ${code}` : "Direction (Vue Globale)";
    }
    const code = normalizePortCode(activePort?.codePort || profile?.portCode);
    return code || "Port rattaché";
  }, [activePort, profile]);

  const handleModuleHeaderClick = (mod) => {
    if (collapsed) {
      onToggleCollapse?.();
      setExpandedModules((prev) => ({ ...prev, [mod.id]: true }));
      const targetSub = mod.subModules[0]?.id ?? mod.defaultSubModule;
      onSelectSubModule?.(mod.id, targetSub, mod.subModules[0] ?? null);
      return;
    }

    setExpandedModules((prev) => ({
      ...prev,
      [mod.id]: !prev[mod.id],
    }));
  };

  return (
    <aside
      aria-label="Navigation principale SGPP-ERP"
      className={`sgpp-sidebar ${collapsed ? "is-collapsed" : ""} theme-${theme}`}
    >
      {/* En-tête Sidebar */}
      <div className="sgpp-sidebar__header">
        <div className="sgpp-sidebar__brand">
          <span className="sgpp-sidebar__logo" aria-hidden="true">
            ⚓
          </span>
          {!collapsed && (
            <div className="sgpp-sidebar__brand-text">
              <strong>SGPP-ERP</strong>
              <span>{portLabel}</span>
            </div>
          )}
        </div>

        <button
          type="button"
          className="sgpp-sidebar__icon-btn"
          onClick={() => onToggleCollapse?.()}
          title={collapsed ? "Déplier la barre latérale" : "Replier la barre latérale"}
          aria-label={collapsed ? "Déplier la barre latérale" : "Replier la barre latérale"}
        >
          {collapsed ? "»" : "«"}
        </button>
      </div>

      {/* Badge RBAC */}
      {!collapsed && (
        <div className={`sgpp-sidebar__role tone-${roleBadge.tone}`}>
          <span className="sgpp-sidebar__role-label">{roleBadge.label}</span>
          {!roleBadge.canWrite && (
            <span className="sgpp-sidebar__readonly-tag">Lecture seule</span>
          )}
        </div>
      )}

      {/* Filtre rapide des modules / sous-modules */}
      {!collapsed && isAuthenticated && profile?.isActive !== false && (
        <div className="sgpp-sidebar__search">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrer module ou sous-module..."
            aria-label="Filtrer module ou sous-module"
          />
        </div>
      )}

      {/* Arborescence Modules & Sous-modules */}
      <nav className="sgpp-sidebar__nav">
        {isAuthLoading ? (
          <div className="sgpp-sidebar__state">Vérification de session...</div>
        ) : !isAuthenticated || !profile || profile.isActive === false ? (
          <div className="sgpp-sidebar__state">
            {!collapsed && (
              <>
                <strong>Accès verrouillé</strong>
                <span>Connexion OIDC/JWT et profil actif requis.</span>
              </>
            )}
          </div>
        ) : visibleModules.length === 0 ? (
          <div className="sgpp-sidebar__state">
            {!collapsed && <span>Aucun module correspondant.</span>}
          </div>
        ) : (
          visibleModules.map((mod) => {
            const isModuleActive = mod.id === activeModuleId;
            const isExpanded = Boolean(expandedModules[mod.id]) || Boolean(searchQuery.trim());

            return (
              <div
                key={mod.id}
                className={`sgpp-sidebar__group ${isModuleActive ? "is-active" : ""}`}
              >
                <button
                  type="button"
                  className="sgpp-sidebar__module-btn"
                  onClick={() => handleModuleHeaderClick(mod)}
                  aria-expanded={isExpanded}
                  title={collapsed ? `${mod.code} — ${mod.label}` : undefined}
                >
                  <span className="sgpp-sidebar__module-icon" aria-hidden="true">
                    {renderModuleIcon(mod.icon)}
                  </span>

                  {!collapsed && (
                    <>
                      <span className="sgpp-sidebar__module-meta">
                        <span className="sgpp-sidebar__code">{mod.code}</span>
                        <span className="sgpp-sidebar__title">{mod.label}</span>
                      </span>
                      <span
                        className={`sgpp-sidebar__chevron ${isExpanded ? "is-open" : ""}`}
                        aria-hidden="true"
                      >
                        ▾
                      </span>
                    </>
                  )}
                </button>

                {!collapsed && isExpanded && (
                  <ul className="sgpp-sidebar__sublist" role="group" aria-label={mod.label}>
                    {mod.subModules.map((sub) => {
                      const isSubActive =
                        isModuleActive && sub.id === activeSubModuleId;

                      return (
                        <li key={sub.id}>
                          <button
                            type="button"
                            className={`sgpp-sidebar__sub-btn ${
                              isSubActive ? "is-active" : ""
                            }`}
                            onClick={() => onSelectSubModule?.(mod.id, sub.id, sub)}
                          >
                            <span className="sgpp-sidebar__dot" aria-hidden="true" />
                            <span className="sgpp-sidebar__sub-label">{sub.label}</span>
                            {sub.requiresWrite && roleBadge.canWrite && (
                              <span className="sgpp-sidebar__write-tag">Édition</span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })
        )}
      </nav>

      {/* Pied Sidebar : Toggle Dark / Light */}
      <div className="sgpp-sidebar__footer">
        <button
          type="button"
          className="sgpp-sidebar__theme-btn"
          onClick={() => onToggleTheme?.()}
          title={theme === "dark" ? "Passer en thème clair" : "Passer en thème sombre"}
          aria-pressed={theme === "light"}
        >
          <span aria-hidden="true">{theme === "dark" ? "☀️" : "🌙"}</span>
          {!collapsed && (
            <span>{theme === "dark" ? "Mode Clair" : "Mode Sombre"}</span>
          )}
        </button>
      </div>
    </aside>
  );
}
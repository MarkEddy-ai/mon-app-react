import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/**
 * Adaptateur d'authentification Convex (contrat OIDC/JWT).
 *
 * Modes supportes via variables d'environnement Vite :
 * - VITE_AUTH_PROVIDER="clerk"    -> brancher @clerk/clerk-react (template "convex")
 * - VITE_AUTH_PROVIDER="auth0"    -> brancher @auth0/auth0-react (getAccessTokenSilently)
 * - VITE_AUTH_PROVIDER="keycloak" -> brancher keycloak-js / oidc-client-ts (refresh token)
 * - absent / autre                -> mode verrouille (isAuthenticated = false, queries en "skip")
 */
export function useConvexAuthAdapter() {
  const provider = (import.meta.env.VITE_AUTH_PROVIDER || "").trim().toLowerCase();
  const [state, setState] = useState(() => ({
    isLoading: false,
    isAuthenticated: false,
    error: null,
  }));

  const tokenFetcherRef = useRef(null);

  useEffect(() => {
    if (provider === "clerk" || provider === "auth0" || provider === "keycloak") {
      setState({ isLoading: false, isAuthenticated: false, error: null });
      tokenFetcherRef.current = null;
      return;
    }

    setState({ isLoading: false, isAuthenticated: false, error: null });
    tokenFetcherRef.current = null;
  }, [provider]);

  const fetchAccessToken = useCallback(async ({ forceRefreshToken = false } = {}) => {
    void forceRefreshToken;
    if (!state.isAuthenticated || typeof tokenFetcherRef.current !== "function") {
      return null;
    }
    return await tokenFetcherRef.current({ forceRefreshToken });
  }, [state.isAuthenticated]);

  return useMemo(
    () => ({
      isLoading: state.isLoading,
      isAuthenticated: state.isAuthenticated,
      fetchAccessToken,
    }),
    [state.isLoading, state.isAuthenticated, fetchAccessToken],
  );
}

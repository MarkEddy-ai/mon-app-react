import { useCallback, useMemo } from 'react'

export function useConvexAuthAdapter() {
  // Remplacer ces valeurs par l'etat reel de votre provider (ex. Clerk / Auth0 / OIDC)
  const isLoading = false
  const isAuthenticated = false

  const fetchAccessToken = useCallback(async ({ forceRefreshToken } = {}) => {
    void forceRefreshToken
    return null
  }, [])

  return useMemo(
    () => ({
      isLoading,
      isAuthenticated,
      fetchAccessToken,
    }),
    [isLoading, isAuthenticated, fetchAccessToken],
  )
}

import { matchPath, Navigate, useLocation, type Path } from 'react-router-dom'
import type { ReactNode } from 'react'
import { Flex } from '@chakra-ui/react'
import { useAuthStore } from '@/app/store'
import { getHomeRouteForRole, PANELS, type AuthRole } from '@/shared/constants/auth'
import { ROUTES } from '@/shared/constants/routes'
import { ForbiddenPage, SessionExpiredPage, LoadingSpinner } from '@/shared/components/common'

/**
 * Check if a pathname is a base route or one of its descendants. Matches as the router does:
 * case-insensitively and on whole segments, so /staffing is not within /staff.
 */
function isWithinRoute(pathname: string, baseRoute: string): boolean {
  return matchPath(`${baseRoute}/*`, pathname) !== null
}

/** Paths outside the panels, such as /profile, are open to every signed-in role. */
function canRoleOpenPath(role: string, pathname: string): boolean {
  const panel = PANELS.find(({ route }) => isWithinRoute(pathname, route))
  return !panel || panel.roles.includes(role as AuthRole)
}

interface ProtectedRouteProps {
  children: ReactNode
  requireAuth?: boolean
  allowedRoles?: AuthRole[]
}

export function ProtectedRoute({
  children,
  requireAuth = true,
  allowedRoles,
}: ProtectedRouteProps) {
  const location = useLocation()
  const { isAuthenticated, user, sessionExpired, isBootstrapping } = useAuthStore()

  if (isBootstrapping) {
    return (
      <Flex h="100vh" align="center" justify="center">
        <LoadingSpinner />
      </Flex>
    )
  }

  if (sessionExpired) {
    return <SessionExpiredPage />
  }

  if (requireAuth && !isAuthenticated) {
    const loginRoute = isWithinRoute(location.pathname, ROUTES.STAFF)
      ? ROUTES.STAFF_LOGIN
      : ROUTES.LOGIN
    return <Navigate to={loginRoute} state={{ from: location }} replace />
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role as AuthRole)) {
    return <ForbiddenPage />
  }

  return <>{children}</>
}

/**
 * Guards the login pages and alone decides where a signed-in user lands: the page they asked
 * for if their role can open it, otherwise their role's home.
 */
export function RedirectIfAuthenticated({ children }: { children: ReactNode }) {
  const { isAuthenticated, user, isBootstrapping } = useAuthStore()
  const location = useLocation()

  if (isBootstrapping) {
    return (
      <Flex h="100vh" align="center" justify="center">
        <LoadingSpinner />
      </Flex>
    )
  }

  if (!isAuthenticated || !user) {
    return <>{children}</>
  }

  const from = (location.state as { from?: Partial<Path> } | null)?.from
  if (from?.pathname && canRoleOpenPath(user.role, from.pathname)) {
    const destination = `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`
    return <Navigate to={destination} replace />
  }

  return <Navigate to={getHomeRouteForRole(user.role)} replace />
}

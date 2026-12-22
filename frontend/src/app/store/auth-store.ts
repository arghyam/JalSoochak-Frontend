import { create } from 'zustand'
import type { AuthUser, LoginRequest, LoginResponse } from '@/features/auth/services/auth-api'
import { authApi } from '@/features/auth/services/auth-api'
import { AUTH_ROLES, STAFF_ROLES } from '@/shared/constants/auth'
import { ROUTES } from '@/shared/constants/routes'
import { queryClient } from '@/shared/lib/query-client'
import { broadcastSessionEvent, type SessionEvent } from '@/shared/lib/session-channel'
import { clearSectionOfficerFilters } from '@/features/section-officer/store/section-officer-filters-store'
import { SessionChangedError } from './session-changed-error'

export interface AuthState {
  accessToken: string | null
  user: AuthUser | null
  isAuthenticated: boolean
  isBootstrapping: boolean
  loading: boolean
  error: string | null
  login: (payload: LoginRequest) => Promise<string>
  logout: () => Promise<void>
  /** Ends the session after inactivity: clears this tab, tells the others, then revokes the
   * session on the server. A tab whose account no longer owns the shared session clears only
   * itself. */
  endIdleSession: () => Promise<void>
  /** Applies a logout or expiry that happened in another tab. */
  endSessionFromOtherTab: (event: SessionEvent) => void
  bootstrap: () => Promise<void>
  updateUser: (user: AuthUser) => void
  setFromActivation: (response: LoginResponse) => string
  sessionExpired: boolean
  /** Pass `notifyOtherTabs: false` when the session may still be valid on the server, such as
   * after a refresh that failed without an auth rejection. */
  setSessionExpired: (options?: { notifyOtherTabs?: boolean }) => void
  refreshAccessToken: () => Promise<string>
}

const SIGNED_OUT_STATE = {
  accessToken: null,
  user: null,
  isAuthenticated: false,
  error: null,
  sessionExpired: false,
} satisfies Partial<AuthState>

const SESSION_EXPIRED_STATE = {
  ...SIGNED_OUT_STATE,
  sessionExpired: true,
  error: 'Session expired. Please log in again.',
} satisfies Partial<AuthState>

// Counts session ends announced by other tabs, so bootstrap() can tell that one happened while
// its refresh was in flight.
let sessionEndsFromOtherTabs = 0

/** Only a sign-in replaces the shared refresh cookie, so the last account to sign in owns it. */
export const SESSION_OWNER_STORAGE_KEY = 'session-owner'

/** Identifies the account a session belongs to. */
export function getAccountScope(user: AuthUser): string {
  return JSON.stringify([user.tenantId, user.personId, user.role])
}

function isSameIdentity(a: AuthUser, b: AuthUser): boolean {
  return getAccountScope(a) === getAccountScope(b)
}

function recordSessionOwner(user: AuthUser): void {
  try {
    // Cleared first so a failed write, such as on a full quota, can't leave an earlier account
    // as the owner.
    localStorage.removeItem(SESSION_OWNER_STORAGE_KEY)
    localStorage.setItem(SESSION_OWNER_STORAGE_KEY, getAccountScope(user))
  } catch {
    // Storage unavailable or full: every tab counts as the owner, so an idle tab always revokes
    // the session, even if that signs out a newer account.
  }
}

function ownsSharedSession(user: AuthUser): boolean {
  try {
    const owner = localStorage.getItem(SESSION_OWNER_STORAGE_KEY)
    return owner === null || owner === getAccountScope(user)
  } catch {
    return true
  }
}

function clearSessionData(): void {
  queryClient.clear()
  clearSectionOfficerFilters()
  document.title = 'JalSoochak'
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  accessToken: null,
  user: null,
  isAuthenticated: false,
  isBootstrapping: true,
  loading: false,
  error: null,
  sessionExpired: false,

  login: async (payload: LoginRequest) => {
    set({ loading: true, error: null, sessionExpired: false })
    try {
      const { user, accessToken } = await authApi.login(payload)
      recordSessionOwner(user)

      set({
        accessToken,
        user,
        isAuthenticated: true,
        loading: false,
        error: null,
      })

      if (user.role === AUTH_ROLES.SUPER_ADMIN || user.role === AUTH_ROLES.SUPER_STATE_ADMIN) {
        return '/super-user'
      } else if (user.role === AUTH_ROLES.STATE_ADMIN) {
        return '/state-admin'
      } else if (STAFF_ROLES.includes(user.role as (typeof STAFF_ROLES)[number])) {
        return ROUTES.STAFF
      } else {
        return '/'
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to login. Please try again.'
      set({
        loading: false,
        error: message,
        accessToken: null,
        user: null,
        isAuthenticated: false,
      })
      throw error
    }
  },

  logout: async () => {
    try {
      await authApi.logout()
    } catch (error) {
      console.warn('Logout API call failed; clearing local session anyway.', error)
    }

    clearSessionData()
    set(SIGNED_OUT_STATE)
    broadcastSessionEvent('logout')
  },

  endIdleSession: async () => {
    const { user } = get()
    clearSessionData()
    set(SESSION_EXPIRED_STATE)
    // Another account signed in after this tab, so the shared session is theirs to keep.
    if (user && !ownsSharedSession(user)) return
    broadcastSessionEvent('session-expired')
    try {
      await authApi.logout()
    } catch (error) {
      console.warn('Logout API call failed after the idle timeout.', error)
    }
  },

  endSessionFromOtherTab: (event: SessionEvent) => {
    sessionEndsFromOtherTabs += 1
    if (!get().isAuthenticated) return
    clearSessionData()
    set(event === 'logout' ? SIGNED_OUT_STATE : SESSION_EXPIRED_STATE)
  },

  bootstrap: async () => {
    const sessionEndsBefore = sessionEndsFromOtherTabs
    try {
      const { user, accessToken } = await authApi.refresh()
      // Another tab ended the session while the refresh was in flight.
      if (sessionEndsFromOtherTabs !== sessionEndsBefore) {
        set({ ...SIGNED_OUT_STATE, isBootstrapping: false })
        return
      }
      set({
        isBootstrapping: false,
        accessToken,
        user,
        isAuthenticated: true,
        sessionExpired: false,
        error: null,
      })
    } catch {
      // A failed bootstrap just means "not logged in" — the default state on a
      // fresh load, with nothing to purge. Clearing the query cache here races
      // with in-flight page-gating queries (e.g. the single-tenant dashboard's
      // tenants query) and can strand them mid-fetch, leaving the page on an
      // infinite spinner. Cache/filter cleanup belongs only in real session
      // transitions (logout, setSessionExpired, refresh failure).
      set({
        isBootstrapping: false,
        accessToken: null,
        user: null,
        isAuthenticated: false,
      })
    }
  },

  setSessionExpired: ({ notifyOtherTabs = true } = {}) => {
    clearSessionData()
    set(SESSION_EXPIRED_STATE)
    if (notifyOtherTabs) broadcastSessionEvent('session-expired')
  },

  updateUser: (user: AuthUser) => {
    set({ user })
  },

  setFromActivation: ({ user, accessToken }: LoginResponse) => {
    const previousUser = get().user
    if (previousUser && !isSameIdentity(previousUser, user)) clearSessionData()
    recordSessionOwner(user)
    set({ accessToken, user, isAuthenticated: true, error: null, sessionExpired: false })
    if (user.role === AUTH_ROLES.SUPER_ADMIN || user.role === AUTH_ROLES.SUPER_STATE_ADMIN)
      return '/super-user'
    if (user.role === AUTH_ROLES.STATE_ADMIN) return '/state-admin'
    if (STAFF_ROLES.includes(user.role as (typeof STAFF_ROLES)[number])) return ROUTES.STAFF
    return '/'
  },

  refreshAccessToken: async () => {
    const { user, accessToken } = get()
    if (!user) throw new SessionChangedError('signedOut')
    // Every sign-in and sign-out replaces the token, so a new one means this session has ended.
    const isSameSession = () => get().accessToken === accessToken

    let session: LoginResponse
    try {
      session = await authApi.refresh()
    } catch (error) {
      // The session this refresh was for has already ended, so it didn't expire.
      if (!isSameSession()) throw new SessionChangedError('signedOut')
      clearSectionOfficerFilters()
      set({
        accessToken: null,
        user: null,
        isAuthenticated: false,
      })
      throw error
    }

    if (!isSameSession()) throw new SessionChangedError('signedOut')
    // The refresh cookie is shared, so another tab may have signed in as someone else. Sign out
    // only this tab: the cookie still holds that tab's valid session.
    if (!isSameIdentity(user, session.user)) {
      clearSessionData()
      set(SIGNED_OUT_STATE)
      throw new SessionChangedError('identityChanged')
    }

    set({
      accessToken: session.accessToken,
      user: session.user,
      isAuthenticated: true,
      sessionExpired: false,
    })
    return session.accessToken
  },
}))

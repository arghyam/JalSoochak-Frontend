import { describe, expect, it, jest, beforeEach, afterEach } from '@jest/globals'
import { authApi } from '@/features/auth/services/auth-api'
import type { AuthUser } from '@/features/auth/services/auth-api'
import { AUTH_ROLES } from '@/shared/constants/auth'
import { ROUTES } from '@/shared/constants/routes'
import { queryClient } from '@/shared/lib/query-client'
import { broadcastSessionEvent } from '@/shared/lib/session-channel'
import { getAccountScope, SESSION_OWNER_STORAGE_KEY, useAuthStore } from './auth-store'
import { SessionChangedError } from './session-changed-error'

jest.mock('@/features/auth/services/auth-api', () => ({
  authApi: {
    login: jest.fn(),
    logout: jest.fn(),
    refresh: jest.fn(),
  },
}))

jest.mock('@/features/section-officer/store/section-officer-filters-store', () => ({
  clearSectionOfficerFilters: jest.fn(),
}))

jest.mock('@/shared/lib/session-channel', () => ({
  broadcastSessionEvent: jest.fn(),
}))

import { clearSectionOfficerFilters } from '@/features/section-officer/store/section-officer-filters-store'

const mockedAuth = jest.mocked(authApi)
const mockedClearFilters = jest.mocked(clearSectionOfficerFilters)
const mockedBroadcast = jest.mocked(broadcastSessionEvent)

const stateAdminUser: AuthUser = {
  id: '1',
  name: 'Admin',
  role: AUTH_ROLES.STATE_ADMIN,
  phoneNumber: '111',
  tenantId: '10',
  tenantCode: 'MH',
  personId: 'p1',
}

function signIn(user: AuthUser = stateAdminUser) {
  useAuthStore.setState({ accessToken: 'x', user, isAuthenticated: true })
}

function resetStoreSlice() {
  useAuthStore.setState({
    accessToken: null,
    user: null,
    isAuthenticated: false,
    isBootstrapping: false,
    loading: false,
    error: null,
    sessionExpired: false,
  })
}

describe('useAuthStore', () => {
  const originalTitle = document.title

  beforeEach(() => {
    jest.clearAllMocks()
    resetStoreSlice()
    localStorage.clear()
  })

  afterEach(() => {
    document.title = originalTitle
    jest.restoreAllMocks()
  })

  it('login succeeds and returns state-admin path for state admin role', async () => {
    mockedAuth.login.mockResolvedValue({
      user: stateAdminUser,
      accessToken: 'tok',
    })

    const path = await useAuthStore.getState().login({
      email: 'a@x.com',
      password: 'secret',
    })

    expect(path).toBe('/state-admin')
    expect(useAuthStore.getState().isAuthenticated).toBe(true)
    expect(useAuthStore.getState().accessToken).toBe('tok')
    expect(useAuthStore.getState().error).toBeNull()
    expect(localStorage.getItem(SESSION_OWNER_STORAGE_KEY)).toBe(getAccountScope(stateAdminUser))
  })

  it.each([
    { role: AUTH_ROLES.SECTION_OFFICER, expected: ROUTES.STAFF, label: 'SECTION_OFFICER' },
    { role: AUTH_ROLES.SUPER_ADMIN, expected: ROUTES.SUPER_ADMIN, label: 'SUPER_ADMIN' },
    {
      role: AUTH_ROLES.SUPER_STATE_ADMIN,
      expected: ROUTES.SUPER_ADMIN,
      label: 'SUPER_STATE_ADMIN',
    },
    { role: 'UNKNOWN' as AuthUser['role'], expected: '/', label: 'UNKNOWN' },
  ])('login returns $expected for $label', async ({ role, expected }) => {
    mockedAuth.login.mockResolvedValue({
      user: { ...stateAdminUser, role },
      accessToken: 't',
    })

    const path = await useAuthStore.getState().login({
      email: 'a@x.com',
      password: 'secret',
    })

    expect(path).toBe(expected)
  })

  it('login records error and clears session on failure', async () => {
    mockedAuth.login.mockRejectedValue(new Error('bad creds'))

    await expect(
      useAuthStore.getState().login({ email: 'a@x.com', password: 'x' })
    ).rejects.toThrow('bad creds')

    expect(useAuthStore.getState().isAuthenticated).toBe(false)
    expect(useAuthStore.getState().error).toBe('bad creds')
  })

  it('bootstrap sets authenticated state when refresh succeeds', async () => {
    mockedAuth.refresh.mockResolvedValue({
      user: stateAdminUser,
      accessToken: 'refreshed',
    })

    await useAuthStore.getState().bootstrap()

    expect(useAuthStore.getState().isBootstrapping).toBe(false)
    expect(useAuthStore.getState().isAuthenticated).toBe(true)
    expect(useAuthStore.getState().accessToken).toBe('refreshed')
  })

  it('bootstrap stays signed out when another tab ends the session during the refresh', async () => {
    useAuthStore.setState({ isBootstrapping: true })
    mockedAuth.refresh.mockImplementation(async () => {
      useAuthStore.getState().endSessionFromOtherTab('logout')
      return { user: stateAdminUser, accessToken: 'late' }
    })

    await useAuthStore.getState().bootstrap()

    expect(useAuthStore.getState()).toMatchObject({
      isBootstrapping: false,
      isAuthenticated: false,
      accessToken: null,
      user: null,
    })
  })

  it('bootstrap ignores a session end that happened before it started', async () => {
    useAuthStore.getState().endSessionFromOtherTab('session-expired')
    mockedAuth.refresh.mockResolvedValue({ user: stateAdminUser, accessToken: 'fresh' })

    await useAuthStore.getState().bootstrap()

    expect(useAuthStore.getState().isAuthenticated).toBe(true)
  })

  it('bootstrap clears session state when refresh fails', async () => {
    mockedAuth.refresh.mockRejectedValue(new Error('expired'))

    await useAuthStore.getState().bootstrap()

    expect(useAuthStore.getState().isBootstrapping).toBe(false)
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
  })

  // Regression: a failed bootstrap must NOT purge the query cache or persisted
  // filters. Doing so races with in-flight page-gating queries (e.g. the
  // single-tenant dashboard's tenants query) and strands the page on an
  // infinite spinner. See auth-store.ts bootstrap() catch.
  it('bootstrap does not clear the query cache when refresh fails', async () => {
    const clearSpy = jest.spyOn(queryClient, 'clear')
    mockedAuth.refresh.mockRejectedValue(new Error('expired'))

    await useAuthStore.getState().bootstrap()

    expect(clearSpy).not.toHaveBeenCalled()
    clearSpy.mockRestore()
  })

  it('bootstrap does not clear section officer filters when refresh fails', async () => {
    mockedAuth.refresh.mockRejectedValue(new Error('expired'))

    await useAuthStore.getState().bootstrap()

    expect(mockedClearFilters).not.toHaveBeenCalled()
  })

  it('logout clears auth state and resets document title', async () => {
    useAuthStore.setState({
      accessToken: 'x',
      user: stateAdminUser,
      isAuthenticated: true,
    })
    document.title = 'Other'
    mockedAuth.logout.mockResolvedValue(undefined)
    const clearSpy = jest.spyOn(queryClient, 'clear')

    await useAuthStore.getState().logout()

    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(document.title).toBe('JalSoochak')
    expect(mockedClearFilters).toHaveBeenCalled()
    expect(clearSpy).toHaveBeenCalled()
    expect(mockedBroadcast).toHaveBeenCalledWith('logout')
    clearSpy.mockRestore()
  })

  it('setSessionExpired clears tokens and flags session', () => {
    useAuthStore.setState({
      accessToken: 'x',
      user: stateAdminUser,
      isAuthenticated: true,
    })
    document.title = 'X'

    useAuthStore.getState().setSessionExpired()

    expect(useAuthStore.getState().sessionExpired).toBe(true)
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
    expect(useAuthStore.getState().error).toMatch(/Session expired/i)
    expect(document.title).toBe('JalSoochak')
    expect(mockedClearFilters).toHaveBeenCalled()
    expect(mockedBroadcast).toHaveBeenCalledWith('session-expired')
  })

  it('setSessionExpired can expire only this tab', () => {
    signIn()

    useAuthStore.getState().setSessionExpired({ notifyOtherTabs: false })

    expect(useAuthStore.getState().sessionExpired).toBe(true)
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
    expect(mockedBroadcast).not.toHaveBeenCalled()
  })

  it('refreshAccessToken rethrows and clears auth on failure', async () => {
    signIn()
    mockedAuth.refresh.mockRejectedValue(new Error('nope'))

    await expect(useAuthStore.getState().refreshAccessToken()).rejects.toThrow('nope')
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
  })

  it('login uses generic message when thrown value is not an Error', async () => {
    mockedAuth.login.mockRejectedValue('string-failure')

    await expect(useAuthStore.getState().login({ email: 'a', password: 'b' })).rejects.toBe(
      'string-failure'
    )
    expect(useAuthStore.getState().error).toBe('Unable to login. Please try again.')
  })

  it('refreshAccessToken updates session on success', async () => {
    signIn()
    mockedAuth.refresh.mockResolvedValue({
      user: stateAdminUser,
      accessToken: 'new',
    })
    const token = await useAuthStore.getState().refreshAccessToken()
    expect(token).toBe('new')
    expect(useAuthStore.getState().isAuthenticated).toBe(true)
    expect(useAuthStore.getState().accessToken).toBe('new')
  })

  it('updateUser replaces user in state', () => {
    useAuthStore.setState({ user: stateAdminUser })
    const next = { ...stateAdminUser, name: 'Updated' }
    useAuthStore.getState().updateUser(next)
    expect(useAuthStore.getState().user?.name).toBe('Updated')
  })

  it('setFromActivation returns route by role and sets session', () => {
    const path = useAuthStore.getState().setFromActivation({
      user: { ...stateAdminUser, role: AUTH_ROLES.SUPER_ADMIN },
      accessToken: 'act',
    })
    expect(path).toBe('/super-user')
    expect(useAuthStore.getState().isAuthenticated).toBe(true)
    expect(useAuthStore.getState().accessToken).toBe('act')
  })

  it('logout ignores API errors and still clears session', async () => {
    useAuthStore.setState({ accessToken: 'x', user: stateAdminUser, isAuthenticated: true })
    mockedAuth.logout.mockRejectedValue(new Error('network'))

    await useAuthStore.getState().logout()

    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(useAuthStore.getState().user).toBeNull()
  })

  describe('endIdleSession', () => {
    it('expires this tab and tells the others before revoking the server session', async () => {
      signIn()
      const clearSpy = jest.spyOn(queryClient, 'clear')
      let signedInAtLogout: boolean | undefined
      mockedAuth.logout.mockImplementation(async () => {
        signedInAtLogout = useAuthStore.getState().isAuthenticated
      })

      await useAuthStore.getState().endIdleSession()

      expect(signedInAtLogout).toBe(false)
      expect(mockedBroadcast).toHaveBeenCalledWith('session-expired')
      expect(mockedBroadcast.mock.invocationCallOrder[0]).toBeLessThan(
        mockedAuth.logout.mock.invocationCallOrder[0]
      )
      expect(useAuthStore.getState().sessionExpired).toBe(true)
      expect(useAuthStore.getState().user).toBeNull()
      expect(clearSpy).toHaveBeenCalled()
      expect(mockedClearFilters).toHaveBeenCalled()
    })

    it('ends the shared session when this account signed in last', async () => {
      signIn()
      localStorage.setItem(SESSION_OWNER_STORAGE_KEY, getAccountScope(stateAdminUser))

      await useAuthStore.getState().endIdleSession()

      expect(mockedBroadcast).toHaveBeenCalledWith('session-expired')
      expect(mockedAuth.logout).toHaveBeenCalled()
    })

    it('clears only this tab when another account signed in since', async () => {
      signIn()
      const clearSpy = jest.spyOn(queryClient, 'clear')
      localStorage.setItem(
        SESSION_OWNER_STORAGE_KEY,
        getAccountScope({ ...stateAdminUser, personId: 'p2' })
      )

      await useAuthStore.getState().endIdleSession()

      expect(useAuthStore.getState()).toMatchObject({ user: null, sessionExpired: true })
      expect(clearSpy).toHaveBeenCalled()
      expect(mockedBroadcast).not.toHaveBeenCalled()
      expect(mockedAuth.logout).not.toHaveBeenCalled()
    })

    it('drops the earlier owner when recording the new one fails', async () => {
      localStorage.setItem(
        SESSION_OWNER_STORAGE_KEY,
        getAccountScope({ ...stateAdminUser, personId: 'p2' })
      )
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError')
      })
      mockedAuth.login.mockResolvedValue({ user: stateAdminUser, accessToken: 'tok' })

      await useAuthStore.getState().login({ email: 'a@x.com', password: 'secret' })
      await useAuthStore.getState().endIdleSession()

      expect(localStorage.getItem(SESSION_OWNER_STORAGE_KEY)).toBeNull()
      expect(mockedBroadcast).toHaveBeenCalledWith('session-expired')
      expect(mockedAuth.logout).toHaveBeenCalled()
    })

    it('ignores a failed server logout', async () => {
      signIn()
      jest.spyOn(console, 'warn').mockImplementation(() => {})
      mockedAuth.logout.mockRejectedValue(new Error('network'))

      await expect(useAuthStore.getState().endIdleSession()).resolves.toBeUndefined()
      expect(useAuthStore.getState().sessionExpired).toBe(true)
    })
  })

  describe('endSessionFromOtherTab', () => {
    it('signs this tab out on logout without broadcasting or calling the server', () => {
      signIn()
      const clearSpy = jest.spyOn(queryClient, 'clear')

      useAuthStore.getState().endSessionFromOtherTab('logout')

      expect(useAuthStore.getState().isAuthenticated).toBe(false)
      expect(useAuthStore.getState().sessionExpired).toBe(false)
      expect(clearSpy).toHaveBeenCalled()
      expect(mockedBroadcast).not.toHaveBeenCalled()
      expect(mockedAuth.logout).not.toHaveBeenCalled()
    })

    it('flags this tab as expired on session-expired', () => {
      signIn()

      useAuthStore.getState().endSessionFromOtherTab('session-expired')

      expect(useAuthStore.getState().isAuthenticated).toBe(false)
      expect(useAuthStore.getState().sessionExpired).toBe(true)
      expect(mockedBroadcast).not.toHaveBeenCalled()
    })

    it('leaves a signed-out tab untouched', () => {
      const clearSpy = jest.spyOn(queryClient, 'clear')

      useAuthStore.getState().endSessionFromOtherTab('session-expired')

      expect(useAuthStore.getState().sessionExpired).toBe(false)
      expect(clearSpy).not.toHaveBeenCalled()
      expect(mockedClearFilters).not.toHaveBeenCalled()
    })
  })

  describe('refreshAccessToken session guards', () => {
    it('refuses to refresh without a signed-in user', async () => {
      await expect(useAuthStore.getState().refreshAccessToken()).rejects.toMatchObject({
        name: 'SessionChangedError',
        kind: 'signedOut',
      })
      expect(mockedAuth.refresh).not.toHaveBeenCalled()
    })

    it.each([
      { field: 'personId', change: { personId: 'p2' } },
      { field: 'tenantId', change: { tenantId: '20' } },
      { field: 'role', change: { role: AUTH_ROLES.SUPER_ADMIN } },
    ])('signs only this tab out when the $field changed', async ({ change }) => {
      signIn()
      const clearSpy = jest.spyOn(queryClient, 'clear')
      mockedAuth.refresh.mockResolvedValue({
        user: { ...stateAdminUser, ...change },
        accessToken: 'other-user',
      })

      const error = await useAuthStore
        .getState()
        .refreshAccessToken()
        .catch((e: unknown) => e)

      expect(error).toBeInstanceOf(SessionChangedError)
      expect((error as SessionChangedError).kind).toBe('identityChanged')
      expect(useAuthStore.getState()).toMatchObject({
        accessToken: null,
        user: null,
        isAuthenticated: false,
        sessionExpired: false,
      })
      expect(clearSpy).toHaveBeenCalled()
      expect(mockedClearFilters).toHaveBeenCalled()
      expect(mockedBroadcast).not.toHaveBeenCalled()
      expect(mockedAuth.logout).not.toHaveBeenCalled()
    })

    it('does not restore a session that ended while the refresh was in flight', async () => {
      signIn()
      mockedAuth.refresh.mockImplementation(async () => {
        useAuthStore.setState({ accessToken: null, user: null, isAuthenticated: false })
        return { user: stateAdminUser, accessToken: 'late' }
      })

      await expect(useAuthStore.getState().refreshAccessToken()).rejects.toMatchObject({
        kind: 'signedOut',
      })
      expect(useAuthStore.getState().accessToken).toBeNull()
      expect(useAuthStore.getState().isAuthenticated).toBe(false)
    })

    it.each([
      { case: 'the same user', user: stateAdminUser },
      { case: 'another user', user: { ...stateAdminUser, personId: 'p2' } },
    ])(
      'keeps a sign-in as $case made while the refresh was in flight',
      async ({ user: newUser }) => {
        signIn()
        const clearSpy = jest.spyOn(queryClient, 'clear')
        mockedAuth.refresh.mockImplementation(async () => {
          useAuthStore.setState({ accessToken: 'newer', user: newUser, isAuthenticated: true })
          return { user: stateAdminUser, accessToken: 'stale' }
        })

        await expect(useAuthStore.getState().refreshAccessToken()).rejects.toMatchObject({
          kind: 'signedOut',
        })
        expect(useAuthStore.getState()).toMatchObject({
          accessToken: 'newer',
          user: newUser,
          isAuthenticated: true,
        })
        expect(clearSpy).not.toHaveBeenCalled()
      }
    )

    it('keeps a sign-in made while a failing refresh was in flight', async () => {
      signIn()
      mockedAuth.refresh.mockImplementation(async () => {
        useAuthStore.setState({ accessToken: 'newer', user: stateAdminUser, isAuthenticated: true })
        throw new Error('revoked')
      })

      await expect(useAuthStore.getState().refreshAccessToken()).rejects.toMatchObject({
        kind: 'signedOut',
      })
      expect(useAuthStore.getState()).toMatchObject({
        accessToken: 'newer',
        isAuthenticated: true,
      })
      expect(mockedClearFilters).not.toHaveBeenCalled()
    })

    it('reports a refresh that failed after sign-out as signedOut', async () => {
      signIn()
      mockedAuth.refresh.mockImplementation(async () => {
        useAuthStore.setState({ accessToken: null, user: null, isAuthenticated: false })
        throw new Error('revoked')
      })

      await expect(useAuthStore.getState().refreshAccessToken()).rejects.toMatchObject({
        kind: 'signedOut',
      })
    })
  })

  describe('setFromActivation cache handling', () => {
    it('clears cached data when a different user signs in', () => {
      signIn()
      const clearSpy = jest.spyOn(queryClient, 'clear')

      useAuthStore.getState().setFromActivation({
        user: { ...stateAdminUser, personId: 'p2' },
        accessToken: 'act',
      })

      expect(clearSpy).toHaveBeenCalled()
      expect(mockedClearFilters).toHaveBeenCalled()
      expect(useAuthStore.getState().user?.personId).toBe('p2')
      expect(localStorage.getItem(SESSION_OWNER_STORAGE_KEY)).toBe(
        getAccountScope({ ...stateAdminUser, personId: 'p2' })
      )
    })

    it('keeps the cache when the same user signs in again', () => {
      signIn()
      const clearSpy = jest.spyOn(queryClient, 'clear')

      useAuthStore.getState().setFromActivation({ user: stateAdminUser, accessToken: 'act' })

      expect(clearSpy).not.toHaveBeenCalled()
    })

    it('keeps the cache when nobody was signed in', () => {
      const clearSpy = jest.spyOn(queryClient, 'clear')

      useAuthStore.getState().setFromActivation({ user: stateAdminUser, accessToken: 'act' })

      expect(clearSpy).not.toHaveBeenCalled()
    })
  })
})

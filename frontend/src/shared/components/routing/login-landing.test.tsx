import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals'
import '@testing-library/jest-dom/jest-globals'
import { ChakraProvider } from '@chakra-ui/react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import '@/app/i18n'
import theme from '@/app/theme'
import { useAuthStore } from '@/app/store'
import { LoginPage } from '@/features/auth/components/login/login-page'
import { authApi, type AuthUser } from '@/features/auth/services/auth-api'
import { Sidebar } from '@/shared/components/layout/sidebar'
import {
  AUTH_ROLES,
  STATE_ADMIN_PANEL_ROLES,
  SUPER_ADMIN_PANEL_ROLES,
  type AuthRole,
} from '@/shared/constants/auth'
import { ROUTES } from '@/shared/constants/routes'
import { ProtectedRoute, RedirectIfAuthenticated } from './ProtectedRoute'

jest.mock('@/features/auth/components/login/forgot-password-modal', () => ({
  ForgotPasswordModal: () => null,
}))

const originalRequest = globalThis.Request

function buildUser(role: AuthRole): AuthUser {
  return {
    id: role,
    name: 'Jane Doe',
    role,
    phoneNumber: '9999999999',
    tenantId: '1',
    tenantCode: 'AS',
    personId: role,
  }
}

function renderApp(initialPath: string) {
  const panel = (allowedRoles: AuthRole[]) => (
    <ProtectedRoute allowedRoles={allowedRoles}>
      <Sidebar />
    </ProtectedRoute>
  )
  const router = createMemoryRouter(
    [
      {
        path: ROUTES.LOGIN,
        element: (
          <RedirectIfAuthenticated>
            <LoginPage />
          </RedirectIfAuthenticated>
        ),
      },
      { path: `${ROUTES.SUPER_ADMIN}/*`, element: panel(SUPER_ADMIN_PANEL_ROLES) },
      { path: `${ROUTES.STATE_ADMIN}/*`, element: panel(STATE_ADMIN_PANEL_ROLES) },
    ],
    { initialEntries: [initialPath] }
  )
  render(
    <ChakraProvider theme={theme}>
      <RouterProvider router={router} />
    </ChakraProvider>
  )
  return router
}

async function logInAs(role: AuthRole) {
  jest.spyOn(authApi, 'login').mockResolvedValue({ user: buildUser(role), accessToken: 'token' })
  const user = userEvent.setup()
  await user.type(await screen.findByPlaceholderText('Enter your email'), 'user@test.com')
  await user.type(screen.getByPlaceholderText('Enter your password'), 'pass')
  await user.click(screen.getByRole('button', { name: 'Log in' }))
  await screen.findByRole('button', { name: /jane doe/i })
}

async function logOut() {
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: /jane doe/i }))
  await user.click(await screen.findByText('Logout'))
  await screen.findByPlaceholderText('Enter your email')
}

describe('login landing', () => {
  beforeAll(() => {
    // The data router builds a Request per navigation, which jsdom doesn't provide.
    globalThis.Request = class {
      method = 'GET'
      url: string
      signal: AbortSignal | null | undefined
      constructor(url: string, init?: RequestInit) {
        this.url = url
        this.signal = init?.signal
      }
    } as unknown as typeof Request
  })

  afterAll(() => {
    globalThis.Request = originalRequest
  })

  beforeEach(() => {
    jest.restoreAllMocks()
    jest.spyOn(authApi, 'logout').mockResolvedValue(undefined)
    useAuthStore.setState({
      accessToken: null,
      user: null,
      isAuthenticated: false,
      isBootstrapping: false,
      sessionExpired: false,
    })
  })

  it('returns to the requested page when the role allows it', async () => {
    const router = renderApp(`${ROUTES.STATE_ADMIN_STATE_UT_ADMINS}?page=2`)

    await logInAs(AUTH_ROLES.STATE_ADMIN)

    expect(router.state.location).toMatchObject({
      pathname: ROUTES.STATE_ADMIN_STATE_UT_ADMINS,
      search: '?page=2',
    })
  })

  it("lands on the role's home when the role cannot open the requested page", async () => {
    const router = renderApp(ROUTES.SUPER_ADMIN_CONFIGURATION)

    await logInAs(AUTH_ROLES.STATE_ADMIN)

    expect(router.state.location.pathname).toBe(ROUTES.STATE_ADMIN)
  })

  it.each([
    [AUTH_ROLES.STATE_ADMIN, ROUTES.STATE_ADMIN_HIERARCHY],
    [AUTH_ROLES.SUPER_ADMIN, ROUTES.SUPER_ADMIN],
  ])('after the session expires on a state-admin page, %s lands on %s', async (role, landing) => {
    useAuthStore.setState({ sessionExpired: true })
    const router = renderApp(ROUTES.STATE_ADMIN_HIERARCHY)

    await userEvent.setup().click(screen.getByRole('link', { name: /go to login/i }))
    await logInAs(role)

    expect(router.state.location.pathname).toBe(landing)
  })

  it.each([AUTH_ROLES.STATE_ADMIN, AUTH_ROLES.SUPER_STATE_ADMIN])(
    'forgets the last page after an explicit logout, then login as %s',
    async (nextRole) => {
      useAuthStore.setState({
        accessToken: 'token',
        user: buildUser(AUTH_ROLES.STATE_ADMIN),
        isAuthenticated: true,
      })
      const router = renderApp(ROUTES.STATE_ADMIN_HIERARCHY)

      await logOut()
      await waitFor(() => expect(router.state.location.state).toBeNull())
      await logInAs(nextRole)

      expect(router.state.location.pathname).toBe(
        nextRole === AUTH_ROLES.STATE_ADMIN ? ROUTES.STATE_ADMIN : ROUTES.SUPER_ADMIN
      )
    }
  )
})

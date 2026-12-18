import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import { AccountActivationPage } from './activate-account-page'
import { authApi, InviteError } from '@/features/auth/services/auth-api'

const mockNavigate = jest.fn()
jest.mock('react-router-dom', () => {
  const actual = jest.requireActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useSearchParams: () => [new URLSearchParams('token=test-token')],
  }
})
jest.mock('@/features/auth/services/auth-api', () => ({
  ...jest.requireActual('@/features/auth/services/auth-api'),
  authApi: { getInviteInfo: jest.fn(), activateAccount: jest.fn() },
}))
jest.mock('@/app/store/auth-store', () => ({
  useAuthStore: (selector: (state: { setFromActivation: (x: unknown) => string }) => unknown) =>
    selector({ setFromActivation: () => '/dashboard' }),
}))
const mockAddToast = jest.fn()
jest.mock('@/shared/hooks/use-toast', () => ({
  useToast: () => ({ toasts: [], removeToast: jest.fn(), addToast: mockAddToast }),
}))

const INVITE = {
  email: 'test@example.com',
  firstName: 'Jane',
  lastName: 'Doe',
  phoneNumber: '9999999999',
}

async function goToProfileStep() {
  await waitFor(() => expect(screen.getByDisplayValue('test@example.com')).toBeInTheDocument())
  fireEvent.change(screen.getByPlaceholderText('Enter your password'), {
    target: { value: 'Aa1@abcd' },
  })
  fireEvent.change(screen.getByPlaceholderText('Re-enter your password'), {
    target: { value: 'Aa1@abcd' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
}

describe('AccountActivationPage', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('loads invite and enables next after valid password inputs', async () => {
    ;(authApi.getInviteInfo as jest.Mock).mockResolvedValue({
      email: 'test@example.com',
      firstName: 'Jane',
      lastName: 'Doe',
      phoneNumber: '9999999999',
      role: 'STATE_ADMIN',
      tenantName: 'X',
    })
    renderWithProviders(<AccountActivationPage />)
    await waitFor(() => expect(screen.getByDisplayValue('test@example.com')).toBeInTheDocument())
    fireEvent.change(screen.getByPlaceholderText('Enter your password'), {
      target: { value: 'Aa1@abcd' },
    })
    fireEvent.change(screen.getByPlaceholderText('Re-enter your password'), {
      target: { value: 'Aa1@abcd' },
    })
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled()
  })

  it('sets the translated page title', async () => {
    ;(authApi.getInviteInfo as jest.Mock).mockResolvedValue(INVITE)
    renderWithProviders(<AccountActivationPage />)
    await waitFor(() => expect(document.title).toBe('Activate Account | JalSoochak'))
  })

  it.each([
    ['invalidLink', 'Invalid or expired invite link.'],
    ['alreadyActivated', 'This account is already activated. Please log in.'],
  ] as const)(
    'shows the translated %s message when the invite lookup fails',
    async (kind, text) => {
      ;(authApi.getInviteInfo as jest.Mock).mockRejectedValue(new InviteError(kind, 'Server text'))

      renderWithProviders(<AccountActivationPage />)

      expect(await screen.findByRole('alert')).toHaveTextContent(text)
      expect(screen.queryByText('Server text')).toBeNull()
    }
  )

  it('shows a generic translated message when the invite lookup fails unexpectedly', async () => {
    ;(authApi.getInviteInfo as jest.Mock).mockRejectedValue(new Error('Network Error'))

    renderWithProviders(<AccountActivationPage />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong')
    expect(screen.queryByText('Network Error')).toBeNull()
  })

  it.each([
    ['alreadyActivated', 'This account is already activated. Please log in.'],
    ['invalidLink', 'Invalid or expired invite link.'],
    ['unknown', 'Failed to activate account.'],
  ] as const)('toasts the translated %s message when activation fails', async (kind, text) => {
    ;(authApi.getInviteInfo as jest.Mock).mockResolvedValue(INVITE)
    ;(authApi.activateAccount as jest.Mock).mockRejectedValue(new InviteError(kind, 'Server text'))

    renderWithProviders(<AccountActivationPage />)
    await goToProfileStep()
    fireEvent.click(screen.getByRole('button', { name: 'Activate Account' }))

    await waitFor(() => expect(mockAddToast).toHaveBeenCalledWith(text, 'error'))
  })

  it('submits activation payload and navigates after success', async () => {
    jest.useFakeTimers()
    try {
      ;(authApi.getInviteInfo as jest.Mock).mockResolvedValue({
        email: 'test@example.com',
        firstName: 'Jane',
        lastName: 'Doe',
        phoneNumber: '9999999999',
      })
      ;(authApi.activateAccount as jest.Mock).mockResolvedValue({ accessToken: 'token' })

      renderWithProviders(<AccountActivationPage />)

      await waitFor(() => expect(screen.getByDisplayValue('test@example.com')).toBeInTheDocument())

      fireEvent.change(screen.getByPlaceholderText('Enter your password'), {
        target: { value: 'Aa1@abcd' },
      })
      fireEvent.change(screen.getByPlaceholderText('Re-enter your password'), {
        target: { value: 'Aa1@abcd' },
      })
      fireEvent.click(screen.getByRole('button', { name: 'Next' }))

      fireEvent.click(screen.getByRole('button', { name: 'Activate Account' }))

      await waitFor(() =>
        expect(authApi.activateAccount).toHaveBeenCalledWith({
          inviteToken: 'test-token',
          firstName: 'Jane',
          lastName: 'Doe',
          phoneNumber: '9999999999',
          password: 'Aa1@abcd',
        })
      )

      expect(mockAddToast).toHaveBeenCalledWith('Account activated successfully.', 'success')
      jest.advanceTimersByTime(1000)
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard')
    } finally {
      jest.useRealTimers()
    }
  })
})

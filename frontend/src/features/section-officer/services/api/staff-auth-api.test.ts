import { AxiosError } from 'axios'
import { RequestOtpError, staffAuthApi, VerifyOtpError } from './staff-auth-api'
import apiClient, { publicApiClient } from '@/shared/lib/axios'

jest.mock('@/shared/lib/axios', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
  publicApiClient: {
    post: jest.fn(),
  },
}))

// OTP calls are unauthenticated, so they must not go through the session client.
const mockPost = publicApiClient.post as jest.Mock
const mockGet = apiClient.get as jest.Mock

const MOCK_ACCESS_TOKEN =
  'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.' +
  btoa(
    JSON.stringify({ sub: '1', name: 'Test User', email: 'test@example.com', exp: 9999999999 })
  ) +
  '.signature'

const MOCK_TOKEN_RESPONSE = {
  access_token: MOCK_ACCESS_TOKEN,
  expires_in: 300,
  token_type: 'Bearer',
  person_id: 15,
  tenant_id: '50',
  tenant_code: 'NL',
  user_role: 'SECTION_OFFICER',
  phone_number: '918179020960',
}

function httpError(status: number): AxiosError {
  const err = new AxiosError(`Request failed with status code ${status}`)
  err.response = { data: { message: 'Backend message' }, status } as never
  return err
}

beforeEach(() => {
  jest.clearAllMocks()
})

describe('staffAuthApi.requestOtp', () => {
  it('calls POST /api/v1/auth/staff/otp with correct payload', async () => {
    const mockResponse = { data: { status: 200, message: 'OTP sent', data: { otpLength: 6 } } }
    mockPost.mockResolvedValueOnce(mockResponse)

    const result = await staffAuthApi.requestOtp({ phoneNumber: '918179020960', tenantCode: 'NL' })

    expect(mockPost).toHaveBeenCalledWith('/api/v1/auth/staff/otp', {
      phoneNumber: '918179020960',
      tenantCode: 'NL',
    })
    expect(result).toEqual({ otpLength: 6 })
  })

  it('resolves with no otpLength when the response omits the data envelope', async () => {
    mockPost.mockResolvedValueOnce({ data: { status: 200, message: 'OTP sent' } })

    const result = await staffAuthApi.requestOtp({ phoneNumber: '918179020960', tenantCode: 'NL' })

    expect(result).toEqual({ otpLength: undefined })
  })

  it('rejects with an accountNotFound RequestOtpError on HTTP 404', async () => {
    const err = new AxiosError('Request failed with status code 404')
    err.response = {
      data: { message: "We couldn't find an account with this number." },
      status: 404,
    } as never
    mockPost.mockRejectedValueOnce(err)

    const error = await staffAuthApi
      .requestOtp({ phoneNumber: '918179020960', tenantCode: 'NL' })
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(RequestOtpError)
    expect((error as RequestOtpError).kind).toBe('accountNotFound')
  })

  it.each([
    [400, 'rejected'],
    [429, 'tooManyAttempts'],
    [500, 'unknown'],
  ] as const)('maps HTTP %i to a %s RequestOtpError', async (status, kind) => {
    mockPost.mockRejectedValueOnce(httpError(status))
    await expect(
      staffAuthApi.requestOtp({ phoneNumber: '918179020960', tenantCode: 'NL' })
    ).rejects.toMatchObject({ kind, message: `Request failed with status code ${status}` })
  })

  it('rejects with an unknown RequestOtpError on other failures', async () => {
    mockPost.mockRejectedValueOnce(new Error('Network error'))
    await expect(
      staffAuthApi.requestOtp({ phoneNumber: '918179020960', tenantCode: 'NL' })
    ).rejects.toMatchObject({ kind: 'unknown', message: 'Network error' })
  })
})

describe('staffAuthApi.verifyOtp', () => {
  it('calls POST /api/v1/auth/staff/otp/verify and maps token response to LoginResponse', async () => {
    mockPost.mockResolvedValueOnce({ data: { status: 200, data: MOCK_TOKEN_RESPONSE } })

    const result = await staffAuthApi.verifyOtp({
      phoneNumber: '918179020960',
      tenantCode: 'NL',
      otp: '123456',
    })

    expect(mockPost).toHaveBeenCalledWith('/api/v1/auth/staff/otp/verify', {
      phoneNumber: '918179020960',
      tenantCode: 'NL',
      otp: '123456',
    })
    expect(result.accessToken).toBe(MOCK_ACCESS_TOKEN)
    expect(result.user.role).toBe('SECTION_OFFICER')
    expect(result.user.tenantCode).toBe('NL')
    expect(result.user.phoneNumber).toBe('918179020960')
  })

  it('throws when access_token is missing in response', async () => {
    mockPost.mockResolvedValueOnce({
      data: { status: 200, data: { ...MOCK_TOKEN_RESPONSE, access_token: '' } },
    })
    await expect(
      staffAuthApi.verifyOtp({ phoneNumber: '918179020960', tenantCode: 'NL', otp: '123456' })
    ).rejects.toThrow('Invalid login response')
  })

  it.each([
    [400, 'invalidOtp'],
    [403, 'accountDeactivated'],
    [429, 'tooManyAttempts'],
    [500, 'unknown'],
  ] as const)('maps HTTP %i to a %s VerifyOtpError', async (status, kind) => {
    mockPost.mockRejectedValueOnce(httpError(status))

    const error = await staffAuthApi
      .verifyOtp({ phoneNumber: '918179020960', tenantCode: 'NL', otp: '123456' })
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(VerifyOtpError)
    expect(error).toMatchObject({ kind, message: `Request failed with status code ${status}` })
  })

  it('rejects with an unknown VerifyOtpError on a network failure', async () => {
    mockPost.mockRejectedValueOnce(new AxiosError('Network Error'))
    await expect(
      staffAuthApi.verifyOtp({ phoneNumber: '918179020960', tenantCode: 'NL', otp: '123456' })
    ).rejects.toMatchObject({ kind: 'unknown', message: 'Network Error' })
  })
})

describe('staffAuthApi.getPublicTenants', () => {
  it('fetches and maps all tenant pages', async () => {
    const page1 = {
      data: {
        status: 200,
        data: {
          content: [{ id: 1, stateCode: 'NL', name: 'Nagaland', status: 'ACTIVE' }],
          totalElements: 2,
          totalPages: 2,
        },
      },
    }
    const page2 = {
      data: {
        status: 200,
        data: {
          content: [{ id: 2, stateCode: 'MH', name: 'Maharashtra', status: 'ACTIVE' }],
          totalElements: 2,
          totalPages: 2,
        },
      },
    }
    mockGet.mockResolvedValueOnce(page1).mockResolvedValueOnce(page2)

    const result = await staffAuthApi.getPublicTenants()

    expect(mockGet).toHaveBeenCalledTimes(2)
    expect(result).toHaveLength(2)
    expect(result[0]).toEqual({ id: 1, stateCode: 'NL', name: 'Nagaland', status: 'ACTIVE' })
    expect(result[1]).toEqual({ id: 2, stateCode: 'MH', name: 'Maharashtra', status: 'ACTIVE' })
  })

  it('returns single page when totalPages is 1', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        status: 200,
        data: {
          content: [{ id: 1, stateCode: 'NL', name: 'Nagaland', status: 'ACTIVE' }],
          totalElements: 1,
          totalPages: 1,
        },
      },
    })

    const result = await staffAuthApi.getPublicTenants()
    expect(mockGet).toHaveBeenCalledTimes(1)
    expect(result).toHaveLength(1)
  })
})

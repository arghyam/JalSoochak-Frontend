import { describe, expect, it, jest, afterEach } from '@jest/globals'
import { AxiosError } from 'axios'
import {
  authApi,
  buildSetPasswordRequest,
  buildUpdateProfileRequest,
  ChangePasswordError,
  InviteError,
  LoginError,
  ResetPasswordError,
} from './auth-api'
import apiClient, { publicApiClient } from '@/shared/lib/axios'

jest.mock('@/shared/lib/axios', () => ({
  __esModule: true,
  default: { post: jest.fn(), get: jest.fn(), put: jest.fn(), patch: jest.fn() },
  publicApiClient: { post: jest.fn(), get: jest.fn() },
}))

const mockedClient = apiClient as jest.Mocked<typeof apiClient>
const mockedPublicClient = publicApiClient as jest.Mocked<typeof publicApiClient>

const tokenPayload = {
  access_token: 'token',
  expires_in: 3600,
  token_type: 'Bearer',
  person_id: 9,
  user_role: 'STATE_ADMIN',
  phone_number: '999',
  tenant_id: 't1',
  tenant_code: 'TC',
  name: 'Test User',
}

function axiosErrorWithStatus(status: number): AxiosError {
  const err = new AxiosError('Request failed')
  err.response = { data: { message: 'Server text' }, status } as never
  return err
}

describe('authApi', () => {
  afterEach(() => {
    jest.clearAllMocks()
  })

  it('buildSetPasswordRequest omits empty tenant values', () => {
    expect(
      buildSetPasswordRequest({
        userId: '1',
        emailId: 'a@b.com',
        newPassword: 'a',
        confirmPassword: 'a',
      })
    ).toEqual({ userId: '1', emailId: 'a@b.com', newPassword: 'a', confirmPassword: 'a' })
  })

  it('buildSetPasswordRequest includes tenant fields when provided', () => {
    expect(
      buildSetPasswordRequest({
        userId: '1',
        emailId: 'a@b.com',
        newPassword: 'a',
        confirmPassword: 'a',
        tenantCode: 'MH',
        tenantId: '10',
      })
    ).toEqual({
      userId: '1',
      emailId: 'a@b.com',
      newPassword: 'a',
      confirmPassword: 'a',
      tenantCode: 'MH',
      tenantId: '10',
    })
  })

  it('maps login response to user payload', async () => {
    mockedClient.post.mockResolvedValueOnce({
      data: { data: { ...tokenPayload, phone_number: '9' } },
    } as never)
    const res = await authApi.login({ email: 'a', password: 'b' })
    expect(res.accessToken).toBe('token')
    expect(res.user.personId).toBe('9')
    expect(res.user.tenantId).toBe('t1')
    expect(res.user.tenantCode).toBe('TC')
    expect(res.user.name).toBe('Test User')
  })

  it('takes the name from the response body, never from the token payload', async () => {
    // Guards the PII-in-JWT fix: identity claims must not be read back out of the token.
    const tokenWithPiiClaims = `e30.${Buffer.from(
      JSON.stringify({ sub: '1', name: 'Name From Token', email: 'leak@x.com' }),
      'utf8'
    )
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '')}.sig`

    mockedClient.post.mockResolvedValueOnce({
      data: {
        data: { ...tokenPayload, access_token: tokenWithPiiClaims, name: 'Name From Body' },
      },
    } as never)

    const res = await authApi.login({ email: 'a', password: 'b' })
    expect(res.user.name).toBe('Name From Body')
    expect(JSON.stringify(res.user)).not.toContain('leak@x.com')
  })

  it('buildUserFromTokenResponse falls back to an empty name when the response omits it', async () => {
    mockedClient.post.mockResolvedValueOnce({
      data: {
        data: {
          access_token: 'tok',
          person_id: 1,
          user_role: 'X',
          phone_number: '',
        },
      },
    } as never)
    const res = await authApi.login({ email: 'a', password: 'b' })
    expect(res.user.name).toBe('')
  })

  it('refresh returns session when access_token present', async () => {
    mockedClient.post.mockResolvedValueOnce({ data: { data: tokenPayload } } as never)
    const res = await authApi.refresh()
    expect(res.accessToken).toBe('token')
    expect(mockedClient.post).toHaveBeenCalledWith('/api/v1/auth/refresh')
  })

  it('throws when login response has no access_token', async () => {
    mockedClient.post.mockResolvedValueOnce({
      data: { data: { access_token: '', person_id: 1, user_role: 'X', phone_number: '' } },
    } as never)
    await expect(authApi.login({ email: 'a', password: 'b' })).rejects.toThrow(
      'Invalid login response'
    )
  })

  it('login rejects with an invalidCredentials LoginError on HTTP 401', async () => {
    const err = new AxiosError('Request failed with status code 401')
    err.response = { data: { message: 'Invalid credentials' }, status: 401 } as never
    mockedClient.post.mockRejectedValueOnce(err)

    const error = await authApi.login({ email: 'a', password: 'b' }).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(LoginError)
    expect((error as LoginError).kind).toBe('invalidCredentials')
  })

  it.each([
    [403, 'accessDenied'],
    [429, 'tooManyAttempts'],
    [500, 'unknown'],
  ] as const)('login maps HTTP %i to a %s LoginError', async (status, kind) => {
    const err = new AxiosError(`Request failed with status code ${status}`)
    err.response = { data: { message: 'Backend message' }, status } as never
    mockedClient.post.mockRejectedValueOnce(err)

    await expect(authApi.login({ email: 'a', password: 'b' })).rejects.toMatchObject({
      kind,
      message: `Request failed with status code ${status}`,
    })
  })

  it('login rejects with an unknown LoginError on a network failure', async () => {
    mockedClient.post.mockRejectedValueOnce(new AxiosError('Network Error'))

    await expect(authApi.login({ email: 'a', password: 'b' })).rejects.toMatchObject({
      kind: 'unknown',
    })
  })

  it('throws when refresh response has no access_token', async () => {
    mockedClient.post.mockResolvedValueOnce({
      data: { data: { access_token: '', person_id: 1, user_role: 'X', phone_number: '' } },
    } as never)
    await expect(authApi.refresh()).rejects.toThrow('Invalid token response')
  })

  it('calls logout endpoint', async () => {
    mockedClient.post.mockResolvedValueOnce({} as never)
    await authApi.logout()
    expect(mockedClient.post).toHaveBeenCalledWith('/api/v1/auth/logout')
  })

  it('register posts full payload', async () => {
    mockedClient.post.mockResolvedValueOnce({} as never)
    const payload = {
      firstName: 'A',
      lastName: 'B',
      email: 'e@e.com',
      phoneNumber: '1',
      password: 'secret',
      personType: 'ADMIN',
      tenantId: '10',
    }
    await authApi.register(payload)
    expect(mockedClient.post).toHaveBeenCalledWith('/api/v1/auth/register', payload)
  })

  it('createPassword succeeds without optional headers', async () => {
    mockedClient.post.mockResolvedValueOnce({} as never)
    await authApi.createPassword({
      userId: '1',
      emailId: 'a@b.com',
      newPassword: 'x',
      confirmPassword: 'x',
    })
    expect(mockedClient.post).toHaveBeenCalledWith(
      '/api/v2/user/set-password',
      { userId: '1', emailId: 'a@b.com', newPassword: 'x', confirmPassword: 'x' },
      { headers: undefined }
    )
  })

  it('createPassword sends tenant headers when provided', async () => {
    mockedClient.post.mockResolvedValueOnce({} as never)
    await authApi.createPassword({
      userId: '1',
      emailId: 'a@b.com',
      newPassword: 'x',
      confirmPassword: 'x',
      tenantCode: 'MH',
      tenantId: '9',
    })
    expect(mockedClient.post).toHaveBeenCalledWith(
      '/api/v2/user/set-password',
      expect.any(Object),
      expect.objectContaining({
        headers: { 'X-Tenant-Code': 'MH', 'tenant-id': '9' },
      })
    )
  })

  it('createPassword surfaces axios response message', async () => {
    const err = new AxiosError('fail')
    err.response = { data: { message: 'Weak password' }, status: 400 } as never
    mockedClient.post.mockRejectedValueOnce(err)
    await expect(
      authApi.createPassword({
        userId: '1',
        emailId: 'a@b.com',
        newPassword: 'x',
        confirmPassword: 'x',
      })
    ).rejects.toThrow('Weak password')
  })

  it('createPassword falls back to Error message when not axios', async () => {
    mockedClient.post.mockRejectedValueOnce(new Error('network down'))
    await expect(
      authApi.createPassword({
        userId: '1',
        emailId: 'a@b.com',
        newPassword: 'x',
        confirmPassword: 'x',
      })
    ).rejects.toThrow('network down')
  })

  it('createPassword uses generic message for non-Error rejection', async () => {
    mockedClient.post.mockRejectedValueOnce('weird')
    await expect(
      authApi.createPassword({
        userId: '1',
        emailId: 'a@b.com',
        newPassword: 'x',
        confirmPassword: 'x',
      })
    ).rejects.toThrow('Failed to create password.')
  })

  it('getUserProfile returns data on success', async () => {
    const profile = {
      userId: '1',
      firstName: 'F',
      lastName: 'L',
      primaryEmail: 'a@b.com',
      primaryNumber: '1',
      role: 'R',
      status: 'ACTIVE',
      createdAt: '',
      updatedAt: '',
    }
    mockedClient.get.mockResolvedValueOnce({ data: profile } as never)
    await expect(authApi.getUserProfile('1')).resolves.toEqual(profile)
  })

  it('getUserProfile passes optional headers', async () => {
    mockedClient.get.mockResolvedValueOnce({ data: {} } as never)
    await authApi.getUserProfile('1', { tenantCode: 'MH', tenantId: '9' })
    expect(mockedClient.get).toHaveBeenCalledWith('/api/v2/user/1', {
      headers: { 'X-Tenant-Code': 'MH', 'tenant-id': '9' },
    })
  })

  it('getUserProfile maps axios error message', async () => {
    const err = new AxiosError('x')
    err.response = { data: { message: 'missing' }, status: 404 } as never
    mockedClient.get.mockRejectedValueOnce(err)
    await expect(authApi.getUserProfile('1')).rejects.toThrow('missing')
  })

  it('changePassword posts payload', async () => {
    mockedClient.post.mockResolvedValueOnce({} as never)
    await authApi.changePassword('9', {
      currentPassword: 'a',
      newPassword: 'b',
      confirmPassword: 'b',
    })
    expect(mockedClient.post).toHaveBeenCalledWith('/api/v2/user/9/change-password', {
      currentPassword: 'a',
      newPassword: 'b',
      confirmPassword: 'b',
    })
  })

  it('changePassword prefers axios message on failure', async () => {
    const err = new AxiosError('x')
    err.response = { data: { message: 'Policy' }, status: 400 } as never
    mockedClient.post.mockRejectedValueOnce(err)
    await expect(
      authApi.changePassword('1', {
        currentPassword: 'a',
        newPassword: 'b',
        confirmPassword: 'b',
      })
    ).rejects.toThrow('Policy')
  })

  it('updateProfile puts with optional headers', async () => {
    mockedClient.put.mockResolvedValueOnce({} as never)
    const body = {
      role: 'R',
      firstname: 'F',
      lastname: 'L',
      primaryemail: 'a@b.com',
      primarynumber: '1',
    }
    await authApi.updateProfile('2', body, { tenantCode: 'TN' })
    expect(mockedClient.put).toHaveBeenCalledWith('/api/v2/user/2', body, {
      headers: { 'X-Tenant-Code': 'TN' },
    })
  })

  it('getInviteInfo returns envelope data', async () => {
    mockedPublicClient.get.mockResolvedValueOnce({
      data: {
        data: {
          email: 'e@e.com',
          role: 'STATE_ADMIN',
          tenantName: 'T',
          firstName: 'A',
          lastName: 'B',
          phoneNumber: '1',
        },
      },
    } as never)
    const res = await authApi.getInviteInfo('tok')
    expect(res.email).toBe('e@e.com')
    expect(mockedPublicClient.get).toHaveBeenCalledWith('/api/v1/auth/invites', {
      params: { token: 'tok' },
    })
  })

  it.each([
    [400, 'invalidLink'],
    [403, 'invalidLink'],
    [409, 'alreadyActivated'],
    [500, 'unknown'],
  ] as const)('getInviteInfo maps HTTP %i to a %s InviteError', async (status, kind) => {
    mockedPublicClient.get.mockRejectedValueOnce(axiosErrorWithStatus(status))
    const error = await authApi.getInviteInfo('bad').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(InviteError)
    expect((error as InviteError).kind).toBe(kind)
  })

  it('getInviteInfo maps a network failure to an unknown InviteError', async () => {
    mockedPublicClient.get.mockRejectedValueOnce(new Error('Network Error'))
    const error = await authApi.getInviteInfo('bad').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(InviteError)
    expect((error as InviteError).kind).toBe('unknown')
  })

  it('getMyProfile unwraps ApiResponse', async () => {
    const me = {
      id: 1,
      email: 'e@e.com',
      firstName: 'F',
      lastName: 'L',
      phoneNumber: '1',
      role: 'R',
      tenantCode: 'TC',
      active: true,
      createdAt: '',
    }
    mockedClient.get.mockResolvedValueOnce({ data: { data: me } } as never)
    await expect(authApi.getMyProfile()).resolves.toEqual(me)
  })

  it('updateMyProfile returns updated user', async () => {
    const me = {
      id: 1,
      email: 'e@e.com',
      firstName: 'F',
      lastName: 'L',
      phoneNumber: '1',
      role: 'R',
      tenantCode: 'TC',
      active: true,
      createdAt: '',
    }
    mockedClient.patch.mockResolvedValueOnce({ data: { data: me } } as never)
    await expect(authApi.updateMyProfile({ firstName: 'G' })).resolves.toEqual(me)
  })

  it.each([
    [401, 'incorrectCurrentPassword'],
    [400, 'unknown'],
  ] as const)('changeMyPassword maps HTTP %i to a %s ChangePasswordError', async (status, kind) => {
    mockedClient.patch.mockRejectedValueOnce(axiosErrorWithStatus(status))
    const error = await authApi
      .changeMyPassword({ currentPassword: 'a', newPassword: 'b' })
      .catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ChangePasswordError)
    expect((error as ChangePasswordError).kind).toBe(kind)
  })

  it('changeMyPassword maps a 401 from a failed session refresh to an unknown ChangePasswordError', async () => {
    const refreshError = axiosErrorWithStatus(401)
    refreshError.config = { url: '/api/v1/auth/refresh' } as never
    mockedClient.patch.mockRejectedValueOnce(refreshError)
    const error = await authApi
      .changeMyPassword({ currentPassword: 'a', newPassword: 'b' })
      .catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ChangePasswordError)
    expect((error as ChangePasswordError).kind).toBe('unknown')
  })

  it('changeMyPassword patches endpoint', async () => {
    mockedClient.patch.mockResolvedValueOnce({} as never)
    await authApi.changeMyPassword({
      currentPassword: 'a',
      newPassword: 'b',
    })
    expect(mockedClient.patch).toHaveBeenCalledWith('/api/v1/users/me/password', {
      currentPassword: 'a',
      newPassword: 'b',
    })
  })

  it('activateAccount returns login response', async () => {
    mockedPublicClient.post.mockResolvedValueOnce({ data: { data: tokenPayload } } as never)
    const res = await authApi.activateAccount({
      inviteToken: 't',
      firstName: 'A',
      lastName: 'B',
      phoneNumber: '1',
      password: 'p',
    })
    expect(res.accessToken).toBe('token')
  })

  it('activateAccount throws when access_token missing', async () => {
    mockedPublicClient.post.mockResolvedValueOnce({
      data: { data: { ...tokenPayload, access_token: '' } },
    } as never)
    const error = await authApi
      .activateAccount({
        inviteToken: 't',
        firstName: 'A',
        lastName: 'B',
        phoneNumber: '1',
        password: 'p',
      })
      .catch((e: unknown) => e)
    expect(error).toBeInstanceOf(InviteError)
    expect((error as InviteError).kind).toBe('unknown')
    expect((error as InviteError).message).toBe('Invalid activation response')
  })

  it.each([
    [400, 'invalidLink'],
    [409, 'alreadyActivated'],
    [500, 'unknown'],
  ] as const)('activateAccount maps HTTP %i to a %s InviteError', async (status, kind) => {
    mockedPublicClient.post.mockRejectedValueOnce(axiosErrorWithStatus(status))
    const error = await authApi
      .activateAccount({
        inviteToken: 't',
        firstName: 'A',
        lastName: 'B',
        phoneNumber: '1',
        password: 'p',
      })
      .catch((e: unknown) => e)
    expect(error).toBeInstanceOf(InviteError)
    expect((error as InviteError).kind).toBe(kind)
  })

  it('forgotPassword error path uses axios message', async () => {
    const err = new AxiosError('x')
    err.response = { data: { message: 'Rate limit' }, status: 429 } as never
    mockedPublicClient.post.mockRejectedValueOnce(err)
    await expect(authApi.forgotPassword({ email: 'a@b.com' })).rejects.toThrow('Rate limit')
  })

  it('resetPassword posts payload', async () => {
    mockedPublicClient.post.mockResolvedValueOnce({} as never)
    await authApi.resetPassword({ token: 't', newPassword: 'n' })
    expect(mockedPublicClient.post).toHaveBeenCalledWith('/api/v1/auth/reset-password', {
      token: 't',
      newPassword: 'n',
    })
  })

  it.each([
    [400, 'rejected'],
    [500, 'unknown'],
  ] as const)('resetPassword maps HTTP %i to a %s ResetPasswordError', async (status, kind) => {
    mockedPublicClient.post.mockRejectedValueOnce(axiosErrorWithStatus(status))
    const error = await authApi
      .resetPassword({ token: 't', newPassword: 'n' })
      .catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ResetPasswordError)
    expect((error as ResetPasswordError).kind).toBe(kind)
  })

  it('forgotPassword completes when post succeeds', async () => {
    mockedPublicClient.post.mockResolvedValueOnce({} as never)
    await authApi.forgotPassword({ email: 'a@b.com' })
    expect(mockedPublicClient.post).toHaveBeenCalledWith('/api/v1/auth/forgot-password', {
      email: 'a@b.com',
    })
  })

  it('forgotPassword includes captchaToken when provided', async () => {
    mockedPublicClient.post.mockResolvedValueOnce({} as never)
    await authApi.forgotPassword({ email: 'a@b.com', captchaToken: 'tok' })
    expect(mockedPublicClient.post).toHaveBeenCalledWith('/api/v1/auth/forgot-password', {
      email: 'a@b.com',
      captchaToken: 'tok',
    })
  })

  it('login includes captchaToken when provided', async () => {
    mockedClient.post.mockResolvedValueOnce({
      data: { data: { ...tokenPayload, phone_number: '9' } },
    } as never)
    await authApi.login({ email: 'a', password: 'b', captchaToken: 'tok' })
    expect(mockedClient.post).toHaveBeenCalledWith('/api/v1/auth/login', {
      email: 'a',
      password: 'b',
      captchaToken: 'tok',
    })
  })

  it('buildUpdateProfileRequest includes non-empty secondary fields', () => {
    expect(
      buildUpdateProfileRequest({
        role: 'R',
        firstName: 'F',
        lastName: 'L',
        primaryEmail: 'a@b.com',
        primaryNumber: '999',
        secondaryEmail: 's@b.com',
        secondaryNumber: '888',
      })
    ).toEqual(
      expect.objectContaining({
        secondaryemail: 's@b.com',
        secondarynumber: '888',
      })
    )
  })

  it('buildUpdateProfileRequest excludes empty optional values', () => {
    expect(
      buildUpdateProfileRequest({
        role: 'R',
        firstName: 'F',
        lastName: 'L',
        primaryEmail: 'a@b.com',
        primaryNumber: '999',
        secondaryEmail: '',
      })
    ).toEqual({
      role: 'R',
      firstname: 'F',
      lastname: 'L',
      primaryemail: 'a@b.com',
      primarynumber: '999',
    })
  })

  it('sends the unauthenticated auth calls without the session client', async () => {
    mockedPublicClient.get.mockResolvedValueOnce({ data: { data: {} } } as never)
    mockedPublicClient.post
      .mockResolvedValueOnce({ data: { data: tokenPayload } } as never)
      .mockResolvedValueOnce({} as never)
      .mockResolvedValueOnce({} as never)

    await authApi.getInviteInfo('tok')
    await authApi.activateAccount({
      inviteToken: 't',
      firstName: 'A',
      lastName: 'B',
      phoneNumber: '1',
      password: 'p',
    })
    await authApi.forgotPassword({ email: 'a@b.com' })
    await authApi.resetPassword({ token: 't', newPassword: 'n' })

    expect(mockedClient.get).not.toHaveBeenCalled()
    expect(mockedClient.post).not.toHaveBeenCalled()
  })
})

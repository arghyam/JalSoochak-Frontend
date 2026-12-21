import { isAxiosError } from 'axios'
import apiClient, { publicApiClient } from '@/shared/lib/axios'

export interface LoginRequest {
  email: string
  password: string
  /** reCAPTCHA v2 token; sent only when captcha is enabled. */
  captchaToken?: string
}

export interface ForgotPasswordRequest {
  email: string
  /** reCAPTCHA v2 token; sent only when captcha is enabled. */
  captchaToken?: string
}

export interface TokenResponse {
  access_token: string
  expires_in: number
  token_type: string
  person_id: number
  user_role: string
  phone_number: string
  tenant_id?: string
  tenant_code?: string
  name?: string
}

interface ApiResponse<T> {
  status: number
  message: string
  data: T
}

export interface AuthUser {
  id: string
  name: string
  role: string
  phoneNumber: string
  tenantId: string
  tenantCode: string
  personId: string
}

export interface LoginResponse {
  user: AuthUser
  accessToken: string
}

export interface InviteUserResponse {
  email: string
}

/** Response for GET /api/v1/users/me */
export interface MyProfileResponse {
  id: number
  email: string
  firstName: string
  lastName: string
  phoneNumber: string
  role: string
  tenantCode: string
  active: boolean
  createdAt: string
}

/** Request body for PATCH /api/v1/users/me */
export interface UpdateMyProfileRequest {
  firstName?: string
  lastName?: string
  phoneNumber?: string
}

/** Request body for PATCH /api/v1/users/me/password */
export interface ChangeMyPasswordRequest {
  currentPassword: string
  newPassword: string
}

/** Request body for POST /api/v1/auth/reset-password */
export interface ResetPasswordRequest {
  token: string
  newPassword: string
}

export type LoginErrorKind = 'invalidCredentials' | 'accessDenied' | 'tooManyAttempts' | 'unknown'

export class LoginError extends Error {
  readonly kind: LoginErrorKind

  constructor(kind: LoginErrorKind, message: string) {
    super(message)
    this.name = 'LoginError'
    this.kind = kind
  }
}

const LOGIN_ERROR_KIND_BY_STATUS: Partial<Record<number, LoginErrorKind>> = {
  // Only a wrong or unknown email/password.
  401: 'invalidCredentials',
  // Account not yet activated, account deactivated, or its State/UT is not accessible.
  403: 'accessDenied',
  // Keycloak brute-force lockout, or the gateway rate limit.
  429: 'tooManyAttempts',
}

/** Invite lookup or activation. */
export type InviteErrorKind = 'invalidLink' | 'alreadyActivated' | 'unknown'

export class InviteError extends Error {
  readonly kind: InviteErrorKind

  constructor(kind: InviteErrorKind, message: string) {
    super(message)
    this.name = 'InviteError'
    this.kind = kind
  }
}

const INVITE_ERROR_KIND_BY_STATUS: Partial<Record<number, InviteErrorKind>> = {
  // Invite token invalid, expired, already used, or issued for a different role.
  400: 'invalidLink',
  // The invite's State/UT no longer exists.
  403: 'invalidLink',
  409: 'alreadyActivated',
}

export type ResetPasswordErrorKind = 'rejected' | 'unknown'

export class ResetPasswordError extends Error {
  readonly kind: ResetPasswordErrorKind

  constructor(kind: ResetPasswordErrorKind, message: string) {
    super(message)
    this.name = 'ResetPasswordError'
    this.kind = kind
  }
}

const RESET_PASSWORD_ERROR_KIND_BY_STATUS: Partial<Record<number, ResetPasswordErrorKind>> = {
  // The same 400 for an invalid, expired or used link and a password the identity provider
  // refuses, so the UI can't tell them apart.
  400: 'rejected',
}

export type ChangePasswordErrorKind = 'incorrectCurrentPassword' | 'unknown'

export class ChangePasswordError extends Error {
  readonly kind: ChangePasswordErrorKind

  constructor(kind: ChangePasswordErrorKind, message: string) {
    super(message)
    this.name = 'ChangePasswordError'
    this.kind = kind
  }
}

const CHANGE_PASSWORD_ERROR_KIND_BY_STATUS: Partial<Record<number, ChangePasswordErrorKind>> = {
  // Reaches the caller after apiClient's refresh-and-retry, which a wrong password survives.
  401: 'incorrectCurrentPassword',
}

const REFRESH_URL = '/api/v1/auth/refresh'

/** Classifies a failed request by its HTTP status. The server's message stays English, so it
 * is kept on the error for debugging only and never shown. */
function getErrorKind<K extends string>(
  err: unknown,
  kindByStatus: Partial<Record<number, K>>
): K | 'unknown' {
  // When the session can't be renewed, apiClient rejects with the refresh's own error, whose
  // status says nothing about the request that triggered it.
  if (isAxiosError(err) && err.config?.url?.includes(REFRESH_URL)) return 'unknown'
  const status = isAxiosError(err) ? err.response?.status : undefined
  return (status === undefined ? undefined : kindByStatus[status]) ?? 'unknown'
}

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function toLoginError(err: unknown): LoginError {
  if (err instanceof LoginError) return err
  return new LoginError(getErrorKind(err, LOGIN_ERROR_KIND_BY_STATUS), getErrorMessage(err))
}

function toInviteError(err: unknown): InviteError {
  return new InviteError(getErrorKind(err, INVITE_ERROR_KIND_BY_STATUS), getErrorMessage(err))
}

function toResetPasswordError(err: unknown): ResetPasswordError {
  return new ResetPasswordError(
    getErrorKind(err, RESET_PASSWORD_ERROR_KIND_BY_STATUS),
    getErrorMessage(err)
  )
}

function toChangePasswordError(err: unknown): ChangePasswordError {
  return new ChangePasswordError(
    getErrorKind(err, CHANGE_PASSWORD_ERROR_KIND_BY_STATUS),
    getErrorMessage(err)
  )
}

function buildUserFromTokenResponse(tokenData: TokenResponse): AuthUser {
  return {
    id: String(tokenData.person_id),
    name: tokenData.name ?? '',
    role: tokenData.user_role,
    phoneNumber: tokenData.phone_number ?? '',
    tenantId: tokenData.tenant_id ?? '',
    tenantCode: tokenData.tenant_code ?? '',
    personId: String(tokenData.person_id),
  }
}

export const authApi = {
  login: async (payload: LoginRequest): Promise<LoginResponse> => {
    try {
      const response = await apiClient.post<ApiResponse<TokenResponse>>('/api/v1/auth/login', {
        email: payload.email,
        password: payload.password,
        ...(payload.captchaToken ? { captchaToken: payload.captchaToken } : {}),
      })
      const tokenData = response.data.data
      if (!tokenData.access_token) {
        throw new Error('Invalid login response')
      }
      return {
        user: buildUserFromTokenResponse(tokenData),
        accessToken: tokenData.access_token,
      }
    } catch (err: unknown) {
      throw toLoginError(err)
    }
  },

  refresh: async (): Promise<LoginResponse> => {
    const response = await apiClient.post<ApiResponse<TokenResponse>>(REFRESH_URL)
    const tokenData = response.data.data
    if (!tokenData.access_token) {
      throw new Error('Invalid token response')
    }
    return {
      user: buildUserFromTokenResponse(tokenData),
      accessToken: tokenData.access_token,
    }
  },

  logout: async (): Promise<void> => {
    await apiClient.post('/api/v1/auth/logout')
  },

  /** GET /api/v1/auth/invites?token=... — fetch invite metadata from token. */
  getInviteInfo: async (
    token: string
  ): Promise<{
    email: string
    role: string
    tenantName: string
    firstName: string
    lastName: string
    phoneNumber: string
  }> => {
    try {
      const response = await publicApiClient.get<
        ApiResponse<{
          email: string
          role: string
          tenantName: string
          firstName: string
          lastName: string
          phoneNumber: string
        }>
      >('/api/v1/auth/invites', { params: { token } })
      return response.data.data
    } catch (err: unknown) {
      throw toInviteError(err)
    }
  },

  /** GET /api/v1/users/me — fetch logged-in user's profile. */
  getMyProfile: async (): Promise<MyProfileResponse> => {
    const { data } = await apiClient.get<ApiResponse<MyProfileResponse>>('/api/v1/users/me')
    return data.data
  },

  /** PATCH /api/v1/users/me — update logged-in user's profile. */
  updateMyProfile: async (payload: UpdateMyProfileRequest): Promise<MyProfileResponse> => {
    const { data } = await apiClient.patch<ApiResponse<MyProfileResponse>>(
      '/api/v1/users/me',
      payload
    )
    return data.data
  },

  /** PATCH /api/v1/users/me/password — change logged-in user's password. */
  changeMyPassword: async (payload: ChangeMyPasswordRequest): Promise<void> => {
    try {
      await apiClient.patch('/api/v1/users/me/password', payload)
    } catch (err: unknown) {
      throw toChangePasswordError(err)
    }
  },

  /** POST /api/v1/auth/invites/activate — set password + profile for invited user. Returns session. */
  activateAccount: async (payload: {
    inviteToken: string
    firstName: string
    lastName: string
    phoneNumber: string
    password: string
  }): Promise<LoginResponse> => {
    try {
      const response = await publicApiClient.post<ApiResponse<TokenResponse>>(
        '/api/v1/auth/invites/activate',
        payload
      )
      const tokenData = response.data.data
      if (!tokenData?.access_token) {
        throw new Error('Invalid activation response')
      }
      return {
        user: buildUserFromTokenResponse(tokenData),
        accessToken: tokenData.access_token,
      }
    } catch (err: unknown) {
      throw toInviteError(err)
    }
  },

  /** POST /api/v1/auth/forgot-password — send reset link to email. */
  forgotPassword: async ({ email, captchaToken }: ForgotPasswordRequest): Promise<void> => {
    await publicApiClient.post('/api/v1/auth/forgot-password', {
      email,
      ...(captchaToken ? { captchaToken } : {}),
    })
  },

  /** POST /api/v1/auth/reset-password — reset password using token from email link. */
  resetPassword: async (payload: ResetPasswordRequest): Promise<void> => {
    try {
      await publicApiClient.post('/api/v1/auth/reset-password', payload)
    } catch (err: unknown) {
      throw toResetPasswordError(err)
    }
  },
}

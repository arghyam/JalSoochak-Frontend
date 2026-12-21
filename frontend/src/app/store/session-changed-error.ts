/** `signedOut`: the session being refreshed ended in this tab (signed out or replaced by a new
 * sign-in).
 * `identityChanged`: the shared refresh cookie now belongs to another user, so this tab was
 * signed out. */
export type SessionChangedErrorKind = 'signedOut' | 'identityChanged'

/** Thrown by `refreshAccessToken` when the refresh must not renew this tab's session. Unlike a
 * failed refresh, it doesn't mean the shared session expired. */
export class SessionChangedError extends Error {
  readonly kind: SessionChangedErrorKind

  constructor(kind: SessionChangedErrorKind) {
    super(`Session refresh aborted: ${kind}`)
    this.name = 'SessionChangedError'
    this.kind = kind
  }
}

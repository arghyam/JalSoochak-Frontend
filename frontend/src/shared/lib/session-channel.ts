export type SessionEvent = 'logout' | 'session-expired'

interface SessionEventMessage {
  type: SessionEvent
}

const CHANNEL_NAME = 'jalsoochak-session'

let channel: BroadcastChannel | null | undefined

function getChannel(): BroadcastChannel | null {
  if (channel === undefined) {
    channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL_NAME)
  }
  return channel
}

function isSessionEventMessage(value: unknown): value is SessionEventMessage {
  if (typeof value !== 'object' || value === null) return false
  const { type } = value as { type?: unknown }
  return type === 'logout' || type === 'session-expired'
}

/** Tells this origin's other tabs that the session ended. No-op where BroadcastChannel is
 * unsupported. */
export function broadcastSessionEvent(type: SessionEvent): void {
  const message: SessionEventMessage = { type }
  getChannel()?.postMessage(message)
}

/** Listens for session events from other tabs. A tab never receives its own events. Returns the
 * unsubscribe function. */
export function subscribeToSessionEvents(handler: (event: SessionEvent) => void): () => void {
  const sessionChannel = getChannel()
  if (!sessionChannel) return () => {}

  const listener = ({ data }: MessageEvent) => {
    if (isSessionEventMessage(data)) handler(data.type)
  }
  sessionChannel.addEventListener('message', listener)
  return () => sessionChannel.removeEventListener('message', listener)
}

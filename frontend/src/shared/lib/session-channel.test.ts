import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'

const CHANNEL_NAME = 'jalsoochak-session'

/** Delivers each message to every other open channel with the same name, as browsers do. */
class FakeBroadcastChannel extends EventTarget {
  static open: FakeBroadcastChannel[] = []
  readonly name: string

  constructor(name: string) {
    super()
    this.name = name
    FakeBroadcastChannel.open.push(this)
  }

  postMessage(data: unknown): void {
    FakeBroadcastChannel.open
      .filter((channel) => channel !== this && channel.name === this.name)
      .forEach((channel) => channel.dispatchEvent(new MessageEvent('message', { data })))
  }
}

const globalWithChannel = globalThis as { BroadcastChannel?: unknown }

async function importSessionChannel() {
  jest.resetModules()
  return import('./session-channel')
}

describe('session-channel', () => {
  beforeEach(() => {
    FakeBroadcastChannel.open = []
    globalWithChannel.BroadcastChannel = FakeBroadcastChannel
  })

  afterEach(() => {
    delete globalWithChannel.BroadcastChannel
  })

  it('posts session events to other tabs', async () => {
    const { broadcastSessionEvent } = await importSessionChannel()
    const otherTab = new FakeBroadcastChannel(CHANNEL_NAME)
    const received: unknown[] = []
    otherTab.addEventListener('message', (event) => received.push((event as MessageEvent).data))

    broadcastSessionEvent('logout')
    broadcastSessionEvent('session-expired')

    expect(received).toEqual([{ type: 'logout' }, { type: 'session-expired' }])
  })

  it('passes session events from other tabs to the handler', async () => {
    const { subscribeToSessionEvents } = await importSessionChannel()
    const handler = jest.fn()
    subscribeToSessionEvents(handler)

    new FakeBroadcastChannel(CHANNEL_NAME).postMessage({ type: 'session-expired' })

    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith('session-expired')
  })

  it('ignores malformed messages', async () => {
    const { subscribeToSessionEvents } = await importSessionChannel()
    const handler = jest.fn()
    subscribeToSessionEvents(handler)
    const otherTab = new FakeBroadcastChannel(CHANNEL_NAME)

    otherTab.postMessage('logout')
    otherTab.postMessage(null)
    otherTab.postMessage({ type: 'login' })

    expect(handler).not.toHaveBeenCalled()
  })

  it('stops delivering after unsubscribe', async () => {
    const { subscribeToSessionEvents } = await importSessionChannel()
    const handler = jest.fn()
    const unsubscribe = subscribeToSessionEvents(handler)

    unsubscribe()
    new FakeBroadcastChannel(CHANNEL_NAME).postMessage({ type: 'logout' })

    expect(handler).not.toHaveBeenCalled()
  })

  it('does nothing when BroadcastChannel is unsupported', async () => {
    delete globalWithChannel.BroadcastChannel
    const { broadcastSessionEvent, subscribeToSessionEvents } = await importSessionChannel()

    expect(() => broadcastSessionEvent('logout')).not.toThrow()
    const unsubscribe = subscribeToSessionEvents(jest.fn())
    expect(() => unsubscribe()).not.toThrow()
  })
})

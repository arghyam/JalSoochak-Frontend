import { render, waitFor } from '@testing-library/react'
import { describe, expect, it, jest, beforeEach } from '@jest/globals'
import type { ComponentProps } from 'react'
import { subscribeToSessionEvents } from '@/shared/lib/session-channel'
import App from './App'

const mockBootstrap = jest.fn<() => Promise<void>>().mockResolvedValue()
const mockEndSessionFromOtherTab = jest.fn()
const mockUnsubscribe = jest.fn()

jest.mock('@/app/store', () => ({
  useAuthStore: (
    selector: (s: {
      bootstrap: typeof mockBootstrap
      endSessionFromOtherTab: typeof mockEndSessionFromOtherTab
    }) => unknown
  ) => selector({ bootstrap: mockBootstrap, endSessionFromOtherTab: mockEndSessionFromOtherTab }),
}))

jest.mock('@/shared/lib/session-channel', () => ({
  subscribeToSessionEvents: jest.fn(() => mockUnsubscribe),
}))

jest.mock('react-router-dom', () => {
  const actual = jest.requireActual<typeof import('react-router-dom')>('react-router-dom')
  const RouterProvider = (_props: ComponentProps<typeof actual.RouterProvider>) => (
    <div data-testid="router-provider" />
  )
  return {
    ...actual,
    RouterProvider,
  }
})

describe('App', () => {
  beforeEach(() => {
    mockBootstrap.mockClear()
    mockUnsubscribe.mockClear()
    jest.mocked(subscribeToSessionEvents).mockClear()
  })

  it('bootstraps auth on mount and renders router inside providers', async () => {
    render(<App />)

    await waitFor(() => expect(mockBootstrap).toHaveBeenCalledTimes(1))
    expect(document.querySelector('[data-testid="router-provider"]')).toBeTruthy()
  })

  it('applies session events from other tabs until unmount', () => {
    const { unmount } = render(<App />)

    expect(subscribeToSessionEvents).toHaveBeenCalledWith(mockEndSessionFromOtherTab)

    unmount()
    expect(mockUnsubscribe).toHaveBeenCalledTimes(1)
  })
})

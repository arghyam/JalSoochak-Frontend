import type { ReactNode } from 'react'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/render-with-providers'
import { ErrorBoundary } from './error-boundary'

function Boom(): ReactNode {
  throw new Error('unit-test-boom')
}

function MaybeBoom({ shouldThrow }: { shouldThrow: boolean }): ReactNode {
  if (shouldThrow) throw new Error('unit-test-boom')
  return <p>Recovered</p>
}

describe('ErrorBoundary', () => {
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})

  afterAll(() => {
    consoleError.mockRestore()
  })

  afterEach(() => {
    consoleError.mockClear()
  })

  it('renders fallback UI when child throws', () => {
    renderWithProviders(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>
    )
    expect(screen.getByRole('heading', { name: /something went wrong/i })).toBeInTheDocument()
    expect(screen.getByText(/please refresh the page/i)).toBeInTheDocument()
  })

  it('renders custom fallback when provided', () => {
    renderWithProviders(
      <ErrorBoundary fallback={<p>Custom error</p>}>
        <Boom />
      </ErrorBoundary>
    )
    expect(screen.getByText('Custom error')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /something went wrong/i })).not.toBeInTheDocument()
  })
  it('clears the error and re-renders the children when resetKey changes', () => {
    const { rerender } = renderWithProviders(
      <ErrorBoundary resetKey="/first">
        <MaybeBoom shouldThrow />
      </ErrorBoundary>
    )
    expect(screen.getByRole('heading', { name: /something went wrong/i })).toBeInTheDocument()

    rerender(
      <ErrorBoundary resetKey="/second">
        <MaybeBoom shouldThrow={false} />
      </ErrorBoundary>
    )

    expect(screen.getByText('Recovered')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /something went wrong/i })).not.toBeInTheDocument()
  })

  it('keeps the fallback while resetKey is unchanged', () => {
    const { rerender } = renderWithProviders(
      <ErrorBoundary resetKey="/first">
        <MaybeBoom shouldThrow />
      </ErrorBoundary>
    )

    rerender(
      <ErrorBoundary resetKey="/first">
        <MaybeBoom shouldThrow={false} />
      </ErrorBoundary>
    )

    expect(screen.getByRole('heading', { name: /something went wrong/i })).toBeInTheDocument()
    expect(screen.queryByText('Recovered')).not.toBeInTheDocument()
  })
})

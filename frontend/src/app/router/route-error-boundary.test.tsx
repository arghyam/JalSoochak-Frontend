import { afterAll, describe, expect, it, jest } from '@jest/globals'
import '@testing-library/jest-dom/jest-globals'
import type { ReactNode } from 'react'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, Route, Routes } from 'react-router-dom'
import { renderWithProviders } from '@/test/render-with-providers'
import { RouteErrorBoundary } from './route-error-boundary'

function BrokenPage(): ReactNode {
  throw new Error('route-test-boom')
}

describe('RouteErrorBoundary', () => {
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {})

  afterAll(() => {
    consoleError.mockRestore()
  })

  it('shows the fallback, then recovers when the user navigates to another path', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <Link to="/healthy">Go to healthy page</Link>
        <RouteErrorBoundary>
          <Routes>
            <Route path="/" element={<BrokenPage />} />
            <Route path="/healthy" element={<p>Healthy page</p>} />
          </Routes>
        </RouteErrorBoundary>
      </>
    )

    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Go to healthy page' }))

    expect(screen.getByText('Healthy page')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Something went wrong' })).not.toBeInTheDocument()
  })
})

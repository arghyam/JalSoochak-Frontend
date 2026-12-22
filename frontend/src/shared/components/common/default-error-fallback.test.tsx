import { describe, expect, it, jest } from '@jest/globals'
import '@testing-library/jest-dom/jest-globals'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@/test/render-with-providers'
import { reloadPage } from '@/shared/utils/reload-page'
import { DefaultErrorFallback } from './default-error-fallback'

jest.mock('@/shared/utils/reload-page', () => ({ reloadPage: jest.fn() }))

describe('DefaultErrorFallback', () => {
  it('renders the translated error message', () => {
    renderWithProviders(<DefaultErrorFallback />)

    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.getByText(/please refresh the page/i)).toBeInTheDocument()
  })

  it('reloads the page when Reload is clicked', async () => {
    const user = userEvent.setup()
    renderWithProviders(<DefaultErrorFallback />)

    await user.click(screen.getByRole('button', { name: 'Reload' }))

    expect(reloadPage).toHaveBeenCalledTimes(1)
  })
})

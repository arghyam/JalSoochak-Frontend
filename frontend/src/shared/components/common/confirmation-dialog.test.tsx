import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@/test/render-with-providers'
import { ConfirmationDialog } from './confirmation-dialog'

function renderDialog(props: Partial<Parameters<typeof ConfirmationDialog>[0]> = {}) {
  const onClose = jest.fn()
  const onConfirm = jest.fn()
  renderWithProviders(
    <ConfirmationDialog
      open
      onClose={onClose}
      onConfirm={onConfirm}
      title="Delete?"
      message="This cannot be undone."
      {...props}
    />
  )
  return { onClose, onConfirm }
}

describe('ConfirmationDialog', () => {
  it('renders as an alert dialog with the title and message', () => {
    renderDialog()
    expect(screen.getByRole('alertdialog', { name: 'Delete?' })).toBeInTheDocument()
    expect(screen.getByText('This cannot be undone.')).toBeInTheDocument()
  })

  it('renders a rich message', () => {
    renderDialog({ message: <strong>Old → New</strong> })
    expect(screen.getByText('Old → New').tagName).toBe('STRONG')
  })

  it('renders nothing when closed', () => {
    renderDialog({ open: false })
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('uses translated default labels', () => {
    renderDialog()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirm' })).toBeInTheDocument()
  })

  it('confirms and cancels with custom labels', async () => {
    const user = userEvent.setup()
    const { onClose, onConfirm } = renderDialog({ confirmLabel: 'Delete', cancelLabel: 'Keep' })

    await user.click(screen.getByRole('button', { name: 'Keep' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('focuses cancel first so Enter does not confirm by accident', async () => {
    renderDialog()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus())
  })

  it('closes on Escape', () => {
    const { onClose } = renderDialog()
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('disables both actions and ignores Escape while loading', () => {
    const { onClose } = renderDialog({ isLoading: true })

    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    expect(screen.getByRole('button', { name: /confirm/i })).toBeDisabled()

    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' })
    expect(onClose).not.toHaveBeenCalled()
  })
})

import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@/test/render-with-providers'
import i18n from '@/app/i18n'
import { SchemeStatusChip } from './scheme-status-chip'

const onSelect = jest.fn()

const defaultProps = {
  schemeId: 1,
  statusType: 'workStatus' as const,
  currentValue: 'Ongoing',
  onSelect,
}

const openMenu = async (
  user: ReturnType<typeof userEvent.setup>,
  schemeId = 1,
  statusType = 'workStatus'
) => {
  await user.click(screen.getByTestId(`status-chip-${statusType}-${schemeId}`))
}

describe('SchemeStatusChip', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders the current status value', () => {
    renderWithProviders(<SchemeStatusChip {...defaultProps} />)
    expect(screen.getByText('Ongoing')).toBeInTheDocument()
  })

  it('shows a new value as soon as the parent passes one', () => {
    const { rerender } = renderWithProviders(<SchemeStatusChip {...defaultProps} />)
    rerender(<SchemeStatusChip {...defaultProps} currentValue="Completed" />)
    expect(screen.getByText('Completed')).toBeInTheDocument()
    expect(screen.queryByText('Ongoing')).not.toBeInTheDocument()
  })

  it('renders an unrecognised status label verbatim rather than blanking it', () => {
    renderWithProviders(
      <SchemeStatusChip
        {...defaultProps}
        statusType="operatingStatus"
        currentValue="Partially Operational"
      />
    )
    expect(screen.getByText('Partially Operational')).toBeInTheDocument()
  })

  it('still offers every valid option when the current label is unrecognised', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <SchemeStatusChip
        {...defaultProps}
        statusType="operatingStatus"
        currentValue="Partially Operational"
      />
    )
    await openMenu(user, 1, 'operatingStatus')
    expect(await screen.findByRole('menuitem', { name: 'Non-Operative' })).toBeInTheDocument()
    expect(await screen.findByRole('menuitem', { name: 'Operative' })).toBeInTheDocument()
  })

  it('lets the user correct an unrecognised status to a valid one', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <SchemeStatusChip
        {...defaultProps}
        statusType="operatingStatus"
        currentValue="Partially Operational"
      />
    )
    await openMenu(user, 1, 'operatingStatus')
    await user.click(await screen.findByRole('menuitem', { name: 'Operative' }))
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ value: 'Operative', label: 'Operative' })
    )
  })

  it('resolves a differently cased status label to its canonical display label', () => {
    renderWithProviders(<SchemeStatusChip {...defaultProps} currentValue="ongoing" />)
    expect(screen.getByText('Ongoing')).toBeInTheDocument()
  })

  it('ignores the option that matches a differently cased current value', async () => {
    const user = userEvent.setup()
    renderWithProviders(<SchemeStatusChip {...defaultProps} currentValue="ongoing" />)
    await openMenu(user)
    await user.click(await screen.findByRole('menuitem', { name: 'Ongoing' }))
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('falls back to Unknown when the row carries no status', () => {
    renderWithProviders(<SchemeStatusChip {...defaultProps} currentValue="" />)
    expect(screen.getByText('Unknown')).toBeInTheDocument()
  })

  it('shows all three operating status options', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <SchemeStatusChip {...defaultProps} statusType="operatingStatus" currentValue="Operative" />
    )
    await openMenu(user, 1, 'operatingStatus')
    expect(await screen.findByRole('menuitem', { name: 'Non-Operative' })).toBeInTheDocument()
    expect(await screen.findByRole('menuitem', { name: 'Partially Operative' })).toBeInTheDocument()
    expect(await screen.findByRole('menuitem', { name: 'Operative' })).toBeInTheDocument()
  })

  it('opens the menu on click and shows all work status options', async () => {
    const user = userEvent.setup()
    renderWithProviders(<SchemeStatusChip {...defaultProps} />)
    await openMenu(user)
    expect(screen.getByText('Not Started')).toBeInTheDocument()
    expect(screen.getByText('Completed')).toBeInTheDocument()
    expect(screen.getByText('Handed Over')).toBeInTheDocument()
  })

  it('reports the picked option without changing the displayed value', async () => {
    const user = userEvent.setup()
    renderWithProviders(<SchemeStatusChip {...defaultProps} />)
    await openMenu(user)
    await user.click(await screen.findByRole('menuitem', { name: 'Completed' }))

    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ value: 'Completed', label: 'Completed' })
    )
    expect(screen.getByTestId('status-chip-workStatus-1')).toHaveTextContent('Ongoing')
  })

  it('ignores the option that matches the current value', async () => {
    const user = userEvent.setup()
    renderWithProviders(<SchemeStatusChip {...defaultProps} />)
    await openMenu(user)
    await user.click(await screen.findByRole('menuitem', { name: 'Ongoing' }))
    expect(onSelect).not.toHaveBeenCalled()
  })

  describe('in a non-English locale', () => {
    beforeEach(async () => {
      await i18n.changeLanguage('hi')
    })

    afterEach(async () => {
      await i18n.changeLanguage('en')
    })

    it('translates the chip label', () => {
      renderWithProviders(<SchemeStatusChip {...defaultProps} />)
      expect(screen.getByText('जारी')).toBeInTheDocument()
      expect(screen.queryByText('Ongoing')).not.toBeInTheDocument()
    })

    it('translates the menu options', async () => {
      const user = userEvent.setup()
      renderWithProviders(<SchemeStatusChip {...defaultProps} />)
      await openMenu(user)
      expect(await screen.findByRole('menuitem', { name: 'पूर्ण' })).toBeInTheDocument()
      expect(await screen.findByRole('menuitem', { name: 'हस्तांतरित' })).toBeInTheDocument()
    })

    it('reports the canonical English value with the translated label', async () => {
      const user = userEvent.setup()
      renderWithProviders(<SchemeStatusChip {...defaultProps} />)
      await openMenu(user)
      await user.click(await screen.findByRole('menuitem', { name: 'पूर्ण' }))

      // Translation is display-only: the wire value stays the canonical English label.
      expect(onSelect).toHaveBeenCalledWith(
        expect.objectContaining({ value: 'Completed', label: 'पूर्ण' })
      )
    })
  })
})

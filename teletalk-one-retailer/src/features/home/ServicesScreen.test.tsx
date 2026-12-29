import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { I18nextProvider } from 'react-i18next'
import { i18n, initI18n } from '../../i18n'
import { hydrateStorage, vault, VaultKeys } from '../../lib/storage'
import { ThemeProvider } from '../../theme/ThemeProvider'
import { AuthProvider } from '../auth/AuthProvider'
import { menuFor } from './menu'
import { hasServiceArt, ServiceArt } from './ServiceArt'
import { ServicesScreen } from './ServicesScreen'
import { PROMO_ART } from './usePromos'

// The whole catalogue, every drawing in it, and the mocks' deliberate latency:
// Jest's 5s default is too tight on a busy machine.
jest.setTimeout(20_000)

const mockNavigate = jest.fn()
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}))

const everything = menuFor(() => true)
const ids = everything.flatMap((group) => group.items.map((item) => item.id))

beforeAll(async () => {
  await hydrateStorage()
  await initI18n()
  await i18n.changeLanguage('en')
})

async function renderServices() {
  // The mock's session marker, so AuthProvider restores a retailer.
  vault.set(VaultKeys.mockPos, '20060794')
  await render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <AuthProvider>
          <ServicesScreen />
        </AuthProvider>
      </ThemeProvider>
    </I18nextProvider>,
  )
  // The app mounts this screen after the session is restored; here both happen
  // at once, so wait for the offers rather than for the first banner of any kind.
  await waitFor(() =>
    expect(screen.getAllByTestId('promo')[0]!.props.accessibilityLabel).toMatch(/^Offer/),
  )
}

describe('service artwork', () => {
  it.each(ids)('%s has artwork, and defines every gradient it paints with', async (id) => {
    expect(hasServiceArt(id)).toBe(true)
    const { toJSON } = await render(<ServiceArt id={id} size={64} />)
    const tree = JSON.stringify(toJSON())
    const painted = [...tree.matchAll(/"brushRef":"([\w-]+)"/g)].map((m) => m[1])
    const defined = new Set([...tree.matchAll(/"name":"(sa-[\w-]+)"/g)].map((m) => m[1]))
    // More than the ground shadow, which is always there.
    expect(new Set(painted).size).toBeGreaterThan(1)
    expect(painted.filter((ref) => !defined.has(ref))).toEqual([])
  })
})

describe('advert banners between categories', () => {
  it('only ask for artwork this app has', () => {
    expect(PROMO_ART.filter((id) => !hasServiceArt(id))).toEqual([])
  })

  it('puts one in every gap, never the same one twice running', async () => {
    await renderServices()
    const labels = screen
      .getAllByTestId('promo')
      .map((node) => node.props.accessibilityLabel as string)
    expect(labels).toHaveLength(everything.length - 1)
    labels.slice(1).forEach((label, i) => expect(label).not.toBe(labels[i]))
  })

  it('opens the offers from an offer banner', async () => {
    await renderServices()
    await fireEvent.press(screen.getAllByTestId('promo')[0]!)
    expect(mockNavigate).toHaveBeenCalledWith('Offers', undefined)
  })

  it('gets out of the way of a search', async () => {
    await renderServices()
    await fireEvent.changeText(screen.getByPlaceholderText('Find a service'), 'stock')
    await waitFor(() => expect(screen.queryAllByTestId('promo')).toHaveLength(0))
  })
})

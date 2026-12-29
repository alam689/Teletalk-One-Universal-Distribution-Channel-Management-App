import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { I18nextProvider } from 'react-i18next'
import { i18n, initI18n } from '../../i18n'
import { hydrateStorage } from '../../lib/storage'
import { ThemeProvider } from '../../theme/ThemeProvider'
import { PROMO_INTERVAL_MS, PromoCarousel } from './PromoCarousel'
import type { Promo } from './usePromos'

const promos: Promo[] = ['a', 'b', 'c'].map((id) => ({
  id,
  tag: 'Offer',
  title: `Advert ${id}`,
  body: 'Body',
  art: 'offers',
  to: { screen: 'Offers' },
  tone: 'forest',
}))

beforeAll(async () => {
  await hydrateStorage()
  await initI18n()
})

beforeEach(() => {
  jest.useFakeTimers()
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false)
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false)
})
afterEach(() => {
  jest.useRealTimers()
  jest.restoreAllMocks()
})

async function show(active = true) {
  await render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <PromoCarousel promos={promos} active={active} onOpen={jest.fn()} />
      </ThemeProvider>
    </I18nextProvider>,
  )
  await fireEvent(screen.getByTestId('promo-carousel').parent!, 'layout', {
    nativeEvent: { layout: { width: 360, height: 200, x: 0, y: 0 } },
  })
}

const hidden = { includeHiddenElements: true }
const current = () => screen.getByTestId('dot-current', hidden).props.nativeID as string
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms))

it('changes one at a time, and comes round to the first again', async () => {
  await show()
  const seen = [current()]
  for (let i = 0; i < 4; i++) {
    await wait(PROMO_INTERVAL_MS)
    seen.push(current())
  }
  expect(seen).toEqual([0, 1, 2, 0, 1].map((n) => `promo-dot-${n}`))
})

it('measures itself while the banners are still loading', async () => {
  const ui = (list: Promo[] | null) => (
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <PromoCarousel promos={list} active onOpen={jest.fn()} />
      </ThemeProvider>
    </I18nextProvider>
  )
  const { rerender, toJSON } = await render(ui(null))
  expect(JSON.stringify(toJSON())).not.toContain('promo-carousel')
  // On web the handler has to be there from the first render to be attached.
  await fireEvent(screen.root!, 'layout', {
    nativeEvent: { layout: { width: 360, height: 156, x: 0, y: 0 } },
  })
  await rerender(ui(promos))
  await wait(PROMO_INTERVAL_MS)
  expect(current()).toBe('promo-dot-1')
})

it('waits while a finger is on it', async () => {
  await show()
  await fireEvent(screen.getByTestId('promo-carousel'), 'touchStart')
  await wait(PROMO_INTERVAL_MS * 3)
  expect(current()).toBe('promo-dot-0')
  await fireEvent(screen.getByTestId('promo-carousel'), 'touchEnd')
  await wait(PROMO_INTERVAL_MS)
  expect(current()).toBe('promo-dot-1')
})

it('holds still behind another screen', async () => {
  await show(false)
  await wait(PROMO_INTERVAL_MS * 3)
  expect(current()).toBe('promo-dot-0')
})

it('holds still for a phone set to reduce motion', async () => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true)
  await show()
  await wait(PROMO_INTERVAL_MS * 3)
  expect(current()).toBe('promo-dot-0')
})

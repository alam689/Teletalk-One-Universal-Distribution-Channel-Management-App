import { fireEvent, render, screen } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { I18nextProvider } from 'react-i18next'
import { i18n, initI18n } from '../../i18n'
import { hydrateStorage } from '../../lib/storage'
import { ThemeProvider } from '../../theme/ThemeProvider'
import { CAPABILITIES_BY_ROLE } from '../auth/roles'
import { BalanceCard, DueStrip, FeatureRow } from './HomeCards'
import { quickActions } from './menu'

const go = jest.fn()

beforeAll(async () => {
  await hydrateStorage()
  await initI18n()
  await i18n.changeLanguage('en')
})
beforeEach(() => go.mockClear())

const show = (ui: ReactElement) =>
  render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>{ui}</ThemeProvider>
    </I18nextProvider>,
  )

describe('balance card', () => {
  const figures = [
    { id: 'commission', label: 'Commission today', value: '৳ 412.50', to: { screen: 'Commission' } },
    { id: 'stock', label: 'SIM stock', value: '148' },
  ]

  it('shows the float, and recharges from it', async () => {
    await show(<BalanceCard balance={11731.04} figures={figures} canRecharge onOpen={go} />)
    expect(screen.getByText('৳ 11,731.04')).toBeTruthy()
    await fireEvent.press(screen.getByText('Recharge'))
    expect(go).toHaveBeenCalledWith({ screen: 'Sale', id: 'recharge' })
  })

  it('has no recharge button for a session that cannot sell airtime', async () => {
    await show(<BalanceCard balance={1} figures={figures} canRecharge={false} onOpen={go} />)
    expect(screen.queryByText('Recharge')).toBeNull()
  })

  it('opens the screen behind a figure, only where there is one', async () => {
    await show(<BalanceCard balance={1} figures={figures} canRecharge onOpen={go} />)
    await fireEvent.press(screen.getByTestId('figure-stock'))
    expect(go).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByTestId('figure-commission'))
    expect(go).toHaveBeenCalledWith({ screen: 'Commission' })
  })

  it('never shows an unknown balance as zero', async () => {
    await show(<BalanceCard balance={undefined} figures={[]} canRecharge onOpen={go} />)
    expect(screen.getByText('—')).toBeTruthy()
  })
})

describe('outstanding strip', () => {
  it('is absent when nothing is owed, or nothing is known', async () => {
    await show(<DueStrip due={{ total: 0, overdue: 0, items: [] }} onOpen={go} />)
    expect(screen.queryByTestId('due-strip')).toBeNull()
    await show(<DueStrip due={null} onOpen={go} />)
    expect(screen.queryByTestId('due-strip')).toBeNull()
  })

  it('separates what is owed from what is late', async () => {
    await show(<DueStrip due={{ total: 500, overdue: 200, items: [] }} onOpen={go} />)
    expect(screen.getByText('Outstanding ৳ 500.00')).toBeTruthy()
    expect(screen.getByText('৳ 200.00 is overdue')).toBeTruthy()
    await fireEvent.press(screen.getByTestId('due-strip'))
    expect(go).toHaveBeenCalledWith({ screen: 'Outstanding' })
  })

  it('does not call it late when it is not', async () => {
    await show(<DueStrip due={{ total: 500, overdue: 0, items: [] }} onOpen={go} />)
    expect(screen.getByText('Nothing overdue')).toBeTruthy()
  })
})

it('features the four services a retailer uses most', async () => {
  const held = new Set(CAPABILITIES_BY_ROLE.retailer)
  await show(<FeatureRow items={quickActions((c) => held.has(c))} onOpen={go} />)
  expect(screen.getAllByTestId('feature').map((n) => n.props.accessibilityLabel)).toEqual([
    'Recharge',
    'New SIM activation',
    'Flexiload',
    'SIM stock',
  ])
})

import type { ReactElement } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { I18nextProvider } from 'react-i18next'
import { i18n, initI18n } from '../../i18n'
import { outbox } from '../../lib/outbox'
import { hydrateStorage } from '../../lib/storage'
import { installMockTransport } from '../../mocks/transport'
import { ThemeProvider } from '../../theme/ThemeProvider'
import { __resetActivationMock } from '../activation/activationMock'
import { queueRecharge, queueTransaction } from '../activation/activationApi'
import { EMPTY_FLOW_DATA } from '../activation/activationTypes'
import { DoneStep } from '../activation/FlowScreen'
import { findFlowSpec } from '../activation/flowSpec'
import { SaleScreen } from './SaleScreen'

/** Receipts against the real queue, transport and mock server. */

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: jest.fn(), setOptions: jest.fn() }),
}))
jest.mock('../auth/AuthProvider', () => ({ useSession: () => ({ posCode: '20060794' }) }))

jest.setTimeout(20_000)
const see = (text: string) =>
  waitFor(() => expect(screen.getByText(text)).toBeTruthy(), { timeout: 6_000 })

beforeAll(async () => {
  await hydrateStorage()
  await initI18n()
  await i18n.changeLanguage('en')
  installMockTransport()
})

beforeEach(() => {
  __resetActivationMock()
  for (const entry of outbox.list()) outbox.remove(entry.id)
})

const open = (ui: ReactElement) =>
  render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>{ui}</ThemeProvider>
    </I18nextProvider>,
  )

async function sell(msisdn: string) {
  await open(<SaleScreen route={{ params: { id: 'recharge', msisdn, amount: '100' } }} />)
  await fireEvent.press(screen.getByLabelText(/^Recharge · /))
}

it('says waiting until the server confirms, then says the recharge is complete', async () => {
  await sell('01512345678')
  await see(i18n.t('flow.queuedBody'))
  expect(screen.queryByText('Recharge complete')).toBeNull()

  await see('Recharge complete')
  expect(screen.queryByText(i18n.t('flow.queuedBody'))).toBeNull()
  expect(screen.queryByLabelText('Try again')).toBeNull()
})

it('shows the remedy for a refused recharge, and retries it as the same entry', async () => {
  await sell('01512345600')
  await see(i18n.t('error.msisdnNotFound'))

  await fireEvent.press(screen.getByLabelText('Try again'))
  await see(i18n.t('flow.queuedBody'))
  await see(i18n.t('error.msisdnNotFound'))
  expect(outbox.list()).toHaveLength(1)
})

it('reports an activation and its first recharge separately', async () => {
  const sim = queueTransaction({
    kind: 'activation',
    posCode: '20060794',
    simSerial: '8988012345678901234',
  })
  const recharge = queueRecharge({
    msisdn: '01512345600',
    amount: 50,
    posCode: '20060794',
    channel: 'sell',
  })
  const ctx = {
    data: {
      ...EMPTY_FLOW_DATA,
      outboxId: sim.id,
      rechargeOutboxId: recharge.id,
      rechargeAmount: '50',
    },
  } as Parameters<typeof DoneStep>[0]['ctx']
  await open(<DoneStep ctx={ctx} spec={findFlowSpec('simActivate')!} />)

  await see('SIM is active')
  await see(i18n.t('error.msisdnNotFound'))
})

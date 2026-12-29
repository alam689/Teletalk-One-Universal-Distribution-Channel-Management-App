import type { ReactElement } from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import { I18nextProvider } from 'react-i18next'
import { i18n, initI18n } from '../../i18n'
import { outbox } from '../../lib/outbox'
import { hydrateStorage } from '../../lib/storage'
import { installMockTransport } from '../../mocks/transport'
import { ThemeProvider } from '../../theme/ThemeProvider'
import { __resetActivationMock, sendMock } from '../activation/activationMock'
import { queueTransaction } from '../activation/activationApi'
import { ChoiceNumberScreen, MnpStatusScreen } from '../activation/NumberScreens'
import { __resetOpsMock } from './opsMock'
import { StockReconcileScreen, StockReturnScreen } from './StockOpsScreens'

/** Each service against the real queue, transport and mock server. */

jest.setTimeout(20_000)
const SLOW = { timeout: 6_000 }

beforeAll(async () => {
  await hydrateStorage()
  await initI18n()
  await i18n.changeLanguage('en')
  installMockTransport()
})

beforeEach(() => {
  __resetActivationMock()
  __resetOpsMock()
  for (const entry of outbox.list()) outbox.remove(entry.id)
})

const open = (ui: ReactElement) =>
  render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>{ui}</ThemeProvider>
    </I18nextProvider>,
  )

const press = async (label: string) => fireEvent.press(screen.getByLabelText(label))
const see = (text: string | RegExp) => waitFor(() => expect(screen.getByText(text)).toBeTruthy(), SLOW)

describe('choice number', () => {
  const search = async (digits: string) => {
    await fireEvent.changeText(screen.getByLabelText('Digits they want'), digits)
    await press('Search')
  }

  it('holds a number, then shows it as held', async () => {
    await open(<ChoiceNumberScreen />)
    await search('7777')
    await see('01510007777')
    await press('Hold')
    await see('The number is held for you.')
    expect(screen.getByText(/^held until/)).toBeTruthy()

    await press('Start another')
    await see('Held')
    expect(screen.queryByLabelText('Hold')).toBeNull()
  })

  it('says so when another counter took it first', async () => {
    await open(<ChoiceNumberScreen />)
    await search('7777')
    await see('01510007777')
    await sendMock({ id: 'rival', path: '/numbers/reserve', body: { msisdn: '01510007777' } } as never)
    await press('Hold')
    await see(i18n.t('error.numberTaken'))
    expect(screen.queryByText('The number is held for you.')).toBeNull()
  })

  it('tells no match from too few digits', async () => {
    await open(<ChoiceNumberScreen />)
    await search('0000')
    await see('No numbers found')
    await search('7')
    await see(i18n.t('error.patternTooShort'))
  })
})

it('MNP status lists what was just sent above the server’s own requests', async () => {
  await open(<MnpStatusScreen />)
  await see('01711223344')
  expect(screen.getByText(/unpaid balance/)).toBeTruthy()

  queueTransaction({
    kind: 'portIn',
    posCode: '20060794',
    msisdn: '01711223378',
    donorOperator: 'robi',
  })
  await see('01711223378')
  // Waiting until the server answers; only then is it a submitted request.
  await see('Submitted')
})

describe('stock return', () => {
  it('needs a quantity and a reason before it goes anywhere', async () => {
    await open(<StockReturnScreen />)
    await waitFor(() => expect(screen.getByLabelText('Agni')).toBeTruthy(), SLOW)
    await press('Send return')
    await see(i18n.t('error.movementEmpty'))

    await fireEvent.changeText(screen.getByLabelText('Agni'), '৫')
    await press('Send return')
    await see(i18n.t('error.reasonRequired'))
    expect(outbox.list()).toHaveLength(0)

    await press('Damaged').catch(() => fireEvent.press(screen.getByText('Damaged')))
    await press('Send return')
    await see('Sent.')
    // Bangla digits typed, Latin number sent.
    expect(outbox.list()[0]!.body).toMatchObject({
      kind: 'return',
      reasonCode: 'damaged',
      lines: [{ productCode: 'AGNI', quantity: 5 }],
    })
  })
})

it('a stock count hides the system figure, then shows the difference', async () => {
  await open(<StockReconcileScreen />)
  await waitFor(() => expect(screen.getByLabelText('Agni')).toBeTruthy(), SLOW)
  const form = within(screen.root!)
  expect(form.queryByDisplayValue('62')).toBeNull()

  await press('Submit count')
  await see(i18n.t('error.countEmpty'))

  await fireEvent.changeText(screen.getByLabelText('Agni'), '60')
  await fireEvent.changeText(screen.getByLabelText('Bornomala'), '41')
  // Zero is a count. An empty box is not.
  await fireEvent.changeText(screen.getByLabelText('Apon'), '0')
  await press('Submit count')

  await see('Count submitted.')
  expect(screen.getByText('−2')).toBeTruthy()
  expect(screen.getByText('Matches')).toBeTruthy()
  expect(screen.getByText('−12')).toBeTruthy()
  expect(screen.queryByText('Tarunno')).toBeNull()
})

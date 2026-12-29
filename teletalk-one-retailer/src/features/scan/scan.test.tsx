import type { ReactElement } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { I18nextProvider } from 'react-i18next'
import { i18n, initI18n } from '../../i18n'
import { bestNumber, localMsisdn } from '../../lib/contacts'
import { hydrateStorage } from '../../lib/storage'
import { ThemeProvider } from '../../theme/ThemeProvider'
import { QuickRecharge } from '../home/QuickRecharge'
import { iccidFrom } from './iccid'
import { ScanSimButton } from './SimScanner'

let mockPermission: { granted: boolean; canAskAgain: boolean } | null
const mockRequest = jest.fn()
let mockCamera: {
  onBarcodeScanned: (r: { data: string }) => void
  onMountError: () => void
} | null
jest.mock('expo-camera', () => ({
  useCameraPermissions: () => [mockPermission, mockRequest],
  CameraView: (props: never) => {
    mockCamera = props
    return null
  },
}))

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))

const mockPick = jest.fn()
const mockContacts = jest.fn()
jest.mock('expo-contacts', () => ({
  requestPermissionsAsync: () => mockContacts(),
  Contact: { presentPicker: () => mockPick() },
}))

jest.setTimeout(20_000)

const SERIAL = '8988015000001234567'

beforeAll(async () => {
  await hydrateStorage()
  await initI18n()
  await i18n.changeLanguage('en')
})
beforeEach(() => {
  mockPermission = { granted: true, canAskAgain: true }
  mockCamera = null
  mockContacts.mockResolvedValue({ granted: true })
})

const open = (ui: ReactElement) =>
  render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>{ui}</ThemeProvider>
    </I18nextProvider>,
  )

describe('iccidFrom', () => {
  it.each([
    [SERIAL, SERIAL],
    [`${SERIAL}0`, `${SERIAL}0`],
    [`ICCID:${SERIAL}F`, SERIAL],
    ['8988 0150 0000 1234 567', SERIAL],
    [`https://x.example/?s=${SERIAL}&p=1`, SERIAL],
    ['8941100601019', null], // the shop's price barcode
    [`12${SERIAL}`, null],
    [`${SERIAL}1234`, null],
    ['', null],
  ])('%s', (text, expected) => expect(iccidFrom(text)).toBe(expected))
})

describe('the scanner', () => {
  const start = async () => {
    const onScan = jest.fn()
    await open(<ScanSimButton onScan={onScan} />)
    expect(mockCamera).toBeNull()
    await fireEvent.press(screen.getByLabelText('Scan the SIM barcode'))
    return onScan
  }

  it('fills one serial once, however often the camera reports it', async () => {
    const onScan = await start()
    await act(async () => {
      mockCamera!.onBarcodeScanned({ data: SERIAL })
      mockCamera!.onBarcodeScanned({ data: SERIAL })
    })
    expect(onScan.mock.calls).toEqual([[SERIAL]])
    expect(screen.queryByLabelText('Close')).toBeNull()
  })

  it('stays open on another barcode and says why', async () => {
    const onScan = await start()
    await act(async () => mockCamera!.onBarcodeScanned({ data: '8941100601019' }))
    expect(screen.getByText(i18n.t('scan.wrong'))).toBeTruthy()
    expect(onScan).not.toHaveBeenCalled()
  })

  it('asks for the camera, and points to settings once refused', async () => {
    mockPermission = { granted: false, canAskAgain: true }
    await start()
    await fireEvent.press(screen.getByLabelText('Allow camera'))
    expect(mockRequest).toHaveBeenCalled()
    mockPermission = { granted: false, canAskAgain: false }
    await screen.rerender(
      <I18nextProvider i18n={i18n}>
        <ThemeProvider>
          <ScanSimButton onScan={jest.fn()} />
        </ThemeProvider>
      </I18nextProvider>,
    )
    expect(screen.getByLabelText('Open settings')).toBeTruthy()
  })

  it('says to type the number when the camera will not start', async () => {
    await start()
    await act(async () => mockCamera!.onMountError())
    expect(screen.getByText(i18n.t('scan.failed'))).toBeTruthy()
  })
})

describe('contact numbers', () => {
  it.each([
    ['+880 1512-345678', '01512345678'],
    ['8801512345678', '01512345678'],
    ['01712345678', '01712345678'],
    ['02-9551234', null],
    ['+91 98765 43210', null],
  ])('%s', (raw, expected) => expect(localMsisdn(raw)).toBe(expected))

  it('prefers the Teletalk number', () => {
    expect(bestNumber(['01712345678', undefined, '+8801512345678'])).toBe('01512345678')
    expect(bestNumber(['02-9551234'])).toBeNull()
  })
})

describe('quick recharge', () => {
  // The refusal below is logged, as it should be; the test output need not be.
  beforeAll(() => jest.spyOn(console, 'warn').mockImplementation(() => {}))
  afterAll(() => jest.restoreAllMocks())

  const fill = async (number: string, amount: string) => {
    await fireEvent.changeText(screen.getByLabelText(i18n.t('flow.msisdn')), number)
    await fireEvent.changeText(screen.getByLabelText(i18n.t('flow.amount')), amount)
  }
  const next = () => fireEvent.press(screen.getByLabelText(i18n.t('quick.next')))

  it('passes the sale on, then clears for the next customer', async () => {
    const onNext = jest.fn()
    await open(<QuickRecharge onNext={onNext} />)
    await fill('০১৫১২৩৪৫৬৭৮', '')
    await fireEvent.press(screen.getByLabelText('৳ 50'))
    await next()
    expect(onNext).toHaveBeenCalledWith({ msisdn: '01512345678', amount: '50' })
    expect(screen.getByLabelText(i18n.t('flow.msisdn')).props.value).toBe('')
  })

  it.each([
    ['01512345678', '5'],
    ['01512345678', ''],
    ['0151234', '50'],
  ])('refuses %s / %s', async (number, amount) => {
    const onNext = jest.fn()
    await open(<QuickRecharge onNext={onNext} />)
    await fill(number, amount)
    await next()
    expect(onNext).not.toHaveBeenCalled()
  })

  const pick = async () => {
    await open(<QuickRecharge onNext={jest.fn()} />)
    await fireEvent.press(screen.getByLabelText(i18n.t('quick.contacts')))
  }

  it('fills the number from a contact', async () => {
    mockPick.mockResolvedValue({ getPhones: async () => [{ number: '+880 1512-345678' }] })
    await pick()
    await waitFor(() =>
      expect(screen.getByLabelText(i18n.t('flow.msisdn')).props.value).toBe('01512345678'),
    )
  })

  it('explains a contact with no mobile, and a refusal', async () => {
    mockPick.mockResolvedValue({ getPhones: async () => [] })
    await pick()
    await waitFor(() => expect(screen.getByText(i18n.t('quick.noNumber'))).toBeTruthy())
    mockContacts.mockResolvedValue({ granted: false })
    await fireEvent.press(screen.getByLabelText(i18n.t('quick.contacts')))
    await waitFor(() => expect(screen.getByText(i18n.t('quick.contactsFailed'))).toBeTruthy())
  })
})

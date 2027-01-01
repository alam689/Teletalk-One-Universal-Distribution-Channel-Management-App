import { expect, it } from 'vitest'
import { act, screen, waitFor } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { RequireAuth } from '../../app/RequireAuth'
import { applyLang } from '../../i18n'
import { outbox } from '../../lib/outbox'
import { renderWithProviders } from '../../test/renderApp'
import { queueRecharge, queueTransaction } from '../activation/activationApi'
import { queueRequisitionAction } from '../ops/opsApi'
import HomePage from './HomePage'

/** The home screen against the real queue, transport and mock server. */
async function openHome(posCode: string) {
  await applyLang('en')
  sessionStorage.setItem('teletalk.mock.pos', posCode)
  renderWithProviders(
    <Routes>
      <Route element={<RequireAuth />}>
        <Route path="/" element={<HomePage />} />
      </Route>
    </Routes>,
  )
}

const STAT = { selector: '.stat__label' }
const figure = (label: string) => screen.getByText(label, STAT).nextElementSibling?.textContent

const sell = (msisdn: string, amount: number) =>
  act(() => void queueRecharge({ msisdn, amount, posCode: '20060794', channel: 'sell' }))

it('takes a confirmed recharge off the balance, and a refused one not', async () => {
  await openHome('20060794')
  await screen.findByText('TeleCharge balance', STAT)
  expect(figure('TeleCharge balance')).toMatch(/11,731\.04/)

  sell('01512345600', 200)
  await waitFor(() => expect(outbox.list()[0]?.status).toBe('failed'))
  sell('01512345678', 100)
  sell('01512345678', 50)
  await waitFor(() => expect(figure('TeleCharge balance')).toMatch(/11,581\.04/))
  // 3.5% of 150 on top of 412.50, and no SIM used.
  expect(figure('Commission today')).toMatch(/417\.75/)
  expect(figure('SIM stock')).toMatch(/^148/)
}, 20_000)

it('drops the pending count once an approval settles', async () => {
  await openHome('30040001')
  await screen.findByText('Pending approvals', STAT)
  expect(figure('Pending approvals')).toBe('4')

  act(
    () =>
      void queueRequisitionAction(
        { requisitionId: 'RQ-2026-0027', action: 'approve' },
        '30040001',
      ),
  )
  await waitFor(() => expect(figure('Pending approvals')).toBe('3'))
}, 20_000)

it('takes an activated SIM off the stock and adds its commission', async () => {
  await openHome('20060794')
  await screen.findByText('SIM stock', STAT)
  expect(figure('SIM stock')).toMatch(/^148/)

  act(
    () =>
      void queueTransaction({
        kind: 'activation',
        posCode: '20060794',
        simSerial: '8988015123456780025',
        productCode: 'TARUNNO',
      }),
  )
  await waitFor(() => expect(figure('SIM stock')).toMatch(/^147/))
  expect(figure('Commission today')).toMatch(/482\.50/)
  expect(figure('TeleCharge balance')).toMatch(/11,731\.04/)
}, 20_000)

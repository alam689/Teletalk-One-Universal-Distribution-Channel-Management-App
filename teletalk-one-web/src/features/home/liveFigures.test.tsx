import { expect, it } from 'vitest'
import { act, screen, waitFor } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { RequireAuth } from '../../app/RequireAuth'
import { applyLang } from '../../i18n'
import { outbox } from '../../lib/outbox'
import { renderWithProviders } from '../../test/renderApp'
import { queueRecharge } from '../activation/activationApi'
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

const figure = (label: string) => screen.getByText(label).nextElementSibling?.textContent

const sell = (msisdn: string, amount: number) =>
  act(() => void queueRecharge({ msisdn, amount, posCode: '20060794', channel: 'sell' }))

it('takes a confirmed recharge off the balance, and a refused one not', async () => {
  await openHome('20060794')
  await screen.findByText('TeleCharge balance')
  expect(figure('TeleCharge balance')).toMatch(/11,731\.04/)

  sell('01512345600', 200)
  await waitFor(() => expect(outbox.list()[0]?.status).toBe('failed'))
  sell('01512345678', 100)
  sell('01512345678', 50)
  await waitFor(() => expect(figure('TeleCharge balance')).toMatch(/11,581\.04/))
}, 20_000)

it('drops the pending count once an approval settles', async () => {
  await openHome('30040001')
  await screen.findByText('Pending approvals')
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

import { expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { renderWithProviders } from '../../test/renderApp'
import { RequireAuth } from '../../app/RequireAuth'
import { applyLang } from '../../i18n'
import { formatMoney } from '../../i18n/format'
import { getCommission } from '../counter/counterApi'
import HomePage from './HomePage'

it('has one main heading, and the commission the commission page itemises', async () => {
  await applyLang('en')
  sessionStorage.setItem('teletalk.mock.pos', '20060794')
  renderWithProviders(
    <Routes>
      <Route element={<RequireAuth />}>
        <Route path="/" element={<HomePage />} />
      </Route>
    </Routes>,
    { route: '/' },
  )

  expect(await screen.findAllByRole('heading', { level: 1 })).toHaveLength(1)
  const { total } = await getCommission('today')
  expect(screen.getByText(formatMoney(total, 'en'))).toBeInTheDocument()
})

import { expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { renderWithProviders } from '../../test/renderApp'
import { RequireAuth } from '../../app/RequireAuth'
import { applyLang } from '../../i18n'
import { formatMoney } from '../../i18n/format'
import { getCommission, getSales } from '../counter/counterApi'
import HomePage from './HomePage'

it.each(['20060794', '30020001', '30110001', '30120001'])(
  '%s: one main heading, and the commission page’s figure',
  async (pos) => {
    await applyLang('en')
    sessionStorage.setItem('teletalk.mock.pos', pos)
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
    expect((await getSales('today')).commission).toBe(total)
    expect(screen.getByText(formatMoney(total, 'en'))).toBeInTheDocument()
  },
)

import { beforeEach, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithProviders } from '../../test/renderApp'
import { applyLang } from '../../i18n'
import FaqPage from './FaqPage'
import { FAQ, searchFaq } from './faqTerms'

beforeEach(() => applyLang('en'))

it('has unique ids and both languages for every term', () => {
  const terms = FAQ.flatMap((group) => group.terms)
  expect(new Set(terms.map((x) => x.id)).size).toBe(terms.length)
  for (const { term, meaning } of terms) {
    expect(term.bn).toMatch(/[ঀ-৿]/)
    expect(meaning.bn).toMatch(/[ঀ-৿]/)
    expect(term.en + meaning.en).not.toMatch(/[ঀ-৿]/)
  }
})

it('finds a term typed in either language', () => {
  const ids = (q: string) => searchFaq(q).flatMap((g) => g.terms.map((x) => x.id))
  expect(ids('bvs')).toContain('bvs')
  expect(ids('বিভিএস')).toContain('bvs')
})

it('filters as you type and says when nothing matches', () => {
  renderWithProviders(<FaqPage />)
  expect(screen.getByText('MNP')).toBeInTheDocument()

  fireEvent.change(screen.getByLabelText('Search a word'), { target: { value: 'scratch' } })
  expect(screen.getByText('Scratch card')).toBeInTheDocument()
  expect(screen.queryByText('MNP')).toBeNull()

  fireEvent.change(screen.getByLabelText('Search a word'), { target: { value: 'zzz' } })
  expect(screen.getByText('No word found for "zzz".')).toBeInTheDocument()
})

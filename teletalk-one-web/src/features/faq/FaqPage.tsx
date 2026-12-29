import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EmptyState, Panel } from '../../components/data'
import { Field } from '../../components/ui'
import type { Lang } from '../../i18n/format'
import { searchFaq } from './faqTerms'
import '../counter/counter.css'
import './faq.css'

export default function FaqPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Lang
  const other: Lang = lang === 'bn' ? 'en' : 'bn'
  const [query, setQuery] = useState('')

  const groups = searchFaq(query)
  const count = groups.reduce((n, group) => n + group.terms.length, 0)

  return (
    <div className="screen">
      <header className="screen__head">
        <h1 className="screen__title">{t('item.faq')}</h1>
        <p className="screen__lede">{t('faq.lede')}</p>
      </header>

      <Field
        id="faqSearch"
        label={t('faq.search')}
        className="faq__search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t('faq.searchHint')}
        type="search"
        autoComplete="off"
        enterKeyHint="search"
      />
      <p className="visually-hidden" role="status" aria-live="polite">
        {query.trim() ? t('faq.count', { count }) : ''}
      </p>

      {count === 0 && <EmptyState icon="search" title={t('faq.none', { query: query.trim() })} />}

      {groups.map((group) => (
        <Panel key={group.id} title={group.title[lang]}>
          <dl className="faq">
            {group.terms.map(({ id, term, meaning }) => (
              <div key={id} className="faq__row">
                <dt className="faq__term">
                  {term[lang]}{' '}
                  <span className="faq__other" lang={other}>
                    {term[other]}
                  </span>
                </dt>
                <dd className="faq__meaning">{meaning[lang]}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      ))}
    </div>
  )
}

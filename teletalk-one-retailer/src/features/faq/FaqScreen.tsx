import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { Card, EmptyState, Field, Screen, SectionHead, Text } from '../../components/ui'
import type { Lang } from '../../i18n/format'
import { useTheme } from '../../theme/ThemeProvider'
import { searchFaq } from './faqTerms'

export function FaqScreen() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Lang
  const other: Lang = lang === 'bn' ? 'en' : 'bn'
  const { colors, space } = useTheme()
  const [query, setQuery] = useState('')

  const groups = searchFaq(query)
  const count = groups.reduce((n, group) => n + group.terms.length, 0)

  return (
    <Screen>
      <Text variant="small" tone="muted">
        {t('faq.lede')}
      </Text>
      <Field
        label={t('faq.search')}
        value={query}
        onChangeText={setQuery}
        placeholder={t('faq.searchHint')}
        autoCorrect={false}
        returnKeyType="search"
      />

      {count === 0 ? (
        <EmptyState icon="search" title={t('faq.none', { query: query.trim() })} />
      ) : query.trim() ? (
        <Text variant="caption" tone="muted">
          {t('faq.count', { count })}
        </Text>
      ) : null}

      {groups.map((group) => (
        <Card key={group.id}>
          <SectionHead title={group.title[lang]} />
          {group.terms.map(({ id, term, meaning }, i) => (
            <View
              key={id}
              style={{
                gap: space.s1,
                paddingTop: i ? space.s3 : 0,
                borderTopWidth: i ? StyleSheet.hairlineWidth : 0,
                borderTopColor: colors.rule,
              }}
            >
              <Text variant="body" weight="700" style={{ color: colors.brand }}>
                {term[lang]}
              </Text>
              <Text variant="caption" tone="muted">
                {term[other]}
              </Text>
              <Text variant="small">{meaning[lang]}</Text>
            </View>
          ))}
        </Card>
      ))}
    </Screen>
  )
}

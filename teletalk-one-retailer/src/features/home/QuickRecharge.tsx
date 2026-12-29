import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { Button, Field, IconButton, Text } from '../../components/ui'
import { formatIdentifier, formatQuantity, type Lang } from '../../i18n/format'
import { canPickContact, pickContact } from '../../lib/contacts'
import { logger } from '../../lib/logger'
import { useTheme } from '../../theme/ThemeProvider'
import { MAX_RECHARGE, MIN_RECHARGE, msisdnError } from '../activation/esafValidation'

const AMOUNTS = [20, 50, 100, 200]

/**
 * Number, amount, next — the transaction a counter does all day, begun without
 * leaving Home.
 *
 * It begins it and does not finish it. Money leaves on the recharge screen,
 * where the number and the amount are read once more before the button that
 * spends them; one mistyped tap here must cost nothing.
 */
export function QuickRecharge({
  onNext,
}: {
  onNext: (sale: { msisdn: string; amount: string }) => void
}) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Lang
  const { colors, space, radius } = useTheme()
  const [msisdn, setMsisdn] = useState('')
  const [amount, setAmount] = useState('')
  const [tried, setTried] = useState(false)
  const [contactError, setContactError] = useState<string | null>(null)

  const taka = Number(formatIdentifier(amount))
  const numberProblem = msisdnError(msisdn, true)
  const amountProblem =
    Number.isInteger(taka) && taka >= MIN_RECHARGE && taka <= MAX_RECHARGE
      ? null
      : 'error.amountRange'

  const next = () => {
    if (numberProblem || amountProblem) return setTried(true)
    onNext({ msisdn: formatIdentifier(msisdn), amount: String(taka) })
    // Home stays mounted, and the next customer is not this one.
    setMsisdn('')
    setAmount('')
    setTried(false)
  }

  const choose = async () => {
    setContactError(null)
    try {
      const picked = await pickContact()
      if (picked.kind === 'number') setMsisdn(picked.msisdn)
      if (picked.kind === 'none') setContactError('quick.noNumber')
    } catch (err) {
      logger.warn('contact picker failed', { err })
      setContactError('quick.contactsFailed')
    }
  }

  const problem = contactError ?? (tried ? numberProblem : null)

  return (
    <View
      style={{
        marginHorizontal: space.s3,
        marginTop: space.s3,
        padding: space.s4,
        gap: space.s3,
        borderRadius: radius.lg,
        backgroundColor: colors.surface,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.ruleSoft,
      }}
    >
      <Text weight="700">{t('quick.title')}</Text>
      <Field
        label={t('flow.msisdn')}
        value={msisdn}
        onChangeText={(value) => {
          setContactError(null)
          setMsisdn(value)
        }}
        error={problem ? t(problem) : undefined}
        placeholder="015XXXXXXXX"
        identifier
        maxLength={11}
        suffix={
          canPickContact ? (
            <IconButton
              name="user"
              label={t('quick.contacts')}
              color={colors.brand}
              onPress={() => void choose()}
            />
          ) : undefined
        }
      />
      <Field
        label={t('flow.amount')}
        value={amount}
        onChangeText={setAmount}
        error={tried && amountProblem ? t(amountProblem) : undefined}
        identifier
        maxLength={4}
      />
      <View style={{ flexDirection: 'row', gap: space.s2 }}>
        {AMOUNTS.map((value) => {
          const on = taka === value
          return (
            <Pressable
              key={value}
              onPress={() => setAmount(String(value))}
              accessibilityRole="radio"
              accessibilityLabel={`৳ ${formatQuantity(value, lang)}`}
              accessibilityState={{ checked: on }}
              style={{
                flex: 1,
                minHeight: 44,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: on ? colors.brand : colors.ruleControl,
                backgroundColor: on ? colors.brand : colors.surface,
              }}
            >
              <Text variant="small" weight="600" tone={on ? 'brandInk' : 'ink'}>
                ৳ {formatQuantity(value, lang)}
              </Text>
            </Pressable>
          )
        })}
      </View>
      <Button label={t('quick.next')} onPress={next} />
    </View>
  )
}

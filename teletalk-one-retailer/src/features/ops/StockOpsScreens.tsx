import { useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  Banner,
  Button,
  Card,
  Field,
  Pill,
  ResourceView,
  Screen,
  Text,
} from '../../components/ui'
import { formatQuantity, toLatinDigits, type Lang } from '../../i18n/format'
import { useResource } from '../../lib/useResource'
import { useTheme } from '../../theme/ThemeProvider'
import { Chooser } from '../activation/FlowScreen'
import { DemoData } from '../demo/DemoData'
import { countDemo, RETURN_DEMO } from '../demo/demoValues'
import { Outcome } from '../outbox/Outcome'
import * as api from './opsApi'
import type { ReconcileLine, ReconcileResult } from './opsTypes'

export const RETURN_REASONS = ['damaged', 'expired', 'wrongProduct', 'slowMoving'] as const

type Quantities = Record<string, string>

/** Whole units only, whichever digits they were typed in. */
const units = (raw: string) => toLatinDigits(raw).replace(/\D/g, '')

function QuantityFields({
  lines,
  values,
  onChange,
}: {
  lines: ReconcileLine[]
  values: Quantities
  onChange: (values: Quantities) => void
}) {
  const { i18n } = useTranslation()
  const lang = i18n.language as Lang
  return lines.map((line) => (
    <Field
      key={line.productCode}
      label={line.productName[lang]}
      value={values[line.productCode] ?? ''}
      onChangeText={(value) => onChange({ ...values, [line.productCode]: units(value) })}
      identifier
      maxLength={5}
    />
  ))
}

/* --------------------------------- return --------------------------------- */

/** Stock going back up the channel. A return without a reason is refused. */
export function StockReturnScreen() {
  const { t } = useTranslation()
  const lines = useResource('stock-lines', (signal) => api.getReconcileLines(signal))

  const [quantities, setQuantities] = useState<Quantities>({})
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sentId, setSentId] = useState<string | null>(null)

  const returned = Object.entries(quantities)
    .map(([productCode, value]) => ({ productCode, quantity: Number(value) }))
    .filter((line) => line.quantity > 0)
  const total = returned.reduce((sum, line) => sum + line.quantity, 0)

  const send = () => {
    if (total === 0) return setError('error.movementEmpty')
    if (!reason) return setError('error.reasonRequired')
    setError(null)
    setSentId(
      api.queueMovement({
        kind: 'return',
        lines: returned,
        reasonCode: reason,
        note: note.trim() || undefined,
      }).id,
    )
  }

  if (sentId) {
    return (
      <Screen>
        <Outcome
          id={sentId}
          doneKey="move.done"
          onAgain={() => {
            setSentId(null)
            setQuantities({})
            setReason('')
            setNote('')
          }}
        />
      </Screen>
    )
  }

  return (
    <Screen>
      <Text variant="small" tone="muted">
        {t('move.ledeReturn')}
      </Text>
      <DemoData
        options={RETURN_DEMO}
        onPick={(demo) => {
          setError(null)
          setQuantities(demo.quantities)
          setReason(demo.reason)
        }}
      />
      <Card>
        <Chooser
          label={t('flow.reason')}
          value={reason}
          onChange={(value) => {
            setError(null)
            setReason(value)
          }}
          options={RETURN_REASONS.map((code) => ({ value: code, label: t(`move.reason.${code}`) }))}
        />
        <ResourceView
          state={{ data: lines.data, loading: lines.loading, errorKey: lines.error }}
          emptyTitle={t('error.movementEmpty')}
          onRetry={lines.reload}
        >
          {(data) => (
            <>
              <QuantityFields
                lines={data}
                values={quantities}
                onChange={(next) => {
                  setError(null)
                  setQuantities(next)
                }}
              />
              <Field
                label={t('complaint.detail')}
                value={note}
                onChangeText={setNote}
                multiline
                numberOfLines={2}
              />
              <Text variant="caption" tone="muted">
                {t('req.totalUnits', { count: total })}
              </Text>
              {error ? <Banner tone="danger" icon="alert" text={t(error)} /> : null}
              <Button label={t('move.sendReturn')} icon="return" onPress={send} />
            </>
          )}
        </ResourceView>
      </Card>
    </Screen>
  )
}

/* ---------------------------------- count ---------------------------------- */

/**
 * A physical count against the system.
 *
 * The system's figure is never on this screen before the count is sent. Shown
 * first it would simply be copied, and every count would match.
 */
export function StockReconcileScreen() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Lang
  const { space } = useTheme()
  const lines = useResource('stock-lines', (signal) => api.getReconcileLines(signal))

  const [counts, setCounts] = useState<Quantities>({})
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sentId, setSentId] = useState<string | null>(null)

  const send = () => {
    // An empty box was not counted; a zero was, and found nothing.
    const counted = Object.entries(counts).filter(([, value]) => value !== '')
    if (counted.length === 0) return setError('error.countEmpty')
    setError(null)
    setSentId(
      api.queueReconcile({
        counts: Object.fromEntries(counted.map(([code, value]) => [code, Number(value)])),
        note: note.trim() || undefined,
      }).id,
    )
  }

  if (sentId) {
    return (
      <Screen>
        <Outcome
          id={sentId}
          doneKey="count.done"
          onAgain={() => {
            lines.reload()
            setSentId(null)
            setCounts({})
            setNote('')
          }}
        >
          {(result) =>
            Object.entries((result as ReconcileResult).variance).map(([code, delta]) => (
              <View
                key={code}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: space.s3,
                }}
              >
                <Text variant="small" weight="600" style={{ flex: 1 }}>
                  {lines.data?.find((line) => line.productCode === code)?.productName[lang] ?? code}
                </Text>
                <Pill
                  tone={delta === 0 ? 'ok' : 'danger'}
                  label={
                    delta === 0
                      ? t('count.matched')
                      : `${delta > 0 ? '+' : '−'}${formatQuantity(Math.abs(delta), lang)}`
                  }
                />
              </View>
            ))
          }
        </Outcome>
      </Screen>
    )
  }

  return (
    <Screen>
      <Text variant="small" tone="muted">
        {t('count.lede')}
      </Text>
      <DemoData
        options={countDemo(lines.data ?? [])}
        onPick={(demo) => {
          setError(null)
          setCounts(demo)
        }}
      />
      <Card>
        <ResourceView
          state={{ data: lines.data, loading: lines.loading, errorKey: lines.error }}
          emptyTitle={t('error.countEmpty')}
          onRetry={lines.reload}
        >
          {(data) => (
            <>
              <QuantityFields
                lines={data}
                values={counts}
                onChange={(next) => {
                  setError(null)
                  setCounts(next)
                }}
              />
              <Field
                label={t('complaint.detail')}
                value={note}
                onChangeText={setNote}
                multiline
                numberOfLines={2}
              />
              {error ? <Banner tone="danger" icon="alert" text={t(error)} /> : null}
              <Button label={t('count.submit')} icon="check" onPress={send} />
            </>
          )}
        </ResourceView>
      </Card>
    </Screen>
  )
}

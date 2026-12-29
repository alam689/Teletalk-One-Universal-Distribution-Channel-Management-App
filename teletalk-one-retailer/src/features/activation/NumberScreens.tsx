import { useState } from 'react'
import { RefreshControl, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  Button,
  Card,
  DataRow,
  EmptyState,
  Field,
  Pill,
  ResourceView,
  Screen,
  SectionHead,
  Text,
} from '../../components/ui'
import {
  formatDate,
  formatIdentifier,
  formatMoney,
  formatRelativeDay,
  formatTime,
  type Lang,
} from '../../i18n/format'
import type { OutboxEntry } from '../../lib/outbox'
import { useResource } from '../../lib/useResource'
import { useTheme } from '../../theme/ThemeProvider'
import { DemoData } from '../demo/DemoData'
import { NUMBER_DEMO } from '../demo/demoValues'
import { useOutbox } from '../outbox/OutboxBanner'
import { Outcome } from '../outbox/Outcome'
import * as api from './activationApi'
import type {
  ChoiceNumber,
  MnpStatus,
  NumberReservation,
  TransactionRequest,
  TransactionResult,
} from './activationTypes'

/* ----------------------------- choice number ----------------------------- */

/**
 * Search the pool, and hold a number while the customer decides.
 *
 * Two counters can press hold on the same number in the same second and no
 * client can settle that, so the server does: the hold goes through the queue
 * and the loser is told `numberTaken`.
 */
export function ChoiceNumberScreen() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Lang
  const { space } = useTheme()

  const [input, setInput] = useState('')
  const [pattern, setPattern] = useState('')
  const [heldId, setHeldId] = useState<string | null>(null)

  const results = useResource(`numbers:${pattern}`, (signal) =>
    pattern ? api.searchNumbers(pattern, signal) : Promise.resolve([] as ChoiceNumber[]),
  )

  const search = () => {
    const wanted = formatIdentifier(input)
    // The same digits again is a request to look again, not a no-op.
    if (wanted === pattern) results.reload()
    else setPattern(wanted)
  }

  if (heldId) {
    return (
      <Screen>
        <Outcome
          id={heldId}
          doneKey="choice.reserved"
          onAgain={() => {
            setHeldId(null)
            results.reload()
          }}
        >
          {(result) => {
            const held = result as NumberReservation
            return (
              <>
                <DataRow label={t('flow.msisdn')} value={held.msisdn} identifier />
                <DataRow label={t('flow.amount')} value={formatMoney(held.price, lang)} />
                {/* A time, not a countdown: the conversation at the counter
                    outlasts anybody's trust in a ticking number. */}
                <Text variant="small" weight="600">
                  {t('choice.heldUntil', { time: formatTime(held.reservedUntil, lang) })}
                </Text>
              </>
            )
          }}
        </Outcome>
      </Screen>
    )
  }

  return (
    <Screen>
      <Text variant="small" tone="muted">
        {t('choice.lede')}
      </Text>
      <DemoData options={NUMBER_DEMO} onPick={setInput} />
      <Field
        label={t('choice.pattern')}
        help={t('choice.patternHelp')}
        value={input}
        onChangeText={setInput}
        identifier
        maxLength={11}
        returnKeyType="search"
        onSubmitEditing={search}
      />
      <Button
        label={t('search.submit')}
        icon="search"
        busy={pattern !== '' && results.loading}
        disabled={formatIdentifier(input) === ''}
        onPress={search}
      />

      {pattern ? (
        <>
          <SectionHead title={t('choice.results')} />
          <ResourceView
            state={{
              // While a new search runs the old rows are the wrong answer.
              data: results.loading ? null : results.data,
              loading: results.loading,
              errorKey: results.error,
              isEmpty: results.data?.length === 0,
            }}
            emptyIcon="number"
            emptyTitle={t('choice.noneTitle')}
            emptyBody={t('choice.noneBody')}
          >
            {(numbers) => (
              <View style={{ gap: space.s2 }}>
                {numbers.map((number) => (
                  <Card key={number.msisdn}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: space.s3,
                      }}
                    >
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text weight="700" identifier>
                          {number.msisdn}
                        </Text>
                        <Text variant="caption" tone="muted">
                          {t(`choice.tier.${number.tier}`)} · {formatMoney(number.price, lang)}
                        </Text>
                      </View>
                      {number.status === 'available' ? (
                        <Button
                          label={t('choice.reserve')}
                          variant="secondary"
                          block={false}
                          onPress={() => setHeldId(api.queueNumberReservation(number.msisdn).id)}
                        />
                      ) : (
                        <Pill label={t(`choice.status.${number.status}`)} />
                      )}
                    </View>
                  </Card>
                ))}
              </View>
            )}
          </ResourceView>
        </>
      ) : null}
    </Screen>
  )
}

/* ------------------------------- MNP status ------------------------------- */

const MNP_TONE: Record<MnpStatus, 'ok' | 'warn' | 'danger' | 'muted'> = {
  submitted: 'muted',
  withOperator: 'warn',
  approved: 'warn',
  rejected: 'danger',
  completed: 'ok',
}

const isPort = (entry: OutboxEntry) => entry.kind === 'portIn' || entry.kind === 'portOut'

/**
 * Where each port request has got to.
 *
 * A port takes days, so the customer comes back to ask. Requests raised on
 * this phone are listed from the queue until the server's own list has them:
 * the one just sent is the first one anybody looks for.
 */
export function MnpStatusScreen() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Lang
  const { space } = useTheme()
  const requests = useResource('mnp-requests', (signal) => api.getMnpRequests(signal))
  const server = requests.data ?? []

  const mine = useOutbox()
    .filter(isPort)
    .map((entry) => ({
      entry,
      body: entry.body as TransactionRequest,
      reference: (entry.result as TransactionResult | undefined)?.transactionId,
    }))
    .filter(({ reference }) => !server.some((request) => request.id === reference))

  const days = { today: t('data.today'), yesterday: t('data.yesterday') }

  return (
    <Screen
      refreshControl={
        <RefreshControl refreshing={requests.loading} onRefresh={requests.reload} />
      }
    >
      <Text variant="small" tone="muted">
        {t('mnp.lede')}
      </Text>

      {mine.map(({ entry, body, reference }) => (
        <MnpCard
          key={entry.id}
          title={t(entry.kind === 'portIn' ? 'mnp.portIn' : 'mnp.portOut')}
          operator={body.donorOperator?.replace(/^./, (first) => first.toUpperCase())}
          msisdn={body.msisdn ?? ''}
          reference={reference ?? entry.id}
          when={formatRelativeDay(new Date(entry.queuedAt).toISOString(), lang, days)}
          note={entry.errorKey ? t(entry.errorKey) : undefined}
          pill={
            entry.status === 'settled' ? (
              <Pill tone={MNP_TONE.submitted} label={t('mnp.status.submitted')} />
            ) : (
              // Not the regulator's status: this one has not reached anybody.
              <Pill
                tone={entry.status === 'failed' ? 'danger' : 'brand'}
                label={t(`outbox.status.${entry.status}`)}
              />
            )
          }
        />
      ))}

      <ResourceView
        state={{
          data: requests.data,
          loading: requests.loading,
          errorKey: requests.error,
          isEmpty: false,
        }}
        emptyIcon="portIn"
        emptyTitle={t('mnp.emptyTitle')}
        onRetry={requests.reload}
      >
        {(rows) =>
          rows.length === 0 && mine.length === 0 ? (
            <EmptyState icon="portIn" title={t('mnp.emptyTitle')} body={t('mnp.emptyBody')} />
          ) : (
            <View style={{ gap: space.s4 }}>
              {rows.map((request) => (
                <MnpCard
                  key={request.id}
                  title={t(request.direction === 'in' ? 'mnp.portIn' : 'mnp.portOut')}
                  operator={request.operator}
                  msisdn={request.msisdn}
                  reference={request.id}
                  when={formatRelativeDay(request.raisedOn, lang, days)}
                  expected={
                    request.expectedBy
                      ? t('mnp.expectedBy', { date: formatDate(request.expectedBy, lang) })
                      : undefined
                  }
                  note={request.note?.[lang]}
                  pill={
                    <Pill
                      tone={MNP_TONE[request.status]}
                      label={t(`mnp.status.${request.status}`)}
                    />
                  }
                />
              ))}
            </View>
          )
        }
      </ResourceView>
    </Screen>
  )
}

function MnpCard({
  title,
  operator,
  msisdn,
  reference,
  when,
  expected,
  note,
  pill,
}: {
  title: string
  operator?: string
  msisdn: string
  reference: string
  when: string
  expected?: string
  /** The operator's own reason, because it is what gets read to the customer. */
  note?: string
  pill: React.ReactNode
}) {
  const { space } = useTheme()
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.s3 }}>
        <Text variant="small" weight="600" style={{ flex: 1 }}>
          {operator ? `${title} · ${operator}` : title}
        </Text>
        {pill}
      </View>
      <Text weight="700" identifier>
        {msisdn}
      </Text>
      <Text variant="caption" tone="muted" identifier>
        {reference}
      </Text>
      <Text variant="caption" tone="muted">
        {expected ? `${when} · ${expected}` : when}
      </Text>
      {note ? <Text variant="small">{note}</Text> : null}
    </Card>
  )
}

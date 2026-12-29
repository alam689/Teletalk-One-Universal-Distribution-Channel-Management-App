import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Banner, Button, Card, DataRow } from '../../components/ui'
import { outbox } from '../../lib/outbox'
import { useOutbox } from './OutboxBanner'

/**
 * What became of one queued action, for the screens whose answer the retailer
 * waits for: which number is held, what the count found.
 *
 * It follows the queue rather than guessing. Until the server has answered
 * this says "waiting", and only a settled entry is ever shown as done.
 */
export function Outcome({
  id,
  doneKey,
  onAgain,
  children,
}: {
  id: string
  doneKey: string
  onAgain: () => void
  /** Rendered with the server's answer, once there is one. */
  children?: (result: unknown) => ReactNode
}) {
  const { t } = useTranslation()
  const entry = useOutbox().find((e) => e.id === id)
  const status = entry?.status

  return (
    <>
      <Card>
        {status === 'settled' ? (
          <Banner tone="ok" icon="check" text={t(doneKey)} />
        ) : status === 'failed' ? (
          <Banner tone="danger" icon="alert" text={t(entry?.errorKey ?? 'error.generic')} />
        ) : (
          <Banner tone="brand" icon="cloud" text={t('flow.queuedBody')} />
        )}
        {status === 'settled' ? children?.(entry?.result) : null}
        <DataRow label={t('outbox.reference')} value={id} identifier />
      </Card>
      {status === 'failed' ? (
        <Button label={t('flow.retry')} icon="refresh" onPress={() => outbox.retry(id)} />
      ) : null}
      <Button
        label={t('wizard.startAnother')}
        icon="plus"
        variant={status === 'failed' ? 'secondary' : 'primary'}
        onPress={onAgain}
      />
    </>
  )
}

import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Banner, Button, Card, DataRow } from '../../components/ui'
import { outbox } from '../../lib/outbox'
import { useOutbox } from './OutboxBanner'

/**
 * Where one queued entry has got to, in a line: waiting, done, or the remedy.
 * `doneText` appears only once the server has confirmed the entry.
 */
export function OutcomeBanner({ id, doneText }: { id: string; doneText: string }) {
  const { t } = useTranslation()
  const entry = useOutbox().find((e) => e.id === id)

  if (entry?.status === 'settled') return <Banner tone="ok" icon="check" text={doneText} />
  if (entry?.status === 'failed') {
    return <Banner tone="danger" icon="alert" text={t(entry.errorKey ?? 'error.generic')} />
  }
  return <Banner tone="brand" icon="cloud" text={t('flow.queuedBody')} />
}

/** Sends a failed entry again, under the same key. Absent in any other state. */
export function RetryButton({ id }: { id: string }) {
  const { t } = useTranslation()
  const failed = useOutbox().some((e) => e.id === id && e.status === 'failed')
  if (!failed) return null
  return <Button label={t('flow.retry')} icon="refresh" onPress={() => outbox.retry(id)} />
}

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
        <OutcomeBanner id={id} doneText={t(doneKey)} />
        {status === 'settled' ? children?.(entry?.result) : null}
        <DataRow label={t('outbox.reference')} value={id} identifier />
      </Card>
      <RetryButton id={id} />
      <Button
        label={t('wizard.startAnother')}
        icon="plus"
        variant={status === 'failed' ? 'secondary' : 'primary'}
        onPress={onAgain}
      />
    </>
  )
}

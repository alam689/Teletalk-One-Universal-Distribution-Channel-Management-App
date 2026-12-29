import { act, renderHook } from '@testing-library/react-native'
import { clearAllDrafts, readDraft, saveDraft } from './draft'
import type { WizardStep } from './types'
import { useWizard } from './useWizard'

interface Data {
  nid: string
}

const steps: WizardStep<Data>[] = [
  { id: 'entry', labelKey: 'entry', render: () => null },
  { id: 'review', labelKey: 'review', render: () => null },
  { id: 'done', labelKey: 'done', terminal: true, render: () => null },
]
const initialData: Data = { nid: '' }
const open = () =>
  renderHook(() => useWizard<Data>({ id: 'flow', version: 1, titleKey: 't', initialData, steps }))

beforeEach(() => clearAllDrafts())

it('resumes work that was left half done', async () => {
  const first = await open()
  await act(async () => first.result.current.update({ nid: '1990123456' }))
  await act(async () => first.result.current.next())
  await first.unmount()

  const again = await open()
  expect(again.result.current.resumed).toBe(true)
  expect(again.result.current.step.id).toBe('review')
  expect(again.result.current.data.nid).toBe('1990123456')
})

it('opens fresh after a finished one, and keeps nothing of that customer', async () => {
  const first = await open()
  await act(async () => first.result.current.update({ nid: '1990123456' }))
  await act(async () => first.result.current.next())
  await act(async () => first.result.current.next())
  // The receipt stays up until the retailer leaves it.
  expect(first.result.current.step.id).toBe('done')
  expect(first.result.current.data.nid).toBe('1990123456')
  expect(readDraft('flow', 1)).toBeNull()
  await first.unmount()

  const again = await open()
  expect(again.result.current.resumed).toBe(false)
  expect(again.result.current.step.id).toBe('entry')
  expect(again.result.current.data.nid).toBe('')
})

it('discards a receipt stored by an older version', async () => {
  saveDraft<Data>('flow', 1, 'done', { nid: '1990123456' })
  const { result } = await open()
  expect(result.current.step.id).toBe('entry')
  expect(result.current.data.nid).toBe('')
  expect(readDraft('flow', 1)).toBeNull()
})

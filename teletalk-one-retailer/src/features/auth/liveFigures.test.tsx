import { Text } from 'react-native'
import { act, render, screen, waitFor } from '@testing-library/react-native'
import { hydrateStorage, vault, VaultKeys } from '../../lib/storage'
import { installMockTransport } from '../../mocks/transport'
import { queueRecharge } from '../activation/activationApi'
import { AuthProvider, useAuth } from './AuthProvider'

jest.setTimeout(20_000)

function Balance() {
  const { session } = useAuth()
  return <Text>{`balance ${session?.stats.balance ?? 'none'}`}</Text>
}

it('takes a confirmed recharge off the session’s balance', async () => {
  await hydrateStorage()
  installMockTransport()
  vault.set(VaultKeys.mockPos, '20060794')
  await render(
    <AuthProvider>
      <Balance />
    </AuthProvider>,
  )
  await waitFor(() => expect(screen.getByText('balance 11731.04')).toBeTruthy(), { timeout: 5000 })

  await act(async () => {
    queueRecharge({ msisdn: '01512345678', amount: 100, posCode: '20060794', channel: 'sell' })
  })
  await waitFor(() => expect(screen.getByText('balance 11631.04')).toBeTruthy(), { timeout: 5000 })
})

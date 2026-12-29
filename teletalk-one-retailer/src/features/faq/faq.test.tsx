import { fireEvent, render, screen } from '@testing-library/react-native'
import { I18nextProvider } from 'react-i18next'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { i18n, initI18n } from '../../i18n'
import { hydrateStorage } from '../../lib/storage'
import { ThemeProvider } from '../../theme/ThemeProvider'
import { FaqScreen } from './FaqScreen'

beforeAll(async () => {
  await hydrateStorage()
  await initI18n()
  await i18n.changeLanguage('en')
})

it('filters as you type and says when nothing matches', async () => {
  await render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider>
        <SafeAreaProvider
          initialMetrics={{
            frame: { x: 0, y: 0, width: 360, height: 780 },
            insets: { top: 0, left: 0, right: 0, bottom: 0 },
          }}
        >
          <FaqScreen />
        </SafeAreaProvider>
      </ThemeProvider>
    </I18nextProvider>,
  )
  expect(screen.getByText('MNP')).toBeTruthy()

  await fireEvent.changeText(screen.getByLabelText('Search a word'), 'scratch')
  expect(screen.getByText('Scratch card')).toBeTruthy()
  expect(screen.queryByText('MNP')).toBeNull()

  await fireEvent.changeText(screen.getByLabelText('Search a word'), 'zzz')
  expect(screen.getByText('No word found for "zzz".')).toBeTruthy()
})

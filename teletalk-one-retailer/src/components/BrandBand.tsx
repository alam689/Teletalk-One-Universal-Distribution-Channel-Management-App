import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { LinearGradient } from 'expo-linear-gradient'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '../theme/ThemeProvider'
import { TeletalkMark } from './TeletalkMark'
import { Text } from './ui'

/**
 * The green band that opens Home and sign-in. One component, so the brand does
 * not change shape as the retailer crosses from one to the other.
 *
 * It runs under the status bar, and leaves room at the bottom for whatever
 * follows to ride up over its edge — pull that up by `space.s5` and give it a
 * `zIndex`, because a gradient paints over a later sibling on web and Android.
 *
 * It stays dark in both themes: it always carries light text.
 */
export function BrandBand({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  const { t } = useTranslation()
  const { colors, space, theme } = useTheme()
  const insets = useSafeAreaInsets()
  const band: readonly [string, string] =
    theme === 'dark' ? ['#1b3b2e', '#234f3c'] : ['#255c45', '#2f7355']

  return (
    <LinearGradient
      colors={band}
      style={{
        paddingTop: insets.top + space.s4,
        paddingBottom: space.s7,
        paddingHorizontal: space.s2,
        flexDirection: 'row',
        alignItems: 'center',
      }}
    >
      {left}
      {/* The mark sits to the LEFT of the wordmark, in both languages. It is a
          lockup, not a stack: Bangla and English set to different widths, and a
          centred mark above a centred word drifts visibly when the language
          flips. Left of the name it stays put. */}
      <View
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space.s3,
        }}
      >
        <TeletalkMark size={44} color={colors.onBrand} />
        <View style={{ gap: 2, flexShrink: 1 }}>
          <Text variant="title" tone="onBrand">
            {t('app.name')}
          </Text>
          <Text variant="caption" style={{ color: colors.onBrandSoft }}>
            {t('app.dept')}
          </Text>
        </View>
      </View>
      {right}
    </LinearGradient>
  )
}

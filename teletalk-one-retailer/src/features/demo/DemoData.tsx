import { Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { Icon, type IconName } from '../../components/Icon'
import { Text } from '../../components/ui'
import { env } from '../../env'
import { useTheme } from '../../theme/ThemeProvider'
import type { DemoOption } from './demoValues'

/**
 * Tap to fill the form in, for whoever is testing the app.
 *
 * Two locks, and both must be open: a development build, and no real API. A
 * made-up NID offered beside a live activation form would be a way to raise a
 * false record, so against a real server this renders nothing at all.
 */
export function DemoData<T>({
  options,
  onPick,
}: {
  options: DemoOption<T>[]
  onPick: (patch: T) => void
}) {
  const { t } = useTranslation()
  const { colors, space, radius, tapMin } = useTheme()

  if (!env.isDev || !env.useMockApi || options.length === 0) return null

  // An icon as well as a colour: the outcome must not rest on hue alone.
  const look: Record<DemoOption<T>['outcome'], { icon: IconName; color: string }> = {
    ok: { icon: 'check', color: colors.ok },
    fail: { icon: 'alert', color: colors.danger },
    later: { icon: 'clock', color: colors.warn },
  }

  return (
    <View
      testID="demo-data"
      style={{
        gap: space.s2,
        padding: space.s3,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: colors.ruleControl,
      }}
    >
      <Text variant="caption" weight="700" tone="soft">
        {t('demo.title')}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s2 }}>
        {options.map((option) => {
          const { icon, color } = look[option.outcome]
          const label = t(option.labelKey)
          return (
            <Pressable
              key={`${option.labelKey}-${option.value ?? ''}`}
              onPress={() => onPick(option.patch)}
              accessibilityRole="button"
              accessibilityLabel={option.value ? `${label}, ${option.value}` : label}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.s2,
                minHeight: tapMin,
                maxWidth: '100%',
                paddingVertical: space.s1,
                paddingHorizontal: space.s3,
                borderRadius: radius.base,
                borderWidth: 1,
                borderColor: colors.rule,
                backgroundColor: pressed ? colors.surface3 : colors.surface,
              })}
            >
              <Icon name={icon} size={16} color={color} />
              <View style={{ flexShrink: 1 }}>
                <Text variant="caption" weight="600">
                  {label}
                </Text>
                {option.value ? (
                  <Text variant="caption" tone="muted" identifier>
                    {option.value}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          )
        })}
      </View>
      {options.some((option) => option.outcome === 'later') ? (
        <Text variant="caption" tone="muted">
          {t('demo.laterNote')}
        </Text>
      ) : null}
    </View>
  )
}

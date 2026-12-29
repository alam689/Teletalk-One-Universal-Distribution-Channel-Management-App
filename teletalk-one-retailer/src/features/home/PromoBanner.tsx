import { Pressable, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { LinearGradient } from 'expo-linear-gradient'
import { Icon } from '../../components/Icon'
import { Text } from '../../components/ui'
import { useTheme } from '../../theme/ThemeProvider'
import { promos as palettes } from '../../theme/tokens'
import type { Destination } from './menu'
import { ServiceArt } from './ServiceArt'
import type { Promo } from './usePromos'

/** Tall enough for a two-line Bangla body, so a loaded banner rarely moves the page. */
const MIN_HEIGHT = 156

/**
 * The banner that separates one service category from the next.
 *
 * `slot` is the gap's position on the page. Banners repeat in order when there
 * are more gaps than banners, so two neighbours are never the same one.
 */
export function PromoSlot({
  promos,
  slot,
  onOpen,
}: {
  promos: Promo[] | null
  slot: number
  onOpen: (to: Destination) => void
}) {
  const { t } = useTranslation()
  const { theme, colors, space, radius } = useTheme()

  if (!promos) {
    return (
      <View
        style={{ height: MIN_HEIGHT, borderRadius: radius.lg, backgroundColor: colors.surface3 }}
      />
    )
  }
  const promo = promos[slot % promos.length]
  if (!promo) return null
  const palette = palettes[theme]
  const tone = palette[promo.tone]

  return (
    <Pressable
      testID="promo"
      onPress={() => onOpen(promo.to)}
      accessibilityRole="button"
      accessibilityLabel={[promo.tag, promo.title, promo.body, promo.highlight]
        .filter(Boolean)
        .join('. ')}
      style={({ pressed }) => ({
        // Fills its page in the carousel, where neighbours differ in height.
        flexGrow: 1,
        borderRadius: radius.lg,
        overflow: 'hidden',
        opacity: pressed ? 0.9 : 1,
      })}
    >
      <LinearGradient
        colors={[tone.soft, tone.base]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0.6 }}
        style={{
          flexGrow: 1,
          minHeight: MIN_HEIGHT,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.s3,
          padding: space.s4,
        }}
      >
        {/* A disc of light behind the object, clear of the text column. */}
        <View
          style={{
            position: 'absolute',
            right: -44,
            top: -12,
            width: 180,
            height: 180,
            borderRadius: 90,
            backgroundColor: colors.surface,
            opacity: 0.4,
          }}
        />

        <View style={{ flex: 1, alignItems: 'flex-start', gap: space.s1 }}>
          <View
            style={{
              paddingHorizontal: space.s2,
              borderRadius: radius.pill,
              borderWidth: 1,
              borderColor: tone.accent,
            }}
          >
            <Text variant="caption" weight="600" style={{ color: tone.accent }}>
              {promo.tag}
            </Text>
          </View>
          <Text variant="heading" weight="700" style={{ color: palette.ink }}>
            {promo.title}
          </Text>
          <Text variant="caption" style={{ color: palette.ink }}>
            {promo.body}
          </Text>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: space.s2,
              marginTop: space.s1,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.s1,
                paddingHorizontal: space.s3,
                paddingVertical: space.s1,
                borderRadius: radius.pill,
                backgroundColor: tone.accent,
              }}
            >
              <Text variant="caption" weight="700" style={{ color: palette.ctaInk }}>
                {t('promo.cta')}
              </Text>
              <Icon name="chevron" size={12} color={palette.ctaInk} />
            </View>
            {promo.code ? (
              <Text variant="caption" weight="600" identifier style={{ color: tone.accent }}>
                {promo.code}
              </Text>
            ) : null}
          </View>
        </View>

        <View style={{ alignItems: 'center', gap: space.s1 }}>
          {promo.highlight ? (
            <Text variant="heading" weight="700" style={{ color: tone.accent }}>
              {promo.highlight}
            </Text>
          ) : null}
          <ServiceArt id={promo.art} size={92} />
        </View>
      </LinearGradient>
    </Pressable>
  )
}

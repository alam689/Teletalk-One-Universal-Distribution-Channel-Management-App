import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { LinearGradient } from 'expo-linear-gradient'
import { Icon } from '../../components/Icon'
import { Button, Text } from '../../components/ui'
import { formatMoney, type Lang } from '../../i18n/format'
import { useTheme } from '../../theme/ThemeProvider'
import type { Outstanding } from '../counter/counterTypes'
import { findMenuItem, type Destination, type MenuItem } from './menu'
import { ServiceArt } from './ServiceArt'

/**
 * The top of Home: what the outlet has, what it owes, and the four things it
 * does most. Everything here is a shortcut to a screen that also exists in the
 * grid below, so a session without the capability simply gets less of it.
 */

type Go = (to: Destination) => void

export interface HomeFigure {
  id: string
  label: string
  value: string
  /** Omitted when the session cannot open the screen behind the number. */
  to?: Destination
}

/** The float, large, beside the one button that spends it. */
export function BalanceCard({
  balance,
  figures,
  canRecharge,
  onOpen,
}: {
  balance: number | undefined
  figures: HomeFigure[]
  canRecharge: boolean
  onOpen: Go
}) {
  const { t, i18n } = useTranslation()
  const { colors, space, radius } = useTheme()
  const lang = i18n.language as Lang
  const recharge = findMenuItem('recharge')

  return (
    <View
      style={{
        marginHorizontal: space.s3,
        padding: space.s4,
        gap: space.s3,
        borderBottomLeftRadius: radius.lg,
        borderBottomRightRadius: radius.lg,
        backgroundColor: colors.surface,
        borderWidth: StyleSheet.hairlineWidth,
        borderTopWidth: 0,
        borderColor: colors.ruleSoft,
      }}
    >
      {/* Wraps: a seven-figure float in Bangla and the button do not share a
          320px row, and the number is the half that must never be cut. */}
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: space.s3,
        }}
      >
        <View>
          <Text variant="caption" tone="muted">
            {t('home.balanceLabel')}
          </Text>
          <Text variant="title" tone="brand">
            {balance === undefined ? '—' : formatMoney(balance, lang)}
          </Text>
        </View>
        {canRecharge && recharge ? (
          <Button
            label={t('item.recharge')}
            icon="bolt"
            block={false}
            onPress={() => onOpen(recharge.to)}
            style={{ borderRadius: radius.pill, paddingHorizontal: space.s4 }}
          />
        ) : null}
      </View>

      <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.rule }} />

      <View style={{ flexDirection: 'row', gap: space.s2 }}>
        {figures.map(({ id, label, value, to }) => (
          <Pressable
            key={id}
            testID={`figure-${id}`}
            disabled={!to}
            onPress={() => to && onOpen(to)}
            accessibilityRole={to ? 'button' : 'text'}
            accessibilityLabel={`${label}: ${value}`}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 44,
              // Numbers share a baseline when one label wraps and the others do not.
              justifyContent: 'space-between',
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Text variant="caption" tone="muted" numberOfLines={2}>
              {label}
            </Text>
            <Text variant="small" weight="700" numberOfLines={1}>
              {value}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

/**
 * What the outlet owes. Absent when it owes nothing — and absent when the
 * request failed, because a strip that guessed would be worse than none.
 */
export function DueStrip({ due, onOpen }: { due: Outstanding | null; onOpen: Go }) {
  const { t, i18n } = useTranslation()
  const { colors, space, radius } = useTheme()
  const lang = i18n.language as Lang
  const item = findMenuItem('outstanding')

  if (!item || !due || due.total <= 0) return null
  // Red is for money that is late, not for money that is merely owed.
  const late = due.overdue > 0
  const fg = late ? colors.danger : colors.warn
  const title = t('home.dueTitle', { amount: formatMoney(due.total, lang) })
  const detail = late
    ? t('home.dueLate', { amount: formatMoney(due.overdue, lang) })
    : t('home.dueOnTime')

  return (
    <Pressable
      testID="due-strip"
      onPress={() => onOpen(item.to)}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      style={({ pressed }) => ({
        marginHorizontal: space.s3,
        marginTop: space.s3,
        paddingVertical: space.s3,
        paddingHorizontal: space.s4,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.s3,
        borderRadius: radius.lg,
        backgroundColor: late ? colors.dangerWash : colors.warnWash,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Icon name="invoice" size={24} color={fg} />
      <View style={{ flex: 1 }}>
        <Text variant="small" weight="700" style={{ color: fg }}>
          {title}
        </Text>
        <Text variant="caption" style={{ color: fg }}>
          {detail}
        </Text>
      </View>
      <Icon name="chevron" size={16} color={fg} />
    </Pressable>
  )
}

/** Large cards for the few services a counter uses all day. Scrolls sideways. */
export function FeatureRow({ items, onOpen }: { items: MenuItem[]; onOpen: Go }) {
  const { t } = useTranslation()
  const { colors, space, radius, category } = useTheme()

  if (items.length === 0) return null

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginTop: space.s4, flexGrow: 0 }}
      contentContainerStyle={{ gap: space.s2, paddingHorizontal: space.s3 }}
    >
      {items.map((item) => (
        <Pressable
          key={item.id}
          testID="feature"
          onPress={() => onOpen(item.to)}
          accessibilityRole="button"
          accessibilityLabel={t(`item.${item.id}`)}
          style={({ pressed }) => ({
            // Two and a half to a 360px screen: the cut card says "scroll me".
            width: 128,
            borderRadius: radius.lg,
            overflow: 'hidden',
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <LinearGradient
            colors={[colors.surface, category(item.category).well]}
            style={{
              flex: 1,
              minHeight: 156,
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: space.s2,
              padding: space.s3,
              borderRadius: radius.lg,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: colors.rule,
            }}
          >
            <Text variant="small" weight="700" center numberOfLines={2}>
              {t(`item.${item.id}`)}
            </Text>
            <ServiceArt id={item.id} size={88} />
          </LinearGradient>
        </Pressable>
      ))}
    </ScrollView>
  )
}

import { useCallback, useEffect, useMemo, useRef } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useIsFocused, useNavigation } from '@react-navigation/native'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Text } from '../../components/ui'
import { Icon } from '../../components/Icon'
import { BrandBand } from '../../components/BrandBand'
import { useTheme } from '../../theme/ThemeProvider'
import { formatMoney, formatQuantity, type Lang } from '../../i18n/format'
import { useResource } from '../../lib/useResource'
import { useAuth, useSession } from '../auth/AuthProvider'
import { getCommission, getOutstanding, getStock } from '../counter/counterApi'
import { StatusBanners, useUnsettledCount } from '../outbox/OutboxBanner'
import { BalanceCard, DueStrip, FeatureRow, type HomeFigure } from './HomeCards'
import { PromoSlot } from './PromoBanner'
import { QuickRecharge } from './QuickRecharge'
import { PromoCarousel } from './PromoCarousel'
import { ServiceArt } from './ServiceArt'
import { usePromos } from './usePromos'
import { findMenuItem, menuFor, quickActions, type Destination, type MenuItem } from './menu'

/** Best first, so this keeps the live offers and campaigns. More never come round. */
const CAROUSEL_MAX = 6

/**
 * The counter's first screen, in the shape a Bangladeshi retailer already
 * knows: a green brand band, the account strip riding on it, and white sheets
 * carrying a three-column grid of everything the outlet can do.
 *
 * That is not imitation for its own sake. A retailer moves between four or five
 * banking and MFS apps on the same handset in a working day, and a home screen
 * that puts the grid where the others put it is a home screen they can already
 * use.
 *
 * **The whole screen is one scroll view.** The band is the first thing inside
 * it rather than a sibling above it, and the account strip overlaps it with a
 * negative margin. Two boxes overlapping across a scroll boundary is what
 * clipped the strip's top half the first time this was built.
 *
 * **The grid is grouped.** One flat run of twenty-six tiles is a wall; the
 * eight groups are how a retailer already thinks about the work — SIM, MNP,
 * recharge, stock, money, reports, campaigns, service — and each gets a heading
 * and its own sheet, so the separator between them is space rather than a line
 * to squint at.
 */
export function HomeScreen() {
  const { t, i18n } = useTranslation()
  const { colors, space, radius, category } = useTheme()
  const insets = useSafeAreaInsets()
  const navigation = useNavigation<{ navigate: (screen: string, params?: object) => void }>()
  const session = useSession()
  const { can } = useAuth()
  const lang = i18n.language as Lang
  const pending = useUnsettledCount()

  // Balance and today's commission come from the session: the sign-in response
  // already carries them, and a home screen that waits on two requests before
  // it can show a number is blank for three seconds on a 2G handover. The live
  // reads refresh what changes while the app is open.
  const { balance, commissionToday } = session.stats
  const commission = useResource('commission-today', (signal) => getCommission('today', signal))
  const stock = useResource('stock-sim', (signal) => getStock('sim', signal))
  const seesDue = can('outstanding.view')
  const due = useResource(`outstanding:${seesDue}`, (signal) =>
    seesDue ? getOutstanding(signal) : Promise.resolve(null),
  )

  const reload = useCallback(() => {
    commission.reload()
    stock.reload()
    due.reload()
  }, [commission, stock, due])

  // The tab stays mounted, so a sale made on another screen has to ask for
  // these again. New session figures are what says one went through.
  const readFor = useRef(session.stats)
  const refreshSales = useRef(() => {})
  refreshSales.current = () => {
    commission.reload()
    stock.reload()
  }
  useEffect(() => {
    if (readFor.current === session.stats) return
    readFor.current = session.stats
    refreshSales.current()
  }, [session.stats])

  const groups = useMemo(() => menuFor(can), [can])
  const featured = useMemo(() => quickActions(can), [can])
  const promos = usePromos()
  const focused = useIsFocused()

  const go = (to: Destination) =>
    navigation.navigate(to.screen, to.id ? { id: to.id } : undefined)

  /** The screen behind a number, if this session may open it. */
  const behind = (id: string): Destination | undefined => {
    const item = findMenuItem(id)
    return item && can(item.capability) ? item.to : undefined
  }

  const figures: HomeFigure[] = [
    {
      id: 'commission',
      label: t('home.commissionLabel'),
      value: formatMoney(commission.data?.total ?? commissionToday ?? 0, lang),
      to: behind('commission'),
    },
    {
      id: 'stock',
      label: t('home.stockLabel'),
      value: formatQuantity(stock.data?.total ?? session.stats.simStock ?? 0, lang),
      to: behind('simStock'),
    },
    {
      id: 'outbox',
      label: t('outbox.title'),
      value: formatQuantity(pending, lang),
      to: { screen: 'Outbox' },
    },
  ]

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper }}
      // The first tap on a button counts even while the keypad is up.
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingBottom: space.s8 }}
      refreshControl={
        <RefreshControl
          refreshing={commission.loading || stock.loading || due.loading}
          onRefresh={reload}
          tintColor={colors.brand}
          progressViewOffset={insets.top}
        />
      }
    >
      {/* Light clock and battery on the green, and only while it is in front:
          tabs stay mounted, and the other screens open on a pale header. */}
      {focused ? <StatusBar style="light" /> : null}
      <BrandBand />

      {/* The account strip, overlapping the band. The overflow opens the
          profile, which is where the outlet's details and sign-out live. */}
      <View
        style={{
          // Above the band. A gradient establishes its own stacking context on
          // web and elevates itself on Android, so without this the strip's
          // first line is painted over — which is exactly what it did.
          zIndex: 1,
          elevation: 2,
          marginTop: -space.s5,
          marginHorizontal: space.s3,
          padding: space.s4,
          borderTopLeftRadius: radius.lg,
          borderTopRightRadius: radius.lg,
          backgroundColor: colors.brandPanel,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.s3,
        }}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(255,255,255,0.18)',
          }}
        >
          <Icon name="store" size={24} color={colors.onBrand} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" weight="700" tone="onBrand" numberOfLines={1}>
            {session.name[lang]}
          </Text>
          <Text variant="caption" identifier style={{ color: colors.onBrandSoft }}>
            BD {session.posCode}
          </Text>
        </View>
        <Pressable
          onPress={() => navigation.navigate('Profile')}
          accessibilityRole="button"
          accessibilityLabel={t('nav.account')}
          hitSlop={8}
          style={{ width: 32, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="list" size={20} color={colors.onBrand} />
        </Pressable>
      </View>

      <BalanceCard
        balance={balance}
        figures={figures}
        canRecharge={can('recharge.sell')}
        onOpen={go}
      />

      {can('recharge.sell') ? (
        <QuickRecharge
          onNext={(sale) => navigation.navigate('Sale', { id: 'recharge', ...sale })}
        />
      ) : null}

      <DueStrip due={due.data} onOpen={go} />

      <View style={{ paddingHorizontal: space.s3, paddingTop: space.s3 }}>
        <StatusBanners />
      </View>

      <FeatureRow items={featured} onOpen={go} />

      <View style={{ marginTop: space.s4 }}>
        <PromoCarousel
          promos={promos && promos.slice(0, CAROUSEL_MAX)}
          active={focused}
          onOpen={go}
        />
      </View>

      {groups.map((group, groupIndex) => (
        <View key={group.id} style={{ marginTop: space.s4 }}>
          {/* The heading, with the rule running off to the right — the
              separator between one kind of work and the next. */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.s3,
              marginHorizontal: space.s4,
              marginBottom: space.s2,
            }}
          >
            <Text variant="small" weight="700" tone="soft">
              {t(`group.${group.id}`)}
            </Text>
            <View
              style={{
                flex: 1,
                height: StyleSheet.hairlineWidth,
                backgroundColor: colors.rule,
              }}
            />
          </View>

          <View
            style={{
              marginHorizontal: space.s3,
              borderRadius: radius.xl,
              backgroundColor: colors.surface,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: colors.ruleSoft,
              overflow: 'hidden',
              flexDirection: 'row',
              flexWrap: 'wrap',
            }}
          >
            {group.items.map((item, index) => (
              <Cell
                key={item.id}
                item={item}
                index={index}
                total={group.items.length}
                onPress={() => go(item.to)}
                tint={category(item.category)}
              />
            ))}
          </View>

          {/* An advert between one kind of work and the next, as the MFS apps
              do. Not after the last group: the OTP notice closes the page. */}
          {groupIndex < groups.length - 1 ? (
            <View style={{ marginHorizontal: space.s3, marginTop: space.s4 }}>
              <PromoSlot promos={promos} slot={groupIndex} onOpen={go} />
            </View>
          ) : null}
        </View>
      ))}

      {/* The last thing on the page is not an advert. It is the one message
          that prevents the fraud this channel actually sees:
          nobody from Teletalk ever asks for an OTP. */}
      <View
        style={{
          margin: space.s3,
          marginTop: space.s5,
          padding: space.s4,
          borderRadius: radius.lg,
          backgroundColor: colors.brandWash,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.s3,
        }}
      >
        <Icon name="shield" size={28} color={colors.brand} />
        <Text variant="small" tone="brand" weight="600" style={{ flex: 1 }}>
          {t('home.otpNotice')}
        </Text>
      </View>
    </ScrollView>
  )
}

/* --------------------------------- pieces --------------------------------- */

function Cell({
  item,
  index,
  total,
  onPress,
  tint,
}: {
  item: MenuItem
  index: number
  total: number
  onPress: () => void
  tint: { well: string; ink: string }
}) {
  const { t } = useTranslation()
  const { colors, space } = useTheme()

  // The cell draws its own dividers, so the last column and the last row do not
  // end in a stray line. `flexBasis: 33.33%` rather than three fixed tracks
  // keeps a three-item group and a seven-item one looking like one screen.
  // Also the last item: a five-tile group ends two across, and a right border
  // drawn against empty space is a line to nowhere.
  const lastColumn = index % 3 === 2 || index === total - 1
  const rows = Math.ceil(total / 3)
  const lastRow = Math.floor(index / 3) === rows - 1

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t(`item.${item.id}`)}
      style={({ pressed }) => ({
        flexBasis: '33.33%',
        alignItems: 'center',
        gap: space.s2,
        paddingVertical: space.s3,
        paddingHorizontal: space.s2,
        backgroundColor: pressed ? colors.surface2 : 'transparent',
        borderRightWidth: lastColumn ? 0 : StyleSheet.hairlineWidth,
        borderBottomWidth: lastRow ? 0 : StyleSheet.hairlineWidth,
        borderColor: colors.ruleSoft,
      })}
    >
      <LinearGradient
        colors={[colors.surface2, tint.well]}
        style={{
          alignSelf: 'stretch',
          height: 80,
          borderRadius: 16,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ServiceArt id={item.id} size={66} />
      </LinearGradient>
      <Text variant="caption" weight="600" center numberOfLines={2}>
        {t(`item.${item.id}`)}
      </Text>
    </Pressable>
  )
}

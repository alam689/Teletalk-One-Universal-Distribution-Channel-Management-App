import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AccessibilityInfo,
  Platform,
  ScrollView,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native'
import { useTheme } from '../../theme/ThemeProvider'
import type { Destination } from './menu'
import { PromoSlot } from './PromoBanner'
import type { Promo } from './usePromos'

/** Long enough to read two lines of Bangla. */
export const PROMO_INTERVAL_MS = 4000
/** Scroll positions reported during our own slide are transit, not arrivals. */
const SLIDE_MS = 700

/** True when the phone asks for stillness, or is being read aloud. */
function useStillness(): boolean {
  const [still, setStill] = useState(false)

  useEffect(() => {
    let live = true
    let reduce = false
    let reader = false
    const apply = () => {
      if (live) setStill(reduce || reader)
    }
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      reduce = on
      apply()
    })
    const subs = [
      AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => {
        reduce = on
        apply()
      }),
    ]
    // A browser cannot answer this one, and react-native-web always says yes.
    if (Platform.OS !== 'web') {
      void AccessibilityInfo.isScreenReaderEnabled().then((on) => {
        reader = on
        apply()
      })
      subs.push(
        AccessibilityInfo.addEventListener('screenReaderChanged', (on) => {
          reader = on
          apply()
        }),
      )
    }
    return () => {
      live = false
      for (const sub of subs) sub?.remove()
    }
  }, [])

  return still
}

/**
 * Adverts one at a time, changing by themselves.
 *
 * It loops forwards: a copy of the first banner sits after the last, and once
 * the copy has been shown the row jumps back unseen. It holds still while a
 * finger is on it, while Home is not the screen in front, and for anyone whose
 * phone asks for less motion — they can still swipe.
 */
export function PromoCarousel({
  promos,
  active,
  onOpen,
}: {
  promos: Promo[] | null
  active: boolean
  onOpen: (to: Destination) => void
}) {
  const { colors, space } = useTheme()
  const row = useRef<ScrollView>(null)
  const [width, setWidth] = useState(0)
  const [page, setPage] = useState(0)
  const [touched, setTouched] = useState(false)
  const slidingUntil = useRef(0)
  const still = useStillness()

  const count = promos?.length ?? 0

  // One timeout per page rather than an interval, so a swipe restarts the clock
  // and nobody has a banner pulled away the moment they reach it.
  useEffect(() => {
    if (!active || touched || still || width === 0 || count < 2) return
    const timer = setTimeout(() => {
      let from = page
      if (from >= count) {
        row.current?.scrollTo({ x: 0, animated: false })
        from = 0
      }
      slidingUntil.current = Date.now() + SLIDE_MS
      row.current?.scrollTo({ x: (from + 1) * width, animated: true })
      setPage(from + 1)
    }, PROMO_INTERVAL_MS)
    return () => clearTimeout(timer)
  }, [active, touched, still, width, count, page])

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width === 0 || Date.now() < slidingUntil.current) return
      setPage(Math.round(e.nativeEvent.contentOffset.x / width))
    },
    [width],
  )

  const renderRow = (list: Promo[]) => {
    const pages = count > 1 ? [...list, list[0]!] : list
    return (
      <>
        <ScrollView
          ref={row}
          testID="promo-carousel"
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={32}
          onScroll={onScroll}
          onTouchStart={() => {
            slidingUntil.current = 0
            setTouched(true)
          }}
          onTouchEnd={() => setTouched(false)}
          onTouchCancel={() => setTouched(false)}
        >
          {width > 0
            ? pages.map((promo, i) => {
                const copy = i === count
                return (
                  <View
                    key={copy ? 'copy' : promo.id}
                    style={{ width, paddingHorizontal: space.s3 }}
                    aria-hidden={copy}
                    importantForAccessibility={copy ? 'no-hide-descendants' : 'auto'}
                  >
                    <PromoSlot promos={pages} slot={i} onOpen={onOpen} />
                  </View>
                )
              })
            : null}
        </ScrollView>

        {count > 1 ? (
          <View
            aria-hidden
            importantForAccessibility="no-hide-descendants"
            style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}
          >
            {list.map((promo, i) => {
              const current = i === page % count
              return (
                <View
                  key={promo.id}
                  testID={current ? 'dot-current' : 'dot'}
                  nativeID={`promo-dot-${i}`}
                  style={{
                    width: current ? 22 : 7,
                    height: 7,
                    borderRadius: 4,
                    backgroundColor: current ? colors.brand : colors.ruleControl,
                    opacity: current ? 1 : 0.45,
                  }}
                />
              )
            })}
          </View>
        ) : null}
      </>
    )
  }

  if (promos && count === 0) return null

  // The placeholder sits inside the same measured container as the row. On web
  // an `onLayout` that arrives after mount is never attached, so measuring only
  // once the banners had loaded left the row with no width and nothing in it.
  return (
    <View style={{ gap: space.s2 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {promos ? (
        renderRow(promos)
      ) : (
        <View style={{ paddingHorizontal: space.s3 }}>
          <PromoSlot promos={null} slot={0} onOpen={onOpen} />
        </View>
      )}
    </View>
  )
}

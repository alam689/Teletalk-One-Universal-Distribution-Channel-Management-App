import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { formatMoney, type Lang } from '../../i18n/format'
import { useResource } from '../../lib/useResource'
import { useAuth } from '../auth/AuthProvider'
import type { PromoTone } from '../../theme/tokens'
import { getCampaigns, getOffers } from '../counter/counterApi'
import type { Campaign, Offer } from '../counter/counterTypes'
import { findMenuItem, type Destination } from './menu'

export interface Promo {
  id: string
  /** Short label saying what kind of banner this is. */
  tag: string
  title: string
  body: string
  /** The figure worth shouting about — an offer's price. */
  highlight?: string
  /** What the customer dials. Latin in both languages. */
  code?: string
  /** Service whose artwork stands on the banner. */
  art: string
  to: Destination
  tone: PromoTone
}

const TONES: PromoTone[] = ['forest', 'plum', 'night', 'ember']
const OFFER_ART = ['offers', 'flexiload', 'recharge']
const CAMPAIGN_ART = ['campaigns', 'commission', 'target']

/**
 * Banners for our own services. They fill the gaps once live campaigns and
 * offers run out, and carry the whole page for a role that may see neither.
 * They describe a service and never a price or a bonus: anything with a figure
 * in it has to come from the server.
 */
const HOUSE = ['simActivate', 'mnpPortIn', 'commission', 'salesReport', 'support', 'notifications']

/** Every drawing a banner can ask for; a test checks they all exist. */
export const PROMO_ART = [...OFFER_ART, ...CAMPAIGN_ART, ...HOUSE]

function interleave<T>(a: T[], b: T[]): T[] {
  return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]])
    .flat()
    .filter((x) => x !== undefined)
}

/**
 * The banners this session may see, best first. `null` while loading, so the
 * page can hold the space instead of jumping when they land. A failed request
 * is not an error state here: an advert that did not load is not the
 * retailer's problem, and house banners take its place.
 */
export function usePromos(): Promo[] | null {
  const { t, i18n } = useTranslation()
  const lang = i18n.language as Lang
  const { can } = useAuth()
  const seesOffers = can('offer.view')
  const seesCampaigns = can('campaign.view')

  const offers = useResource<Offer[]>(`promo-offers:${seesOffers}`, (signal) =>
    seesOffers ? getOffers(signal) : Promise.resolve([]),
  )
  const campaigns = useResource<Campaign[]>(`promo-campaigns:${seesCampaigns}`, (signal) =>
    seesCampaigns ? getCampaigns(signal) : Promise.resolve([]),
  )
  const loading = offers.loading || campaigns.loading

  return useMemo(() => {
    if (loading) return null
    const now = Date.now()

    const fromOffers = (offers.data ?? []).map((o, i) => ({
      id: o.id,
      tag: t('promo.offer'),
      title: o.name[lang],
      body: o.body[lang],
      highlight: o.price === undefined ? undefined : formatMoney(o.price, lang),
      code: o.code,
      art: OFFER_ART[i % OFFER_ART.length]!,
      to: { screen: 'Offers' },
    }))

    const fromCampaigns = (campaigns.data ?? [])
      .filter((c) => Date.parse(c.startsOn) <= now && Date.parse(c.endsOn) >= now)
      .map((c, i) => ({
        id: c.id,
        tag: t('promo.campaign'),
        title: c.name[lang],
        body: c.body[lang],
        art: CAMPAIGN_ART[i % CAMPAIGN_ART.length]!,
        to: { screen: 'Campaigns' },
      }))

    const house = HOUSE.flatMap((id) => {
      const item = findMenuItem(id)
      if (!item || !can(item.capability)) return []
      return [
        {
          id,
          tag: t('promo.house'),
          title: t(`promo.${id}Title`),
          body: t(`promo.${id}Body`),
          art: id,
          to: item.to,
        },
      ]
    })

    return [...interleave<Omit<Promo, 'tone'>>(fromOffers, fromCampaigns), ...house].map(
      (p, i) => ({ ...p, tone: TONES[i % TONES.length]! }),
    )
  }, [loading, offers.data, campaigns.data, t, lang, can])
}

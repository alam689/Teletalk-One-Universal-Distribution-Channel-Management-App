import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { formatMoney, type Lang } from '../../i18n/format'
import { useResource } from '../../lib/useResource'
import { useAuth } from '../auth/AuthProvider'
import type { Capability } from '../auth/authApi'
import { getCampaigns, getOffers } from '../counter/counterApi'
import type { Campaign, Offer } from '../counter/counterTypes'

export type PromoTone = 'forest' | 'night' | 'plum' | 'ember'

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
  to: string
  tone: PromoTone
}

const TONES: PromoTone[] = ['forest', 'plum', 'night', 'ember']
const OFFER_ART = ['offers', 'flexiload', 'recharge']
const CAMPAIGN_ART = ['campaigns', 'commission', 'performance']

/**
 * Banners for our own services. They fill the gaps once live campaigns and
 * offers run out, and carry the whole page for a role that may see neither.
 * They describe a service and never a price or a bonus: anything with a figure
 * in it has to come from the server.
 */
const HOUSE: { id: string; capability: Capability }[] = [
  { id: 'simActivate', capability: 'sim.activate' },
  { id: 'mnpPortIn', capability: 'mnp.portIn' },
  { id: 'commission', capability: 'commission.view' },
  { id: 'salesReport', capability: 'report.sales' },
  { id: 'support', capability: 'support.contact' },
  { id: 'notifications', capability: 'notification.view' },
]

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
      to: '/services/offers',
    }))

    const fromCampaigns = (campaigns.data ?? [])
      .filter((c) => Date.parse(c.startsOn) <= now && Date.parse(c.endsOn) >= now)
      .map((c, i) => ({
        id: c.id,
        tag: t('promo.campaign'),
        title: c.name[lang],
        body: c.body[lang],
        art: CAMPAIGN_ART[i % CAMPAIGN_ART.length]!,
        to: '/services/campaigns',
      }))

    const house = HOUSE.filter((h) => can(h.capability)).map((h) => ({
      id: h.id,
      tag: t('promo.house'),
      title: t(`promo.${h.id}Title`),
      body: t(`promo.${h.id}Body`),
      art: h.id,
      to: `/services/${h.id}`,
    }))

    return [...interleave<Omit<Promo, 'tone'>>(fromOffers, fromCampaigns), ...house].map(
      (p, i) => ({ ...p, tone: TONES[i % TONES.length]! }),
    )
  }, [loading, offers.data, campaigns.data, t, lang, can])
}

import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/Icon'
import { ServiceArt } from './ServiceArt'
import type { Promo } from './usePromos'
import './promo.css'

/**
 * The banner that separates one service category from the next.
 *
 * `slot` is the gap's position on the page. Banners repeat in order when there
 * are more gaps than banners, so two neighbours are never the same one.
 */
export function PromoSlot({ promos, slot }: { promos: Promo[] | null; slot: number }) {
  const { t } = useTranslation()

  if (!promos) return <div className="promo promo--loading" aria-hidden="true" />
  const promo = promos[slot % promos.length]
  if (!promo) return null

  return (
    <Link className="promo" data-tone={promo.tone} to={promo.to}>
      <span className="promo__copy">
        <span className="promo__tag">{promo.tag}</span>
        <span className="promo__title">{promo.title}</span>
        <span className="promo__body">{promo.body}</span>
        <span className="promo__foot">
          <span className="promo__cta">
            {t('promo.cta')}
            <Icon name="chevron" size={14} />
          </span>
          {promo.code && <span className="promo__code">{promo.code}</span>}
        </span>
      </span>
      <span className="promo__stage">
        {promo.highlight && <span className="promo__price">{promo.highlight}</span>}
        <ServiceArt id={promo.art} />
      </span>
    </Link>
  )
}

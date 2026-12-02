// Smart Matching блогы (ЗЖ 5, WBS 1.5; SoW D-02; UAT-06): «Жоғалды» хабарландыруына ұқсас
// «Табылды» хабарландырулары (және керісінше). Есептеуді backend жасайды (services/matching.py).

import type { CSSProperties } from 'react'
import { useApi } from '../../api/ApiProvider'
import { useI18n } from '../../i18n/useI18n'
import { useAsync } from '../../lib/useAsync'
import gridStyles from './listingGrid.module.css'
import { ListingCard } from './ListingCard'
import styles from './MatchesSection.module.css'

export function MatchesSection({ listingId }: { listingId: string }) {
  const { t } = useI18n()
  const { listings } = useApi()
  const { state } = useAsync(`matches:${listingId}`, (signal) =>
    listings.matches(listingId, signal),
  )

  // Қате болса блокты көрсетпейміз: негізгі хабарландыру беті жұмыс істей береді.
  if (state.status === 'error') return null

  return (
    <section className={styles.section} aria-labelledby="matches-heading">
      <h2 id="matches-heading" className={styles.heading}>
        {t('matches.title')}
      </h2>
      <p className={styles.lead}>{t('matches.lead')}</p>

      {state.status === 'loading' ? (
        <p role="status" className={styles.muted}>
          {t('state.loading')}
        </p>
      ) : null}

      {state.status === 'success' && state.data.length === 0 ? (
        <p className={styles.muted}>{t('matches.empty')}</p>
      ) : null}

      {state.status === 'success' && state.data.length > 0 ? (
        <ul className={gridStyles.grid}>
          {state.data.map((match, index) => (
            <li
              key={match.listing.id}
              className={gridStyles.item}
              style={{ '--index': index } as CSSProperties}
            >
              <p className={styles.score}>
                <strong>{t('matches.score', { score: match.score })}</strong>
                <span>
                  {match.reasons.map((reason) => t(`matches.reason.${reason}`)).join(' · ')}
                </span>
              </p>
              <ListingCard listing={match.listing} />
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  )
}

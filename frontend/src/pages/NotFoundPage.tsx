// Белгісіз мекенжайға арналған «Бет табылмады» беті.

import { Link } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { useI18n } from '../i18n/useI18n'
import styles from './NotFoundPage.module.css'

export function NotFoundPage() {
  const { t } = useI18n()
  return (
    <>
      <PageHeader title={t('notFound.title')} lead={t('notFound.lead')} />
      <Link to="/" className={styles.back}>
        {t('notFound.back')}
      </Link>
    </>
  )
}

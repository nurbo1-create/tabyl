import { useParams } from 'react-router-dom'
import { InProgress } from '../components/InProgress'
import { PageHeader } from '../components/PageHeader'
import { useI18n } from '../i18n/useI18n'

export function ListingDetailsPage() {
  const { t } = useI18n()
  const { id } = useParams()
  return (
    <>
      <PageHeader title={t('details.title')} lead={<code>{id}</code>} />
      <InProgress task="FE-03" />
    </>
  )
}

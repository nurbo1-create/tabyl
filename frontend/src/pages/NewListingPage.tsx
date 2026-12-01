import { InProgress } from '../components/InProgress'
import { PageHeader } from '../components/PageHeader'
import { useI18n } from '../i18n/useI18n'

export function NewListingPage() {
  const { t } = useI18n()
  return (
    <>
      <PageHeader title={t('newListing.title')} />
      <InProgress task="FE-05" />
    </>
  )
}

import { InProgress } from '../components/InProgress'
import { PageHeader } from '../components/PageHeader'
import { useI18n } from '../i18n/useI18n'

export function CatalogPage() {
  const { t } = useI18n()
  return (
    <>
      <PageHeader title={t('catalog.title')} lead={t('catalog.lead')} />
      <InProgress task="FE-03" />
    </>
  )
}

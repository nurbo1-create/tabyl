import { InProgress } from '../components/InProgress'
import { PageHeader } from '../components/PageHeader'
import { useI18n } from '../i18n/useI18n'

export function LoginPage() {
  const { t } = useI18n()
  return (
    <>
      <PageHeader title={t('login.title')} />
      <InProgress task="FE-02" />
    </>
  )
}

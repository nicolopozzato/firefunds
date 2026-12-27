import { useTranslation } from 'react-i18next'
import ClassificationTable from '@/components/ClassificationTable'
import CategoryPeriodFigures from '@/components/CategoryPeriodFigures'
import PageHeader from '@/components/PageHeader'
import { useIsMobile } from '@/hooks/use-media-query'

/**
 * Phones: the categories with what went through each in the period (each
 * opens its page, where it is edited). Larger screens: the table to manage
 * them, then the same figures.
 */
export default function Categories() {
  const { t } = useTranslation()
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <div className="space-y-5">
        <PageHeader title={t('categories.title')} />
        <CategoryPeriodFigures />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <ClassificationTable
        resource="categories"
        basePath="/categories"
        title={t('categories.title')}
        description={t('categories.description')}
        emptyTitle={t('categories.empty')}
        emptyDescription={t('categories.emptyDescription')}
      />
      <CategoryPeriodFigures />
    </div>
  )
}

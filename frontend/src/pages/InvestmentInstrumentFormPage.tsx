import { useParams } from 'react-router-dom'
import InvestmentInstrumentForm from '@/components/InvestmentInstrumentForm'
import FormSkeleton from '@/components/FormSkeleton'
import { useTranslation } from 'react-i18next'
import { useInvestmentInstrument } from '@/hooks/use-investments'

export default function InvestmentInstrumentFormPage() {
  const { t } = useTranslation()
  const { id } = useParams<{ id?: string }>()
  const isEditing = !!id
  const { data: instrument, isLoading } = useInvestmentInstrument(id ?? '')

  if (isEditing && isLoading) {
    return (
      <div className="mx-auto max-w-xl space-y-5">
        <h1 className="page-title">{t('investmentInstruments.editTitle')}</h1>
        <FormSkeleton fieldCount={4} />
      </div>
    )
  }

  return <InvestmentInstrumentForm instrument={isEditing ? instrument : undefined} />
}

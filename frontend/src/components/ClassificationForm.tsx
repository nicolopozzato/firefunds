import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import FormRow, { FormRowGroup } from '@/components/FormRow'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useCreateClassification, useUpdateClassification } from '@/hooks/use-classification'
import { useFormFill } from '@/hooks/use-form-fill'
import { handleApiError } from '@/lib/error-handler'
import type { ClassificationResource } from '@/lib/classification-api'
import type { Classification } from '@/types/classification'
import FormActions from '@/components/FormActions'

interface ClassificationFormProps {
  resource: ClassificationResource
  basePath: string
  title: string
  item?: Classification
}

export default function ClassificationForm({
  resource,
  basePath,
  title,
  item,
}: ClassificationFormProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const createItem = useCreateClassification(resource)
  const updateItem = useUpdateClassification(resource)

  const [name, setName] = useState(item?.name ?? '')
  const [notes, setNotes] = useState(item?.notes ?? '')

  // Once per category or tag, not on every refetch: see useFormFill.
  useFormFill(item?.id ?? 'new', () => {
    setName(item?.name ?? '')
    setNotes(item?.notes ?? '')
  })

  const isEditing = !!item
  const isSaving = createItem.isPending || updateItem.isPending

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()

    const payload = { name, notes: notes || null }

    try {
      if (isEditing) {
        await updateItem.mutateAsync({ id: item.id, data: payload })
      } else {
        await createItem.mutateAsync(payload)
      }

      navigate(basePath)
    } catch (error) {
      toast.error(handleApiError(error))
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <h1 className="page-title">{title}</h1>

      <form onSubmit={handleSubmit} className="space-y-5">
        <FormRowGroup>
          <FormRow label={t('classificationCommon.name')} htmlFor="name">
            <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} />
          </FormRow>
          <FormRow wide>
            <Textarea id="notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('classificationCommon.notes')} />
          </FormRow>
        </FormRowGroup>

        <FormActions>
          <Button type="button" variant="outline" onClick={() => navigate(basePath)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={isSaving}>
            {t('common.save')}
          </Button>
        </FormActions>
      </form>
    </div>
  )
}

import NumberInput from '@/components/NumberInput'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import FormRow, { FormRowGroup } from '@/components/FormRow'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useCreateInvestmentInstrument, useUpdateInvestmentInstrument } from '@/hooks/use-investments'
import { useCurrencyOptions } from '@/hooks/use-currencies'
import { useFormFill } from '@/hooks/use-form-fill'
import Combobox from '@/components/Combobox'
import { handleApiError } from '@/lib/error-handler'
import { useAuth } from '@/contexts/AuthContext'
import { formatRate, rateFromWhiteListShare } from '@/lib/capital-gains-tax'
import type { InvestmentAssetClass, InvestmentInstrument, InvestmentInstrumentType } from '@/types/investment'
import FormActions from '@/components/FormActions'

const INSTRUMENT_TYPES: InvestmentInstrumentType[] = ['etf', 'stock', 'bond', 'fund', 'cryptocurrency', 'other']
const ASSET_CLASSES: InvestmentAssetClass[] = ['equity', 'bond', 'money_market', 'other']

const basePath = '/investments/instruments'

interface InvestmentInstrumentFormProps {
  instrument?: InvestmentInstrument
}

interface FormState {
  name: string
  type: InvestmentInstrumentType | ''
  /** 'none': not said, counted as invested. */
  assetClass: InvestmentAssetClass | 'none'
  ticker: string
  yahooTicker: string
  isin: string
  capitalGainsTaxRate: string
  /** Empty on a new instrument: worked out (Yahoo, else the user's own). */
  currencyCode: string
}

function initialState(instrument?: InvestmentInstrument): FormState {
  return {
    name: instrument?.name ?? '',
    type: instrument?.type ?? '',
    assetClass: instrument?.assetClass ?? 'none',
    ticker: instrument?.ticker ?? '',
    yahooTicker: instrument?.yahooTicker ?? '',
    isin: instrument?.isin ?? '',
    capitalGainsTaxRate: instrument?.capitalGainsTaxRate != null ? String(Number(instrument.capitalGainsTaxRate)) : '',
    currencyCode: instrument?.currencyCode ?? '',
  }
}

export default function InvestmentInstrumentForm({ instrument }: InvestmentInstrumentFormProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const createInstrument = useCreateInvestmentInstrument()
  const updateInstrument = useUpdateInvestmentInstrument()

  const [form, setForm] = useState<FormState>(initialState(instrument))
  const { user } = useAuth()
  const currencyOptions = useCurrencyOptions()
  const userRate = Number(user?.capitalGainsTaxRate ?? '26')
  // Only an input aid: typing the white-list share fills in the rate (the share itself isn't saved).
  const [whiteListShare, setWhiteListShare] = useState('')

  const handleWhiteListShareChange = (value: string) => {
    setWhiteListShare(value)
    if (value === '' || Number.isNaN(Number(value))) return
    const share = Math.min(100, Math.max(0, Number(value)))
    setForm((current) => ({ ...current, capitalGainsTaxRate: String(Number(rateFromWhiteListShare(userRate, share))) }))
  }

  const handleRateChange = (value: string) => {
    setForm((current) => ({ ...current, capitalGainsTaxRate: value }))
    setWhiteListShare('') // a rate typed by hand no longer matches the share
  }

  // Once per instrument, not on every refetch: see useFormFill.
  useFormFill(instrument?.id ?? 'new', () => setForm(initialState(instrument)))

  const isEditing = !!instrument
  const isSaving = createInstrument.isPending || updateInstrument.isPending

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()

    if (!form.type) return

    const payload = {
      name: form.name,
      type: form.type,
      ticker: form.ticker || null,
      yahooTicker: form.yahooTicker || null,
      isin: form.isin || null,
      capitalGainsTaxRate: form.capitalGainsTaxRate || null,
      currencyCode: form.currencyCode || undefined,
      assetClass: form.assetClass === 'none' ? null : form.assetClass,
    }

    try {
      if (isEditing) {
        await updateInstrument.mutateAsync({ id: instrument.id, data: payload })
      } else {
        await createInstrument.mutateAsync(payload)
      }

      navigate(basePath)
    } catch (error) {
      toast.error(handleApiError(error))
    }
  }

  const upper = { autoCapitalize: 'characters', autoCorrect: 'off', spellCheck: false } as const

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <h1 className="page-title">{t(isEditing ? 'investmentInstruments.editTitle' : 'investmentInstruments.add')}</h1>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <FormRowGroup>
            <FormRow wide>
              <Input id="name" required value={form.name} placeholder={t('investmentInstruments.name')} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </FormRow>
            <FormRow label={t('investmentInstruments.type')} htmlFor="type">
              <Select value={form.type} onValueChange={(value) => setForm({ ...form, type: value as InvestmentInstrumentType })}>
                <SelectTrigger id="type">
                  <SelectValue placeholder={t('transactionForm.choose')} />
                </SelectTrigger>
                <SelectContent>
                  {INSTRUMENT_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {t(`investmentInstruments.type_${type}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormRow>
            <FormRow label={t('investmentInstruments.assetClass')} htmlFor="assetClass">
              <Select value={form.assetClass} onValueChange={(value) => setForm({ ...form, assetClass: value as FormState['assetClass'] })}>
                <SelectTrigger id="assetClass">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t('instrumentClass.none')}</SelectItem>
                  {ASSET_CLASSES.map((assetClass) => (
                    <SelectItem key={assetClass} value={assetClass}>
                      {t(`instrumentClass.${assetClass}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormRow>
            <FormRow label={t('investmentInstruments.currency')}>
              <Combobox
                options={currencyOptions}
                value={form.currencyCode}
                onChange={(value) => setForm({ ...form, currencyCode: value })}
                placeholder={t('investmentInstruments.currencyAutomatic')}
                clearable={!isEditing}
              />
            </FormRow>
          </FormRowGroup>
          <p className="px-4 text-xs text-muted-foreground">{t('investmentInstruments.assetClassHint')}</p>
        </div>

        <section className="space-y-2">
          <h2 className="group-label px-1">{t('investmentInstruments.sectionCodes')}</h2>
          <FormRowGroup>
            <FormRow label={t('investmentInstruments.ticker')} htmlFor="ticker">
              <Input id="ticker" {...upper} value={form.ticker} onChange={(e) => setForm({ ...form, ticker: e.target.value.toUpperCase() })} />
            </FormRow>
            <FormRow label={t('investmentInstruments.isin')} htmlFor="isin">
              <Input id="isin" {...upper} className="font-mono" value={form.isin} onChange={(e) => setForm({ ...form, isin: e.target.value.toUpperCase() })} />
            </FormRow>
            <FormRow label={t('investmentInstruments.yahooTicker')} htmlFor="yahooTicker">
              <Input
                id="yahooTicker"
                {...upper}
                placeholder={form.ticker || t('investmentInstruments.yahooTickerPlaceholder')}
                value={form.yahooTicker}
                onChange={(e) => setForm({ ...form, yahooTicker: e.target.value.toUpperCase() })}
              />
            </FormRow>
          </FormRowGroup>
          <p className="px-4 text-xs text-muted-foreground">{t('investmentInstruments.yahooTickerHint')}</p>
        </section>

        <section className="space-y-2">
          <h2 className="group-label px-1">{t('investmentInstruments.sectionTax')}</h2>
          <FormRowGroup>
            <FormRow label={t('investmentInstruments.capitalGainsTaxRate')} htmlFor="capitalGainsTaxRate">
              <NumberInput
                id="capitalGainsTaxRate"
                className="tabular-nums"
                placeholder={formatRate(userRate)}
                value={form.capitalGainsTaxRate}
                onValueChange={(value) => handleRateChange(value)}
              />
            </FormRow>
            <FormRow label={t('investmentInstruments.whiteListShare')} htmlFor="whiteListShare">
              <NumberInput
                id="whiteListShare"
                className="tabular-nums"
                value={whiteListShare}
                onValueChange={(value) => handleWhiteListShareChange(value)}
              />
            </FormRow>
          </FormRowGroup>
          <p className="px-4 text-xs text-muted-foreground">{t('investmentInstruments.capitalGainsTaxRateHint', { rate: formatRate(userRate) })}</p>
        </section>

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

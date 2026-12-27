import NumberInput from '@/components/NumberInput'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import SegmentedControl from '@/components/ui/segmented-control'
import FormRow, { FormRowGroup } from '@/components/FormRow'
import { TradeDescriptionField } from '@/components/DescriptionField'
import QuickDates from '@/components/QuickDates'
import FormSkeleton from '@/components/FormSkeleton'
import Combobox from '@/components/Combobox'
import { useAccountOpenPositions, useAllAccounts } from '@/hooks/use-accounts'
import { useAllInvestmentInstruments } from '@/hooks/use-investments'
import { useFormFill } from '@/hooks/use-form-fill'
import { useRecurringTransaction } from '@/hooks/use-recurring'
import {
  useCreateInvestmentTransaction,
  useInvestmentTransaction,
  useUpdateInvestmentTransaction,
} from '@/hooks/use-investment-transactions'
import { handleApiError } from '@/lib/error-handler'
import { cn, currencySymbolFor, deviceTimezone, formatAccountBalance, formatMoney, formatQuantity, fromDatetimeLocal, nowAsDatetimeLocal, numberFormatter, toDatetimeLocal } from '@/lib/utils'
import type { InvestmentTransaction, InvestmentTransactionType } from '@/types/investment'
import FormShortcuts from '@/components/FormShortcuts'
import { MOD_KEY } from '@/lib/keyboard'
import FormActions from '@/components/FormActions'

function isInvestmentTransactionType(value: string | null): value is InvestmentTransactionType {
  return value === 'buy' || value === 'sell'
}

/** Quantity × unit price rounded to cents, what a broker usually charges; null while either is missing. */
function suggestAmount(quantity: string, unitPrice: string): string | null {
  const q = Number(quantity)
  const p = Number(unitPrice)
  if (!quantity || !unitPrice || Number.isNaN(q) || Number.isNaN(p)) return null
  return (Math.round(q * p * 100) / 100).toFixed(2)
}

/** BUY total = amount + fees + taxes; SELL total = amount - fees - taxes. */
function computeTotal(type: InvestmentTransactionType, amount: string, fees: string, taxes: string): number | null {
  const a = Number(amount)
  const costs = Number(fees || '0') + Number(taxes || '0')
  if (!amount || Number.isNaN(a) || Number.isNaN(costs)) return null
  return type === 'buy' ? a + costs : a - costs
}

export default function InvestmentTransactionFormPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id } = useParams<{ id?: string }>()
  const isEditing = !!id
  const [searchParams] = useSearchParams()
  const cloneFromId = searchParams.get('cloneFrom')
  const isCloning = !!cloneFromId
  // The purchase of a recurring plan (PAC), from its reminder: filled in from the plan, linked to it on save.
  const recurringId = isEditing ? null : searchParams.get('recurringId')
  const { data: plan } = useRecurringTransaction(recurringId ?? '')
  const createTransaction = useCreateInvestmentTransaction()
  const updateTransaction = useUpdateInvestmentTransaction()
  const { data: existingTransaction } = useInvestmentTransaction(id ?? cloneFromId ?? '')

  const { data: accountsResponse, isLoading: isLoadingAccounts } = useAllAccounts('asset')
  const investmentAccounts = (accountsResponse?.items ?? []).filter((account) => account.assetKind === 'investment')
  const { data: instrumentsResponse, isLoading: isLoadingInstruments } = useAllInvestmentInstruments()
  const instruments = useMemo(() => instrumentsResponse?.items ?? [], [instrumentsResponse])

  const requestedType = searchParams.get('type')
  const [type, setType] = useState<InvestmentTransactionType>(
    isInvestmentTransactionType(requestedType) ? requestedType : 'buy'
  )
  const [description, setDescription] = useState('')
  const [accountId, setAccountId] = useState(() => searchParams.get('accountId') ?? '')
  const [instrumentId, setInstrumentId] = useState('')
  const [occurredAt, setOccurredAt] = useState(nowAsDatetimeLocal)
  const [quantity, setQuantity] = useState('')
  const [unitPrice, setUnitPrice] = useState('')
  // The amount follows quantity × price until the user types their own (what the broker actually charged).
  const [amount, setAmount] = useState('')
  const [isAmountEdited, setIsAmountEdited] = useState(false)
  const [fees, setFees] = useState('')
  const [taxes, setTaxes] = useState('')
  const [notes, setNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isFormPopulated, setIsFormPopulated] = useState(false)
  /** Set by "Save and new": after saving, the form starts again instead of leaving. */
  const addAnotherRef = useRef(false)
  const quantityRef = useRef<HTMLInputElement>(null)

  // Once per transaction, not on every refetch: see useFormFill.
  useFormFill(existingTransaction ? `${existingTransaction.id}:${isCloning}` : null, () => {
    if (!existingTransaction) return

    setType(existingTransaction.type)
    setDescription(existingTransaction.description ?? '')
    setAccountId(existingTransaction.account.id)
    setInstrumentId(existingTransaction.instrumentId)
    // A clone (e.g. the next installment of a recurring buy) happens now, not on the original's date.
    setOccurredAt(isCloning ? nowAsDatetimeLocal() : toDatetimeLocal(existingTransaction.occurredAt))
    setQuantity(String(Number(existingTransaction.quantity)))
    setUnitPrice(String(Number(existingTransaction.unitPrice)))
    const storedAmount = String(Number(existingTransaction.amount))
    setAmount(storedAmount)
    setIsAmountEdited(
      Number(storedAmount) !== Number(suggestAmount(existingTransaction.quantity, existingTransaction.unitPrice))
    )
    setFees(Number(existingTransaction.fees) ? String(Number(existingTransaction.fees)) : '')
    setTaxes(Number(existingTransaction.taxes) ? String(Number(existingTransaction.taxes)) : '')
    setNotes(existingTransaction.notes ?? '')
    setIsFormPopulated(true)
  })

  // A plan's purchase: its account, instrument and fee, on its day, with what the latest price says it buys.
  useFormFill(plan ? `plan:${plan.id}` : null, () => {
    if (!plan) return
    setType('buy')
    setDescription(plan.description)
    setAccountId(plan.sourceAccount?.id ?? '')
    setInstrumentId(plan.instrument?.id ?? '')
    setOccurredAt(`${searchParams.get('day') ?? plan.nextOccurrence ?? nowAsDatetimeLocal().slice(0, 10)}T${plan.time}`)
    setQuantity(plan.estimate?.quantity ? String(Number(plan.estimate.quantity)) : '')
    setUnitPrice(plan.estimate?.unitPrice ? String(Number(plan.estimate.unitPrice)) : '')
    // A fixed amount in fractional units is charged as it is; otherwise it follows units × price.
    if (plan.planMode === 'amount') {
      setAmount(String(Number(plan.nextAmount)))
      setIsAmountEdited(true)
    }
    setFees(plan.fees && Number(plan.fees) ? String(Number(plan.fees)) : '')
  })

  const isSaving = createTransaction.isPending || updateTransaction.isPending || isSubmitting

  const accountOptions = useMemo(
    () => investmentAccounts.map((account) => ({ value: account.id, label: formatAccountBalance(account) })),
    [investmentAccounts]
  )

  const instrumentOptions = useMemo(
    () =>
      instruments.map((instrument) => ({
        value: instrument.id,
        label: instrument.ticker ? `${instrument.name} (${instrument.ticker})` : instrument.name,
      })),
    [instruments]
  )

  // Quoted in the instrument's currency, charged in the account's: with two currencies the amount isn't
  // quantity × price, so it isn't suggested: it is what the broker charged, which the rate follows from.
  const accountCurrency = investmentAccounts.find((account) => account.id === accountId)?.currencyCode ?? null
  const quoteCurrency = instruments.find((instrument) => instrument.id === instrumentId)?.currencyCode ?? null
  const isOtherCurrency = accountCurrency !== null && quoteCurrency !== null && accountCurrency !== quoteCurrency
  const suggestedAmount = isOtherCurrency ? null : suggestAmount(quantity, unitPrice)
  const effectiveAmount = isAmountEdited ? amount : (suggestedAmount ?? '')
  const amountDiffers =
    isAmountEdited && suggestedAmount !== null && effectiveAmount !== '' && Number(effectiveAmount) !== Number(suggestedAmount)
  const grossInQuote = Number(quantity) * Number(unitPrice)
  const appliedRate =
    isOtherCurrency && grossInQuote > 0 && Number(effectiveAmount) > 0 ? Number(effectiveAmount) / grossInQuote : null
  const total = computeTotal(type, effectiveAmount, fees, taxes)

  // Selling more than is held is allowed (the position just goes negative,
  // and shows it), but most likely a typo: say how many are held today.
  const { data: positions } = useAccountOpenPositions(type === 'sell' ? accountId : '')
  const held = (() => {
    if (type !== 'sell' || !accountId || !instrumentId || positions === undefined) return null
    let units = Number(positions.find((p) => p.instrumentId === instrumentId)?.quantity ?? 0)
    // The trade being edited is already in that figure: take it back out.
    if (isEditing && existingTransaction && existingTransaction.account.id === accountId && existingTransaction.instrumentId === instrumentId) {
      units += (existingTransaction.type === 'sell' ? 1 : -1) * Number(existingTransaction.quantity)
    }
    return units
  })()
  const sellsMoreThanHeld = held !== null && quantity !== '' && Number(quantity) > held + 1e-9

  const handleCancel = () => {
    if (isEditing) {
      navigate(-1)
    } else {
      navigate('/transactions/investments')
    }
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setIsSubmitting(true)

    try {
      const payload = {
        description: description || null,
        accountId,
        instrumentId,
        type,
        quantity,
        unitPrice,
        amount: effectiveAmount || undefined,
        fees: fees || '0',
        taxes: taxes || '0',
        occurredAt: fromDatetimeLocal(occurredAt),
        // An edit keeps where it happened; a new one happens where this device is.
        timezone: isEditing ? undefined : deviceTimezone(),
        notes: notes || null,
        recurringId,
      }

      let saved
      if (isEditing && id) {
        saved = await updateTransaction.mutateAsync({ id, data: payload })
        navigate(-1)
      } else {
        saved = await createTransaction.mutateAsync(payload)
        if (recurringId) {
          navigate(`/transactions/recurring/${recurringId}`, { replace: true })
        } else if (addAnotherRef.current) {
          startAnother()
        } else {
          navigate('/transactions/investments')
        }
      }

      if (saved.pricesIncomplete) {
        toast.warning(t('investmentTransactionForm.pricesIncompleteWarning', { instrument: saved.instrumentName }))
      }
    } catch (error) {
      toast.error(handleApiError(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  /**
   * A past trade picked under the description (the monthly buy of a plan):
   * its kind, account, instrument and fees; units, price and day are this one's.
   */
  const copyFrom = (past: InvestmentTransaction) => {
    setType(past.type)
    setAccountId(past.account.id)
    setInstrumentId(past.instrumentId)
    setFees(Number(past.fees) ? String(Number(past.fees)) : '')
    quantityRef.current?.focus()
  }

  /**
   * After "Save and new": the next trade of a run (several buys on the same
   * day, a plan's installments) keeps the kind, account and day, the cursor
   * on the units.
   */
  const startAnother = () => {
    toast.success(t('investmentTransactionForm.savedAddAnother'))
    setDescription('')
    setInstrumentId('')
    setQuantity('')
    setUnitPrice('')
    setAmount('')
    setIsAmountEdited(false)
    setFees('')
    setTaxes('')
    setNotes('')
    quantityRef.current?.focus()
  }

  const isReferenceDataLoading = isLoadingAccounts || isLoadingInstruments
  const isSaveDisabled = isSaving || !accountId || !instrumentId

  if ((isEditing || isCloning) && (!isFormPopulated || isReferenceDataLoading)) {
    return (
      <div className="mx-auto max-w-xl space-y-5">
        <h1 className="page-title">{t(isEditing ? 'investmentTransactionForm.editTitle' : 'investmentTransactionForm.title')}</h1>
        <Skeleton className="h-10 w-full rounded-full" />
        <Skeleton className="mx-auto h-14 w-48" />
        <FormSkeleton fieldCount={6} />
      </div>
    )
  }

  const numberInput = 'tabular-nums'
  const sign = type === 'buy' ? -1 : 1

  // As the transaction form: the kind, then what the account is charged or credited large in the
  // middle with the day under it, then the rest as rows. Phones and desktop alike.
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <h1 className="page-title">{t(isEditing ? 'investmentTransactionForm.editTitle' : 'investmentTransactionForm.title')}</h1>

      {plan && <p className="list-group px-4 py-3 text-[0.9375rem]">{t('investmentTransactionForm.planPurchase', { name: plan.description })}</p>}

      <form onSubmit={handleSubmit} className="space-y-5">
        <FormShortcuts onCancel={handleCancel} focusId="description" />
        <SegmentedControl
          label={t('investmentTransactionForm.type')}
          value={type}
          onChange={setType}
          options={[
            { value: 'buy', label: t('investmentTransactions.type_buy') },
            { value: 'sell', label: t('investmentTransactions.type_sell') },
          ]}
          fill
        />

        <div className="flex flex-col items-center gap-2 py-2">
          <p className="stat-label">{t(type === 'buy' ? 'investmentTransactionForm.totalDebited' : 'investmentTransactionForm.totalCredited')}</p>
          <p className={cn('figure-xl text-[3rem]', total === null ? 'text-muted-foreground/40' : type === 'sell' && 'text-positive')}>
            {total !== null ? formatMoney(sign * total, accountCurrency ? currencySymbolFor(accountCurrency) : undefined) : formatMoney(0, accountCurrency ? currencySymbolFor(accountCurrency) : undefined)}
          </p>
          <div className="flex items-center gap-2">
            <QuickDates value={occurredAt} onChange={setOccurredAt} />
            <Input
              id="occurredAt"
              type="datetime-local"
              aria-label={t('investmentTransactionForm.occurredAt')}
              required
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
              className="h-9 w-auto rounded-full border-0 bg-muted px-3 text-sm"
            />
          </div>
        </div>

        <FormRowGroup>
          <FormRow wide>
            <TradeDescriptionField
              id="description"
              placeholder={t('investmentTransactionForm.descriptionField')}
              value={description}
              onChange={setDescription}
              onPick={isEditing ? undefined : copyFrom}
            />
          </FormRow>
          <FormRow label={t('investmentTransactionForm.account')}>
            <Combobox options={accountOptions} value={accountId} onChange={setAccountId} placeholder={t('transactionForm.choose')} />
          </FormRow>
          <FormRow label={t('investmentTransactionForm.instrument')}>
            <Combobox options={instrumentOptions} value={instrumentId} onChange={setInstrumentId} placeholder={t('transactionForm.choose')} />
          </FormRow>
        </FormRowGroup>

        <div className="space-y-2">
          <FormRowGroup>
            <FormRow label={t('investmentTransactionForm.quantity')} htmlFor="quantity">
              <NumberInput
                ref={quantityRef}
                id="quantity"
                className={numberInput}
                required
                placeholder="0"
                value={quantity}
                onValueChange={(value) => setQuantity(value)}
              />
            </FormRow>
            <FormRow
              label={
                <>
                  {t('investmentTransactionForm.unitPrice')}
                  {quoteCurrency && <span className="ml-1">({currencySymbolFor(quoteCurrency)})</span>}
                </>
              }
              htmlFor="unitPrice"
            >
              <NumberInput
                id="unitPrice"
                className={numberInput}
                required
                placeholder="0"
                value={unitPrice}
                onValueChange={(value) => setUnitPrice(value)}
              />
            </FormRow>
          </FormRowGroup>
          {held !== null && (
            <p className={cn('px-4 text-xs', sellsMoreThanHeld ? 'text-warning' : 'text-muted-foreground')}>
              {t(sellsMoreThanHeld ? 'investmentTransactionForm.sellExceedsHolding' : 'investmentTransactionForm.heldToday', {
                quantity: formatQuantity(Math.max(held, 0)),
              })}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <FormRowGroup>
            <FormRow
              label={
                <>
                  {t('investmentTransactionForm.amount')}
                  {accountCurrency && <span className="ml-1">({currencySymbolFor(accountCurrency)})</span>}
                </>
              }
              htmlFor="amount"
            >
              <NumberInput
                id="amount"
                required
                value={effectiveAmount}
                className={numberInput}
                onValueChange={(value) => {
                  setAmount(value)
                  setIsAmountEdited(true)
                }}
                onBlur={() => {
                  if (amount === '') setIsAmountEdited(false)
                }}
              />
            </FormRow>
            <FormRow label={t('investmentTransactionForm.fees')} htmlFor="fees">
              <NumberInput id="fees" className={numberInput} placeholder="0" value={fees} onValueChange={(value) => setFees(value)} />
            </FormRow>
            <FormRow label={t('investmentTransactionForm.taxes')} htmlFor="taxes">
              <NumberInput id="taxes" className={numberInput} placeholder="0" value={taxes} onValueChange={(value) => setTaxes(value)} />
            </FormRow>
          </FormRowGroup>
          <p className="px-4 text-xs text-muted-foreground">
            {isOtherCurrency
              ? appliedRate !== null
                ? t('investmentTransactionForm.appliedRate', {
                    quote: quoteCurrency,
                    rate: numberFormatter({ maximumFractionDigits: 4 }).format(appliedRate),
                    account: accountCurrency,
                  })
                : t('investmentTransactionForm.amountOtherCurrency', { account: accountCurrency, quote: quoteCurrency })
              : amountDiffers && suggestedAmount !== null
                ? t('investmentTransactionForm.amountHint', { value: formatMoney(suggestedAmount) })
                : t('investmentTransactionForm.amountFollows')}
          </p>
        </div>

        <FormRowGroup>
          <FormRow wide>
            <Textarea id="notes" aria-label={t('classificationCommon.notes')} placeholder={t('classificationCommon.notes')} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </FormRow>
        </FormRowGroup>

        <FormActions keys>
          {/* Phones: three buttons don't fit; the back arrow at the top cancels anyway. */}
          <Button type="button" variant="outline" onClick={handleCancel} className={!isEditing && !recurringId ? 'max-md:hidden' : undefined}>
            {t('common.cancel')}
          </Button>
          {!isEditing && !recurringId && (
            <Button type="submit" variant="outline" disabled={isSaveDisabled} onClick={() => (addAnotherRef.current = true)} data-form-key="save-new" title={t('formShortcuts.saveNewKeys', { mod: MOD_KEY })}>
              {t('transactionForm.saveAndAddAnother')}
            </Button>
          )}
          <Button type="submit" disabled={isSaveDisabled} onClick={() => (addAnotherRef.current = false)} data-form-key="save">
            {t('common.save')}
          </Button>
        </FormActions>
      </form>
    </div>
  )
}

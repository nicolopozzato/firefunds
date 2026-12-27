import NumberInput from '@/components/NumberInput'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { ArrowUpCircle, ArrowDownCircle, ChevronDown, Repeat } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import Field from '@/components/Field'
import { type ChoiceCardOption } from '@/components/ChoiceCards'
import FormSkeleton from '@/components/FormSkeleton'
import Combobox from '@/components/Combobox'
import DescriptionField from '@/components/DescriptionField'
import QuickDates from '@/components/QuickDates'
import TagsInput from '@/components/TagsInput'
import { useAllAccounts } from '@/hooks/use-accounts'
import { useCreateTransaction, useTransaction, useUpdateTransaction } from '@/hooks/use-transactions'
import { useAllClassification } from '@/hooks/use-classification'
import { useCurrencies, useCurrencyOptions } from '@/hooks/use-currencies'
import { useFormFill } from '@/hooks/use-form-fill'
import { useAuth } from '@/contexts/AuthContext'
import { handleApiError } from '@/lib/error-handler'
import { cn, currencySymbolFor, deviceTimezone, formatAccountBalance, fromDatetimeLocal, nowAsDatetimeLocal, numberFormatter, toDatetimeLocal } from '@/lib/utils'
import type { AccountType } from '@/types/account'
import type { Transaction } from '@/types/transaction'
import FormShortcuts from '@/components/FormShortcuts'
import { MOD_KEY } from '@/lib/keyboard'
import FormActions from '@/components/FormActions'
import FormRow, { FormRowGroup } from '@/components/FormRow'
import SegmentedControl from '@/components/ui/segmented-control'

type TransactionType = 'withdrawal' | 'deposit' | 'transfer'

const TYPE_CONFIG: Record<TransactionType, { sourceType: AccountType; destinationType: AccountType }> = {
  withdrawal: { sourceType: 'asset', destinationType: 'expense' },
  deposit: { sourceType: 'revenue', destinationType: 'asset' },
  transfer: { sourceType: 'asset', destinationType: 'asset' },
}

/** Where the default account goes: what pays a withdrawal or a transfer, what receives a deposit. */
function defaultAccountSides(type: TransactionType, accountId: string | null): { source: string; destination: string } {
  if (!accountId) return { source: '', destination: '' }
  return type === 'deposit' ? { source: '', destination: accountId } : { source: accountId, destination: '' }
}

/**
 * The side that may be left empty, saved as no account: a withdrawal's
 * destination (money handed out, e.g. a gift) or a deposit's source.
 */
/** The amount's colour on phones, by kind: as in the lists. */
const KIND_TONE: Record<TransactionType, string> = {
  withdrawal: 'text-foreground',
  deposit: 'text-positive',
  transfer: 'text-info',
}

const OPTIONAL_SIDE: Partial<Record<TransactionType, 'source' | 'destination'>> = {
  withdrawal: 'destination',
  deposit: 'source',
}

const NEW_PREFIX = 'NEW:'
const toPendingId = (name: string) => `${NEW_PREFIX}${name}`
const isPendingId = (id: string) => id.startsWith(NEW_PREFIX)
const pendingName = (id: string) => id.slice(NEW_PREFIX.length)

function isTransactionType(value: string | null): value is TransactionType {
  return value === 'withdrawal' || value === 'deposit' || value === 'transfer'
}



/** Trims a raw decimal(19,4) amount from the backend down to the currency's own decimal places, e.g. "9.0000" -> "9". */
function trimAmountToCurrency(amount: string, decimalPlaces: number | undefined): string {
  if (decimalPlaces === undefined) return amount
  const value = Number(amount)
  if (Number.isNaN(value)) return amount
  return value.toFixed(decimalPlaces)
}

function typeFromAccountTypes(
  sourceType: NonNullable<Transaction['sourceAccount']>['type'] | null,
  destinationType: NonNullable<Transaction['destinationAccount']>['type'] | null
): TransactionType {
  if (sourceType === null) return 'deposit'
  if (destinationType === null) return 'withdrawal'
  const match = (Object.entries(TYPE_CONFIG) as [TransactionType, typeof TYPE_CONFIG[TransactionType]][]).find(
    ([, config]) => config.sourceType === sourceType && config.destinationType === destinationType
  )
  return match?.[0] ?? 'withdrawal'
}

export default function TransactionFormPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id } = useParams<{ id?: string }>()
  const isEditing = !!id
  const [searchParams] = useSearchParams()
  const cloneFromId = searchParams.get('cloneFrom')
  const isCloning = !!cloneFromId
  const createTransaction = useCreateTransaction()
  const updateTransaction = useUpdateTransaction()
  const { data: existingTransaction } = useTransaction(id ?? cloneFromId ?? '')
  const { data: currencies } = useCurrencies()
  const currencyOptions = useCurrencyOptions()
  const { data: categoriesResponse, isLoading: isLoadingCategories } = useAllClassification('categories')
  const { data: tagsResponse, isLoading: isLoadingTags } = useAllClassification('tags')
  const categories = categoriesResponse?.items
  const tags = tagsResponse?.items

  const requestedType = searchParams.get('type')
  const [transactionType, setTransactionType] = useState<TransactionType>(
    isTransactionType(requestedType) ? requestedType : 'withdrawal'
  )
  const config = TYPE_CONFIG[transactionType]

  const { data: sourceAccountsResponse, isLoading: isLoadingSourceAccounts } = useAllAccounts(config.sourceType)
  const { data: destinationAccountsResponse, isLoading: isLoadingDestinationAccounts } = useAllAccounts(config.destinationType)
  const sourceAccounts = sourceAccountsResponse?.items
  const destinationAccounts = destinationAccountsResponse?.items

  const [description, setDescription] = useState('')
  // A new transaction can start from an account, e.g. the dashboard's "New" on an account's box;
  // else from the user's default account (Preferences), on the asset side.
  const { user } = useAuth()
  const defaultSides = (type: TransactionType) =>
    isEditing || isCloning ? { source: '', destination: '' } : defaultAccountSides(type, user?.defaultAccountId ?? null)
  const fromLink = searchParams.has('sourceAccountId') || searchParams.has('destinationAccountId')
  const [sourceAccountId, setSourceAccountId] = useState(() =>
    fromLink ? searchParams.get('sourceAccountId') ?? '' : defaultSides(transactionType).source
  )
  const [destinationAccountId, setDestinationAccountId] = useState(() =>
    fromLink ? searchParams.get('destinationAccountId') ?? '' : defaultSides(transactionType).destination
  )
  const [occurredAt, setOccurredAt] = useState(nowAsDatetimeLocal)
  const [amount, setAmount] = useState('')
  // A transfer between two currencies also says what arrived.
  const [destinationAmount, setDestinationAmount] = useState('')
  const [hasForeignAmount, setHasForeignAmount] = useState(false)
  const [foreignAmount, setForeignAmount] = useState('')
  const [foreignCurrency, setForeignCurrency] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([])
  const [notes, setNotes] = useState('')
  // Phones: tags, notes and another currency wait behind one row, open when any is set.
  const [extrasOpened, setShowExtras] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isFormPopulated, setIsFormPopulated] = useState(false)
  /** Set by "Save and add another": after saving, the form starts again instead of leaving. */
  const addAnotherRef = useRef(false)
  const amountRef = useRef<HTMLInputElement>(null)

  // Once per transaction (and once more when the currencies arrive, to trim the
  // amounts to their decimals), not on every refetch: see useFormFill.
  const fillKey = existingTransaction ? `${existingTransaction.id}:${isCloning}:${currencies ? 'currencies' : ''}` : null
  useFormFill(fillKey, () => {
    if (!existingTransaction) return

    setTransactionType(
      typeFromAccountTypes(existingTransaction.sourceAccount?.type ?? null, existingTransaction.destinationAccount?.type ?? null)
    )
    setDescription(existingTransaction.description ?? '')
    setSourceAccountId(existingTransaction.sourceAccount?.id ?? '')
    setDestinationAccountId(existingTransaction.destinationAccount?.id ?? '')
    setOccurredAt(isCloning ? nowAsDatetimeLocal() : toDatetimeLocal(existingTransaction.occurredAt))
    const amountDecimals = currencies?.find((c) => c.code === existingTransaction.currency)?.decimalPlaces
    setAmount(trimAmountToCurrency(existingTransaction.amount, amountDecimals))
    setDestinationAmount(existingTransaction.destinationAmount ? trimAmountToCurrency(existingTransaction.destinationAmount, currencies?.find((c) => c.code === existingTransaction.destinationCurrency)?.decimalPlaces) : '')
    setHasForeignAmount(existingTransaction.foreignAmount !== null)
    const foreignDecimals = currencies?.find((c) => c.code === existingTransaction.foreignCurrency)?.decimalPlaces
    setForeignAmount(
      existingTransaction.foreignAmount ? trimAmountToCurrency(existingTransaction.foreignAmount, foreignDecimals) : ''
    )
    setForeignCurrency(existingTransaction.foreignCurrency ?? '')
    setCategoryId(existingTransaction.categoryId ?? '')
    setSelectedTagIds(existingTransaction.tags.map((tag) => tag.id))
    setNotes(existingTransaction.notes ?? '')
    setIsFormPopulated(true)
  })

  const isSaving = createTransaction.isPending || updateTransaction.isPending || isSubmitting

  const typeOptions: ChoiceCardOption<TransactionType>[] = [
    { value: 'withdrawal', label: t('quickAdd.withdrawal'), icon: ArrowUpCircle, tone: 'negative' },
    { value: 'deposit', label: t('quickAdd.deposit'), icon: ArrowDownCircle, tone: 'positive' },
    { value: 'transfer', label: t('quickAdd.transfer'), icon: Repeat, tone: 'info' },
  ]

  const handleCancel = () => {
    if (isEditing) {
      navigate(-1)
    } else {
      navigate('/transactions')
    }
  }

  const handleTypeChange = (value: TransactionType) => {
    setTransactionType(value)
    const sides = defaultSides(value)
    setSourceAccountId(sides.source)
    setDestinationAccountId(sides.destination)
  }

  const resetForeignAmount = (checked: boolean) => {
    setHasForeignAmount(checked)
    if (!checked) {
      setForeignAmount('')
      setForeignCurrency('')
    }
  }

  // A transfer between two asset accounts in different currencies: the amount that arrived is asked for,
  // and the rate between them follows from the two.
  const sourceCurrency = sourceAccounts?.find((account) => account.id === sourceAccountId)?.currencyCode ?? null
  const destinationCurrency = destinationAccounts?.find((account) => account.id === destinationAccountId)?.currencyCode ?? null
  const isCurrencyTransfer =
    transactionType === 'transfer' && sourceCurrency !== null && destinationCurrency !== null && sourceCurrency !== destinationCurrency
  const transferRate = isCurrencyTransfer && Number(amount) > 0 && Number(destinationAmount) > 0 ? Number(destinationAmount) / Number(amount) : null

  // What the bank charged per unit of the original currency, when both amounts are there.
  const accountCurrency = (config.sourceType === 'asset'
    ? sourceAccounts?.find((account) => account.id === sourceAccountId)
    : destinationAccounts?.find((account) => account.id === destinationAccountId)
  )?.currencyCode
  const appliedRate =
    hasForeignAmount && foreignCurrency && accountCurrency && Number(amount) > 0 && Number(foreignAmount) > 0
      ? Number(amount) / Number(foreignAmount)
      : null

  const sourceLabel = useMemo(() => {
    if (transactionType === 'deposit') return t('transactionForm.sourceRevenue')
    return t('transactionForm.sourceAsset')
  }, [transactionType, t])

  const destinationLabel = useMemo(() => {
    if (transactionType === 'withdrawal') return t('transactionForm.destinationExpense')
    return t('transactionForm.destinationAsset')
  }, [transactionType, t])

  const sourceOptions = useMemo(() => {
    const existing = (sourceAccounts ?? []).map((account) => ({
      value: account.id,
      label: config.sourceType === 'asset' ? formatAccountBalance(account) : account.name,
    }))
    if (isPendingId(sourceAccountId)) {
      existing.push({ value: sourceAccountId, label: t('transactionForm.pendingNew', { name: pendingName(sourceAccountId) }) })
    }
    return existing
  }, [sourceAccounts, config.sourceType, sourceAccountId, t])

  const destinationOptions = useMemo(() => {
    const existing = (destinationAccounts ?? []).map((account) => ({
      value: account.id,
      label: config.destinationType === 'asset' ? formatAccountBalance(account) : account.name,
    }))
    if (isPendingId(destinationAccountId)) {
      existing.push({ value: destinationAccountId, label: t('transactionForm.pendingNew', { name: pendingName(destinationAccountId) }) })
    }
    return existing
  }, [destinationAccounts, config.destinationType, destinationAccountId, t])

  const categoryOptions = useMemo(() => {
    const existing = (categories ?? []).map((category) => ({ value: category.id, label: category.name }))
    if (isPendingId(categoryId)) {
      existing.push({ value: categoryId, label: t('transactionForm.pendingNew', { name: pendingName(categoryId) }) })
    }
    return existing
  }, [categories, categoryId, t])

  const tagOptions = useMemo(() => {
    const existing = tags ?? []
    const pendingSelected = selectedTagIds
      .filter(isPendingId)
      .map((id) => ({ id, name: t('transactionForm.pendingNew', { name: pendingName(id) }) }))
    return [...existing, ...pendingSelected]
  }, [tags, selectedTagIds, t])

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setIsSubmitting(true)

    try {
      // What was written instead of picked goes by name: the server finds it
      // (same name, any case) or creates it, in the same save as the
      // transaction, so a refused save creates nothing and a retry no duplicate.
      const byIdOrName = (value: string) =>
        isPendingId(value) ? { id: null, name: pendingName(value) } : { id: value || null, name: null }
      const source = byIdOrName(sourceAccountId)
      const destination = byIdOrName(destinationAccountId)
      const category = byIdOrName(categoryId)

      const payload = {
        description: description || null,
        sourceAccountId: source.id,
        newSourceAccountName: source.name,
        destinationAccountId: destination.id,
        newDestinationAccountName: destination.name,
        occurredAt: fromDatetimeLocal(occurredAt),
        // An edit keeps where it happened; a new one happens where this device is.
        timezone: isEditing ? undefined : deviceTimezone(),
        amount,
        destinationAmount: isCurrencyTransfer ? destinationAmount || null : null,
        foreignAmount: hasForeignAmount && transactionType !== 'transfer' ? foreignAmount || null : null,
        foreignCurrency: hasForeignAmount && transactionType !== 'transfer' ? foreignCurrency || null : null,
        categoryId: category.id,
        newCategoryName: category.name,
        tagIds: selectedTagIds.filter((tagId) => !isPendingId(tagId)),
        newTagNames: selectedTagIds.filter(isPendingId).map(pendingName),
        notes: notes || null,
      }

      if (isEditing && id) {
        await updateTransaction.mutateAsync({ id, data: payload })
        navigate(-1)
      } else {
        await createTransaction.mutateAsync(payload)
        if (addAnotherRef.current) {
          startAnother()
        } else {
          navigate('/transactions')
        }
      }
    } catch (error) {
      toast.error(handleApiError(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  /**
   * A past transaction picked under the description: its kind, accounts,
   * category and tags; the amount and the day stay the ones being entered.
   */
  const copyFrom = (past: Transaction) => {
    const source = past.sourceAccount
    const destination = past.destinationAccount
    const kind: TransactionType =
      source?.type === 'asset' && destination?.type === 'asset' ? 'transfer' : source?.type === 'asset' ? 'withdrawal' : 'deposit'
    setTransactionType(kind)
    setSourceAccountId(source?.id ?? '')
    setDestinationAccountId(destination?.id ?? '')
    setCategoryId(past.categoryId ?? '')
    setSelectedTagIds(past.tags.map((tag) => tag.id))
    amountRef.current?.focus()
  }

  /**
   * After "Save and add another": an empty form for the next one, keeping
   * what a run of entries shares (the kind, the day, the user's own account),
   * the cursor back on the amount.
   */
  const startAnother = () => {
    toast.success(t('transactionForm.savedAddAnother'))
    setAmount('')
    setDestinationAmount('')
    setDescription('')
    setNotes('')
    setCategoryId('')
    setSelectedTagIds([])
    resetForeignAmount(false)
    if (config.sourceType !== 'asset') setSourceAccountId('')
    if (config.destinationType !== 'asset' || transactionType === 'transfer') setDestinationAccountId('')
    amountRef.current?.focus()
  }

  const isReferenceDataLoading =
    isLoadingSourceAccounts || isLoadingDestinationAccounts || isLoadingCategories || isLoadingTags

  const isSaveDisabled =
    isSaving ||
    !description.trim() ||
    (!sourceAccountId && OPTIONAL_SIDE[transactionType] !== 'source') ||
    (!destinationAccountId && OPTIONAL_SIDE[transactionType] !== 'destination')

  const amountSymbol = currencySymbolFor(accountCurrency ?? user?.currency ?? '')

  if ((isEditing || isCloning) && (!isFormPopulated || isReferenceDataLoading)) {
    return (
      <div className="mx-auto max-w-xl space-y-5">
        <h1 className="page-title">{t(isEditing ? 'transactionForm.editTitle' : 'transactionForm.title')}</h1>
        <Skeleton className="h-10 w-full rounded-full" />
        <Skeleton className="mx-auto h-14 w-48" />
        <FormSkeleton fieldCount={4} />
      </div>
    )
  }

  const destinationAmountLabel = (
    <>
      {t('transactionForm.destinationAmount')}
      <span className="ml-1 font-normal text-muted-foreground">({currencySymbolFor(destinationCurrency ?? '')})</span>
    </>
  )
  const destinationAmountHint =
    transferRate !== null
      ? t('transactionForm.transferRate', {
          from: sourceCurrency,
          rate: numberFormatter({ maximumFractionDigits: 6 }).format(transferRate),
          to: destinationCurrency,
        })
      : t('transactionForm.destinationAmountHint', { from: sourceCurrency, to: destinationCurrency })
  const destinationAmountField = (
    <NumberInput
      id="destinationAmount"
      required
      className="tabular-nums"
      value={destinationAmount}
      onValueChange={(value) => setDestinationAmount(value)}
    />
  )

  const sourceField = (
    <Combobox
      options={sourceOptions}
      value={sourceAccountId}
      onChange={setSourceAccountId}
      // An asset account needs a kind, a currency and an opening balance: made on the Accounts page.
      onCreate={config.sourceType === 'asset' ? undefined : (name) => setSourceAccountId(toPendingId(name))}
      // Phones: the row's label says what it is.
      placeholder={t('transactionForm.choose')}
      clearable={OPTIONAL_SIDE[transactionType] === 'source'}
    />
  )

  const destinationField = (
    <Combobox
      options={destinationOptions}
      value={destinationAccountId}
      onChange={setDestinationAccountId}
      onCreate={config.destinationType === 'asset' ? undefined : (name) => setDestinationAccountId(toPendingId(name))}
      placeholder={t('transactionForm.choose')}
      clearable={OPTIONAL_SIDE[transactionType] === 'destination'}
    />
  )

  const categoryField = (
    <Combobox
      options={categoryOptions}
      value={categoryId}
      onChange={setCategoryId}
      onCreate={(name) => setCategoryId(toPendingId(name))}
      placeholder={t('transactionForm.choose')}
      clearable
    />
  )

  const tagsField = (
    <TagsInput
      options={tagOptions}
      value={selectedTagIds}
      onChange={setSelectedTagIds}
      onCreate={(name) => setSelectedTagIds((current) => [...current, toPendingId(name)])}
      placeholder={t('tagsInput.add')}
    />
  )

  const foreignAmountFields = (
    <>
      <div className="flex items-start gap-2.5">
        <Checkbox
          id="hasForeignAmount"
          className="mt-0.5"
          checked={hasForeignAmount}
          onChange={(e) => resetForeignAmount(e.target.checked)}
        />
        <Label htmlFor="hasForeignAmount" className="font-normal leading-snug">
          {t(transactionType === 'deposit' ? 'transactionForm.hasForeignAmountDeposit' : 'transactionForm.hasForeignAmount')}
        </Label>
      </div>

      {hasForeignAmount && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
          <Field label={t('transactionForm.foreignCurrency')} htmlFor="foreignCurrency">
            <Combobox
              options={currencyOptions}
              value={foreignCurrency}
              onChange={setForeignCurrency}
              placeholder={t('accountsCommon.selectCurrency')}
            />
          </Field>

          <Field label={t('transactionForm.foreignAmount')} htmlFor="foreignAmount">
            <NumberInput
              id="foreignAmount"
              className="tabular-nums"
              value={foreignAmount}
              onValueChange={(value) => setForeignAmount(value)}
            />
          </Field>
        </div>
      )}

      {hasForeignAmount && (
        <p className="text-xs text-muted-foreground">
          {appliedRate !== null
            ? t('transactionForm.appliedRate', {
                foreign: foreignCurrency,
                rate: numberFormatter({ maximumFractionDigits: 4 }).format(appliedRate),
                currency: accountCurrency,
              })
            : t('transactionForm.foreignHint')}
        </p>
      )}
    </>
  )

  const notesField = <Textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} />

  const actions = (
    <FormActions keys>
      {/* Phones: three buttons don't fit; the back arrow at the top cancels anyway. */}
      <Button type="button" variant="outline" onClick={handleCancel} className={!isEditing ? 'max-md:hidden' : undefined}>
        {t('common.cancel')}
      </Button>
      {!isEditing && (
        <Button type="submit" variant="outline" disabled={isSaveDisabled} onClick={() => (addAnotherRef.current = true)} data-form-key="save-new" title={t('formShortcuts.saveNewKeys', { mod: MOD_KEY })}>
          {t('transactionForm.saveAndAddAnother')}
        </Button>
      )}
      <Button type="submit" disabled={isSaveDisabled} onClick={() => (addAnotherRef.current = false)} data-form-key="save">
        {t('common.save')}
      </Button>
    </FormActions>
  )

  const title = t(isEditing ? 'transactionForm.editTitle' : 'transactionForm.title')

  // The kind, then the amount large in the middle with the day under it, then the rest as the rows
  // of a list; tags, notes and another currency wait behind one row. Phones and desktop alike, the
  // latter in a column of a phone's width.
  const showExtras = extrasOpened || selectedTagIds.length > 0 || notes.trim() !== '' || hasForeignAmount
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <h1 className="page-title">{title}</h1>
      <form onSubmit={handleSubmit} className="space-y-5">
        <FormShortcuts onCancel={handleCancel} focusId="amount" />
        <SegmentedControl label={t('transactionForm.type')} options={typeOptions} value={transactionType} onChange={handleTypeChange} fill />

        <div className="flex flex-col items-center gap-2 py-2">
          <label htmlFor="amount" className="sr-only">
            {t('transactionForm.amount')}
          </label>
          <div className={cn('flex items-baseline justify-center gap-1.5', KIND_TONE[transactionType])}>
            <NumberInput
              ref={amountRef}
              data-large
              id="amount"
              required
              placeholder="0,00"
              value={amount}
              onValueChange={(value) => setAmount(value)}
              // As wide as what is typed, so the symbol stays beside the figure.
              style={{ width: `${Math.max(amount.length + 1, 4)}ch` }}
              className="h-auto rounded-none border-0 focus-visible:ring-0 focus-visible:ring-offset-0 figure-xl min-w-0 max-w-[16rem] bg-transparent p-0 text-center text-[3rem] placeholder:text-muted-foreground/40 focus:outline-none"
            />
            <span className="font-display text-2xl font-semibold text-muted-foreground">{amountSymbol}</span>
          </div>
          <div className="flex items-center gap-2">
            <QuickDates value={occurredAt} onChange={setOccurredAt} />
            <Input
              id="occurredAt"
              type="datetime-local"
              aria-label={t('transactionForm.occurredAt')}
              required
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
              className="h-9 w-auto rounded-full border-0 bg-muted px-3 text-sm"
            />
          </div>
        </div>

        <FormRowGroup>
          <FormRow wide>
            <DescriptionField
              id="description"
              required
              placeholder={t('transactionForm.descriptionField')}
              value={description}
              onChange={setDescription}
              onPick={isEditing ? undefined : copyFrom}
            />
          </FormRow>
          <FormRow label={sourceLabel}>{sourceField}</FormRow>
          <FormRow label={destinationLabel}>{destinationField}</FormRow>
          {isCurrencyTransfer && (
            <FormRow label={destinationAmountLabel} htmlFor="destinationAmount">
              {destinationAmountField}
            </FormRow>
          )}
          <FormRow label={t('transactionForm.category')}>{categoryField}</FormRow>
        </FormRowGroup>
        {isCurrencyTransfer && <p className="-mt-3 px-1 text-xs text-muted-foreground">{destinationAmountHint}</p>}

        {showExtras ? (
          <div className="list-group space-y-5 p-4">
            <Field label={t('transactionForm.tags')}>{tagsField}</Field>
            <Field label={t('classificationCommon.notes')} htmlFor="notes">
              {notesField}
            </Field>
            {transactionType !== 'transfer' && <div className="space-y-4">{foreignAmountFields}</div>}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowExtras(true)}
            className="list-group flex min-h-14 w-full items-center justify-between gap-3 px-4 text-left text-[0.9375rem] text-muted-foreground"
          >
            <span>{t(transactionType === 'transfer' ? 'transactionForm.extrasTransfer' : 'transactionForm.extras')}</span>
            <ChevronDown className="h-4 w-4" />
          </button>
        )}

        {actions}
      </form>
    </div>
  )
}

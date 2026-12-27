import NumberInput from '@/components/NumberInput'
import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { ArrowDownCircle, ArrowUpCircle, Plus, Repeat, TrendingUp, X } from 'lucide-react'
import FormShortcuts from '@/components/FormShortcuts'
import FormActions from '@/components/FormActions'
import FormSkeleton from '@/components/FormSkeleton'
import { type ChoiceCardOption } from '@/components/ChoiceCards'
import FormRow, { FormRowGroup } from '@/components/FormRow'
import Combobox from '@/components/Combobox'
import TagsInput from '@/components/TagsInput'
import SegmentedControl from '@/components/ui/segmented-control'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useAllAccounts } from '@/hooks/use-accounts'
import { useAllInvestmentInstruments } from '@/hooks/use-investments'
import { useAllClassification } from '@/hooks/use-classification'
import { useRecurringTransaction, useSaveRecurring } from '@/hooks/use-recurring'
import { useTransaction } from '@/hooks/use-transactions'
import { useInvestmentTransaction } from '@/hooks/use-investment-transactions'
import { useFormFill } from '@/hooks/use-form-fill'
import { useAuth } from '@/contexts/AuthContext'
import { handleApiError } from '@/lib/error-handler'
import { describeSchedule, monthDayOptions } from '@/lib/recurring'
import { cn, currencySymbolFor, dateLocale, deviceTimezone, formatAccountBalance, nowAsDatetimeLocal } from '@/lib/utils'
import type { AccountType } from '@/types/account'
import type { AmountChange, InvestmentPlanMode, RecurrenceMode, RecurrenceMonthDay, RecurrenceUnit, RecurringKind, WeekendShift } from '@/types/recurring'

const SIDES: Record<RecurringKind, { source: AccountType; destination: AccountType }> = {
  withdrawal: { source: 'asset', destination: 'expense' },
  deposit: { source: 'revenue', destination: 'asset' },
  transfer: { source: 'asset', destination: 'asset' },
  // A purchase (PAC): the investment account only.
  purchase: { source: 'asset', destination: 'asset' },
}

/** The side that may be left empty, as in the transaction form. */
const OPTIONAL_SIDE: Partial<Record<RecurringKind, 'source' | 'destination'>> = { withdrawal: 'destination', deposit: 'source' }

const NEW_PREFIX = 'NEW:'
const isPending = (id: string) => id.startsWith(NEW_PREFIX)
const pendingName = (id: string) => id.slice(NEW_PREFIX.length)

type Ending = 'never' | 'date' | 'count'

/**
 * A recurring transaction: the transaction it creates (as in the transaction
 * form), when it comes back and what happens then. New ones can start from a
 * transaction (`?fromTransaction=`), which then counts as the first.
 *
 * A recurring purchase (PAC, `?kind=purchase`): the investment account, the
 * instrument and how it buys instead; always entered by the user.
 */
export default function RecurringTransactionFormPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id } = useParams<{ id?: string }>()
  const isEditing = !!id
  const [searchParams] = useSearchParams()
  const fromTransactionId = isEditing ? null : searchParams.get('fromTransaction')
  const fromTradeId = isEditing ? null : searchParams.get('fromTrade')
  const { user } = useAuth()
  const save = useSaveRecurring()
  const { data: existing } = useRecurringTransaction(id ?? '')
  const { data: fromTransaction } = useTransaction(fromTransactionId ?? '')
  const { data: fromTrade } = useInvestmentTransaction(fromTradeId ?? '')
  const { data: categoriesResponse } = useAllClassification('categories')
  const { data: tagsResponse } = useAllClassification('tags')

  const [kind, setKind] = useState<RecurringKind>(() => (searchParams.get('kind') === 'purchase' ? 'purchase' : 'withdrawal'))
  const isPurchase = kind === 'purchase'
  const sides = SIDES[kind]
  const { data: sourceAccounts } = useAllAccounts(sides.source)
  const { data: destinationAccounts } = useAllAccounts(sides.destination)
  const { data: instrumentsResponse } = useAllInvestmentInstruments()

  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [amountChanges, setAmountChanges] = useState<AmountChange[]>([])
  const [destinationAmount, setDestinationAmount] = useState('')
  const [sourceId, setSourceId] = useState(() => (isEditing ? '' : user?.defaultAccountId ?? ''))
  const [destinationId, setDestinationId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [tagIds, setTagIds] = useState<string[]>([])
  const [notes, setNotes] = useState('')
  const [startDate, setStartDate] = useState(() => nowAsDatetimeLocal().slice(0, 10))
  const [time, setTime] = useState('12:00')
  const [unit, setUnit] = useState<RecurrenceUnit>('month')
  const [every, setEvery] = useState('1')
  const [monthDay, setMonthDay] = useState<RecurrenceMonthDay>('day')
  const [weekendShift, setWeekendShift] = useState<WeekendShift>('none')
  const [someMonths, setSomeMonths] = useState(false)
  const [months, setMonths] = useState<number[]>([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  const [ending, setEnding] = useState<Ending>('never')
  const [endDate, setEndDate] = useState('')
  const [count, setCount] = useState('')
  const [mode, setMode] = useState<RecurrenceMode>('auto')
  const [reminderDays, setReminderDays] = useState(() => (searchParams.get('kind') === 'purchase' ? '0' : '3'))
  const [estimated, setEstimated] = useState(false)
  const [estimateCount, setEstimateCount] = useState('3')
  const [instrumentId, setInstrumentId] = useState('')
  const [planMode, setPlanMode] = useState<InvestmentPlanMode>('amount')
  const [quantity, setQuantity] = useState('')
  const [fees, setFees] = useState('')
  const [filled, setFilled] = useState(false)

  useFormFill(existing ? existing.id : null, () => {
    if (!existing) return
    setKind(existing.kind)
    setDescription(existing.description)
    setAmount(String(Number(existing.amount)))
    setAmountChanges(existing.amountChanges.map((change) => ({ from: change.from, amount: String(Number(change.amount)) })))
    setDestinationAmount(existing.destinationAmount ? String(Number(existing.destinationAmount)) : '')
    setSourceId(existing.sourceAccount?.id ?? '')
    setDestinationId(existing.destinationAccount?.id ?? '')
    setCategoryId(existing.categoryId ?? '')
    setTagIds(existing.tags.map((tag) => tag.id))
    setNotes(existing.notes ?? '')
    setStartDate(existing.startDate)
    setTime(existing.time)
    setUnit(existing.unit)
    setEvery(String(existing.interval))
    setMonthDay(existing.monthDay)
    setWeekendShift(existing.weekendShift)
    setSomeMonths(existing.months !== null)
    if (existing.months) setMonths(existing.months)
    setEnding(existing.endDate ? 'date' : existing.count ? 'count' : 'never')
    setEndDate(existing.endDate ?? '')
    setCount(existing.count ? String(existing.count) : '')
    setMode(existing.mode)
    setReminderDays(String(existing.reminderDays))
    setEstimated(existing.estimateCount !== null)
    if (existing.estimateCount !== null) setEstimateCount(String(existing.estimateCount))
    setInstrumentId(existing.instrument?.id ?? '')
    setPlanMode(existing.planMode ?? 'amount')
    setQuantity(existing.quantity ? String(Number(existing.quantity)) : '')
    setFees(existing.fees && Number(existing.fees) ? String(Number(existing.fees)) : '')
    setFilled(true)
  })

  // Made from a transaction: everything it has, starting on its day at its time.
  useFormFill(fromTransaction ? `from:${fromTransaction.id}` : null, () => {
    if (!fromTransaction) return
    const source = fromTransaction.sourceAccount
    const destination = fromTransaction.destinationAccount
    setKind(source?.type === 'asset' && destination?.type === 'asset' ? 'transfer' : source?.type === 'asset' ? 'withdrawal' : 'deposit')
    setDescription(fromTransaction.description ?? '')
    setAmount(String(Number(fromTransaction.amount)))
    setSourceId(source?.id ?? '')
    setDestinationId(destination?.id ?? '')
    setCategoryId(fromTransaction.categoryId ?? '')
    setTagIds(fromTransaction.tags.map((tag) => tag.id))
    setStartDate(fromTransaction.occurredAt.slice(0, 10))
    setTime(fromTransaction.occurredAt.slice(11, 16))
  })

  // A plan made from a buy: its account, instrument, amount and fee, starting on its day at its time.
  useFormFill(fromTrade ? `trade:${fromTrade.id}` : null, () => {
    if (!fromTrade) return
    setKind('purchase')
    setDescription(fromTrade.description ?? fromTrade.instrumentName)
    setSourceId(fromTrade.account.id)
    setInstrumentId(fromTrade.instrumentId)
    setPlanMode('amount')
    setAmount(String(Number(fromTrade.amount)))
    setFees(Number(fromTrade.fees) ? String(Number(fromTrade.fees)) : '')
    setStartDate(fromTrade.occurredAt.slice(0, 10))
    setTime(fromTrade.occurredAt.slice(11, 16))
    setReminderDays('0')
  })

  const changeKind = (next: RecurringKind) => {
    setKind(next)
    // A purchase is asked for on its day; the others give a few days' grace before the reminder.
    if (!isEditing) setReminderDays(next === 'purchase' ? '0' : '3')
    // The default account is a current account: a purchase picks its investment account.
    const asset = next === 'purchase' ? '' : user?.defaultAccountId ?? ''
    setSourceId(next === 'deposit' ? '' : asset)
    setDestinationId(next === 'deposit' ? asset : '')
  }

  const accountOptions = (accounts: typeof sourceAccounts, type: AccountType, selected: string) => {
    const options = (accounts?.items ?? [])
      .filter((account) => !isPurchase || account.assetKind === 'investment')
      .map((account) => ({ value: account.id, label: type === 'asset' ? formatAccountBalance(account) : account.name }))
    if (isPending(selected)) options.push({ value: selected, label: t('transactionForm.pendingNew', { name: pendingName(selected) }) })
    return options
  }

  const sourceCurrency = sourceAccounts?.items.find((account) => account.id === sourceId)?.currencyCode ?? null
  const destinationCurrency = destinationAccounts?.items.find((account) => account.id === destinationId)?.currencyCode ?? null
  const isCurrencyTransfer = kind === 'transfer' && !!sourceCurrency && !!destinationCurrency && sourceCurrency !== destinationCurrency
  const assetCurrency = sides.source === 'asset' ? sourceCurrency : destinationCurrency
  const dayOptions = useMemo(() => monthDayOptions(startDate || nowAsDatetimeLocal().slice(0, 10), t), [startDate, t])
  // A start date that no longer offers the chosen day (e.g. "last Tuesday" moved to the 3rd): back to its day.
  const effectiveMonthDay = dayOptions.some((option) => option.value === monthDay) ? monthDay : 'day'
  const monthNames = useMemo(
    () => Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(dateLocale(), { month: 'short' }).format(new Date(2026, i, 1))),
    []
  )

  const schedule = {
    startDate,
    unit,
    interval: Math.max(1, Number(every) || 1),
    monthDay: effectiveMonthDay,
    weekendShift: unit === 'day' ? ('none' as const) : weekendShift,
    months: someMonths && months.length < 12 ? [...months].sort((a, b) => a - b) : null,
    endDate: ending === 'date' && endDate ? endDate : null,
    count: ending === 'count' && Number(count) > 0 ? Number(count) : null,
  }

  const KIND_TONE: Record<RecurringKind, string> = { withdrawal: '', deposit: 'text-positive', transfer: 'text-info', purchase: '' }
  const kindOptions: ChoiceCardOption<RecurringKind>[] = [
    { value: 'withdrawal', label: t('quickAdd.withdrawal'), icon: ArrowUpCircle, tone: 'negative' },
    { value: 'deposit', label: t('quickAdd.deposit'), icon: ArrowDownCircle, tone: 'positive' },
    { value: 'transfer', label: t('quickAdd.transfer'), icon: Repeat, tone: 'info' },
    { value: 'purchase', label: t('recurring.kind_purchase'), icon: TrendingUp, tone: 'invest' },
  ]
  const buysUnits = isPurchase && planMode === 'units'

  const canSave =
    !save.isPending &&
    description.trim() !== '' &&
    (buysUnits ? Number(quantity) > 0 : Number(amount) > 0) &&
    !!startDate &&
    (!!sourceId || OPTIONAL_SIDE[kind] === 'source') &&
    (isPurchase ? !!instrumentId : !!destinationId || OPTIONAL_SIDE[kind] === 'destination') &&
    (!someMonths || months.length > 0) &&
    amountChanges.every((change) => !!change.from && Number(change.amount) > 0)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const side = (value: string) => (isPending(value) ? { id: null, name: pendingName(value) } : { id: value || null, name: null })
    const source = side(sourceId)
    const destination = side(destinationId)
    const category = side(categoryId)
    try {
      const saved = await save.mutateAsync({
        id,
        data: {
          description: description.trim(),
          amount: buysUnits ? null : amount,
          amountChanges: buysUnits ? [] : amountChanges,
          destinationAmount: isCurrencyTransfer ? destinationAmount || null : null,
          sourceAccountId: source.id,
          newSourceAccountName: source.name,
          destinationAccountId: isPurchase ? null : destination.id,
          newDestinationAccountName: isPurchase ? null : destination.name,
          categoryId: isPurchase ? null : category.id,
          newCategoryName: isPurchase ? null : category.name,
          tagIds: isPurchase ? [] : tagIds.filter((tagId) => !isPending(tagId)),
          newTagNames: isPurchase ? [] : tagIds.filter(isPending).map(pendingName),
          instrumentId: isPurchase ? instrumentId : null,
          planMode: isPurchase ? planMode : null,
          quantity: buysUnits ? quantity : null,
          fees: isPurchase ? fees || '0' : null,
          notes: notes || null,
          ...schedule,
          time,
          timezone: isEditing ? undefined : deviceTimezone(),
          mode: isPurchase ? 'confirm' : mode,
          reminderDays: Math.min(30, Math.max(0, Number(reminderDays) || 0)),
          estimateCount: !isPurchase && mode === 'confirm' && estimated ? Math.min(24, Math.max(1, Number(estimateCount) || 3)) : null,
          fromTransactionId,
          fromTradeId,
        },
      })
      toast.success(t('recurring.saved'))
      navigate(`/transactions/recurring/${saved.id}`, { replace: true })
    } catch (error) {
      toast.error(handleApiError(error))
    }
  }

  const changeSymbol = currencySymbolFor((isPurchase ? sourceCurrency : assetCurrency) ?? user?.currency ?? '')
  const amountChangesEditor = (
    <div className="list-group divide-y divide-border/70">
      {amountChanges.map((change, index) => {
        const update = (patch: Partial<AmountChange>) =>
          setAmountChanges((current) => current.map((one, i) => (i === index ? { ...one, ...patch } : one)))
        return (
          <div key={index} className="flex min-h-14 items-center gap-2 px-4 py-2">
            <span className="shrink-0 text-[0.9375rem] text-muted-foreground">{t('recurring.changeFrom')}</span>
            <Input
              type="date"
              aria-label={t('recurring.changeDay')}
              className="h-9 w-auto min-w-0 flex-1 border-0 bg-muted px-3"
              min={nowAsDatetimeLocal().slice(0, 10)}
              required
              value={change.from}
              onChange={(e) => update({ from: e.target.value })}
            />
            <div className="relative w-28">
              <NumberInput
                required
                aria-label={t('recurring.changeAmount')}
                className="h-9 border-0 bg-muted pr-7 text-right tabular-nums"
                value={change.amount}
                onValueChange={(value) => update({ amount: value })}
              />
              <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-sm text-muted-foreground">{changeSymbol}</span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t('recurring.removeChange')}
              onClick={() => setAmountChanges((current) => current.filter((_, i) => i !== index))}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        )
      })}
      <button
        type="button"
        onClick={() => setAmountChanges((current) => [...current, { from: '', amount: amount }])}
        className="flex min-h-12 w-full items-center gap-2 px-4 text-left text-[0.9375rem] font-medium"
      >
        <Plus className="h-4 w-4" />
        {t('recurring.addChange')}
      </button>
    </div>
  )

  const title = t(isEditing ? 'recurring.editTitle' : 'recurring.newTitle')

  if (isEditing && !filled) {
    return (
      <div className="mx-auto max-w-xl space-y-5">
        <h1 className="page-title">{title}</h1>
        <FormSkeleton fieldCount={6} />
      </div>
    )
  }

  const amountSymbol = currencySymbolFor((isPurchase ? sourceCurrency : assetCurrency) ?? user?.currency ?? '')

  // As the transaction form: the kind, the amount large, then the rest as groups of rows.
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <h1 className="page-title">{title}</h1>

      <form onSubmit={handleSubmit} className="space-y-5">
        <FormShortcuts onCancel={() => navigate(-1)} focusId="amount" />
        <SegmentedControl label={t('transactionForm.type')} options={kindOptions} value={kind} onChange={changeKind} fill />

        {buysUnits ? null : (
          <div className="flex flex-col items-center gap-1 py-2">
            <label htmlFor="amount" className="stat-label">
              {t(isPurchase ? 'recurring.planAmount' : 'transactionForm.amount')}
            </label>
            <div className={cn('flex items-baseline justify-center gap-1.5', KIND_TONE[kind])}>
              <NumberInput
                id="amount"
                required
                placeholder="0,00"
                value={amount}
                onValueChange={(value) => setAmount(value)}
                style={{ width: `${Math.max(amount.length + 1, 4)}ch` }}
                className="h-auto rounded-none border-0 focus-visible:ring-0 focus-visible:ring-offset-0 figure-xl min-w-0 max-w-[16rem] bg-transparent p-0 text-center text-[3rem] placeholder:text-muted-foreground/40 focus:outline-none"
              />
              <span className="font-display text-2xl font-semibold text-muted-foreground">{amountSymbol}</span>
            </div>
          </div>
        )}

        <FormRowGroup>
          <FormRow wide>
            <Input id="description" aria-label={t('transactionForm.descriptionField')} placeholder={t('transactionForm.descriptionField')} required value={description} onChange={(e) => setDescription(e.target.value)} />
          </FormRow>
          {isPurchase ? (
            <>
              <FormRow label={t('investmentTransactionForm.account')}>
                <Combobox options={accountOptions(sourceAccounts, 'asset', sourceId)} value={sourceId} onChange={setSourceId} placeholder={t('transactionForm.choose')} />
              </FormRow>
              <FormRow label={t('investmentTransactionForm.instrument')}>
                <Combobox
                  options={(instrumentsResponse?.items ?? []).map((instrument) => ({
                    value: instrument.id,
                    label: instrument.ticker ? `${instrument.name} (${instrument.ticker})` : instrument.name,
                  }))}
                  value={instrumentId}
                  onChange={setInstrumentId}
                  placeholder={t('transactionForm.choose')}
                />
              </FormRow>
              <FormRow label={t('recurring.planMode')}>
                <Select value={planMode} onValueChange={(value) => setPlanMode(value as InvestmentPlanMode)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(['amount', 'whole_units', 'units'] as const).map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(`recurring.planMode_${value}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormRow>
              {buysUnits && (
                <FormRow label={t('investmentTransactionForm.quantity')} htmlFor="quantity">
                  <NumberInput id="quantity" required className="tabular-nums" placeholder="0" value={quantity} onValueChange={(value) => setQuantity(value)} />
                </FormRow>
              )}
              <FormRow label={t('investmentTransactionForm.fees')} htmlFor="fees">
                <NumberInput id="fees" className="tabular-nums" placeholder="0" value={fees} onValueChange={(value) => setFees(value)} />
              </FormRow>
            </>
          ) : (
            <>
              <FormRow label={t(kind === 'deposit' ? 'transactionForm.sourceRevenue' : 'transactionForm.sourceAsset')}>
                <Combobox
                  options={accountOptions(sourceAccounts, sides.source, sourceId)}
                  value={sourceId}
                  onChange={setSourceId}
                  onCreate={sides.source === 'asset' ? undefined : (name) => setSourceId(`${NEW_PREFIX}${name}`)}
                  placeholder={t('transactionForm.choose')}
                  clearable={OPTIONAL_SIDE[kind] === 'source'}
                />
              </FormRow>
              <FormRow label={t(kind === 'withdrawal' ? 'transactionForm.destinationExpense' : 'transactionForm.destinationAsset')}>
                <Combobox
                  options={accountOptions(destinationAccounts, sides.destination, destinationId)}
                  value={destinationId}
                  onChange={setDestinationId}
                  onCreate={sides.destination === 'asset' ? undefined : (name) => setDestinationId(`${NEW_PREFIX}${name}`)}
                  placeholder={t('transactionForm.choose')}
                  clearable={OPTIONAL_SIDE[kind] === 'destination'}
                />
              </FormRow>
              {isCurrencyTransfer && (
                <FormRow label={`${t('transactionForm.destinationAmount')} (${currencySymbolFor(destinationCurrency ?? '')})`} htmlFor="destinationAmount">
                  <NumberInput id="destinationAmount" required className="tabular-nums" value={destinationAmount} onValueChange={(value) => setDestinationAmount(value)} />
                </FormRow>
              )}
              <FormRow label={t('transactionForm.category')}>
                <Combobox
                  options={[
                    ...(categoriesResponse?.items ?? []).map((category) => ({ value: category.id, label: category.name })),
                    ...(isPending(categoryId) ? [{ value: categoryId, label: t('transactionForm.pendingNew', { name: pendingName(categoryId) }) }] : []),
                  ]}
                  value={categoryId}
                  onChange={setCategoryId}
                  clearable
                  onCreate={(name) => setCategoryId(`${NEW_PREFIX}${name}`)}
                  placeholder={t('transactionForm.choose')}
                />
              </FormRow>
              <FormRow label={t('transactionForm.tags')} wide>
                <TagsInput
                  options={[
                    ...(tagsResponse?.items ?? []),
                    ...tagIds.filter(isPending).map((tagId) => ({ id: tagId, name: t('transactionForm.pendingNew', { name: pendingName(tagId) }) })),
                  ]}
                  value={tagIds}
                  onChange={setTagIds}
                  onCreate={(name) => setTagIds((current) => [...current, `${NEW_PREFIX}${name}`])}
                  placeholder={t('tagsInput.add')}
                />
              </FormRow>
            </>
          )}
        </FormRowGroup>
        {isPurchase && <p className="-mt-3 px-4 text-xs text-muted-foreground">{t(`recurring.planModeHint_${planMode}`)}</p>}

        <section className="space-y-2">
          <h2 className="group-label px-1">{t('recurring.sectionSchedule')}</h2>
          <FormRowGroup>
            <FormRow label={t('recurring.every')}>
              <div className="flex items-center justify-end gap-1">
                <Input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="366"
                  aria-label={t('recurring.interval')}
                  className="!w-14 tabular-nums"
                  value={every}
                  onChange={(e) => setEvery(e.target.value)}
                />
                <Select value={unit} onValueChange={(value) => setUnit(value as RecurrenceUnit)}>
                  <SelectTrigger className="w-auto">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(['day', 'week', 'month', 'year'] as const).map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(`recurring.unit_${value}`, { count: Math.max(1, Number(every) || 1) })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </FormRow>
            <FormRow label={t('recurring.startDate')} htmlFor="startDate">
              <Input id="startDate" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </FormRow>
            {(unit === 'month' || unit === 'year') && (
              <FormRow label={t('recurring.onWhichDay')}>
                <Select value={effectiveMonthDay} onValueChange={(value) => setMonthDay(value as RecurrenceMonthDay)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {dayOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormRow>
            )}
            <FormRow label={t('recurring.time')} htmlFor="time">
              <Input id="time" type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
            </FormRow>
            {unit !== 'day' && (
              <FormRow label={t('recurring.weekend')}>
                <Select value={weekendShift} onValueChange={(value) => setWeekendShift(value as WeekendShift)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(['none', 'before', 'after'] as const).map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(`recurring.weekendOption_${value}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormRow>
            )}
            <FormRow label={t('recurring.ends')}>
              <Select value={ending} onValueChange={(value) => setEnding(value as typeof ending)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(['never', 'date', 'count'] as const).map((value) => (
                    <SelectItem key={value} value={value}>
                      {t(`recurring.end_${value}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormRow>
            {ending === 'date' && (
              <FormRow label={t('recurring.endDate')}>
                <Input type="date" aria-label={t('recurring.endDate')} min={startDate} required value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </FormRow>
            )}
            {ending === 'count' && (
              <FormRow label={t('recurring.count')}>
                <Input type="number" inputMode="numeric" min="1" aria-label={t('recurring.count')} className="tabular-nums" required value={count} onChange={(e) => setCount(e.target.value)} />
              </FormRow>
            )}
            <label htmlFor="someMonths" className="flex min-h-14 cursor-pointer items-center justify-between gap-3 px-4">
              <span className="text-[0.9375rem] text-muted-foreground">{t('recurring.someMonths')}</span>
              <Switch id="someMonths" checked={someMonths} onCheckedChange={setSomeMonths} />
            </label>
            {someMonths && (
              <div className="grid grid-cols-6 gap-1.5 p-3" role="group" aria-label={t('recurring.someMonths')}>
                {monthNames.map((name, index) => {
                  const month = index + 1
                  const on = months.includes(month)
                  return (
                    <button
                      key={month}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setMonths(on ? months.filter((m) => m !== month) : [...months, month])}
                      className={cn(
                        'h-9 rounded-full text-xs font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        on ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-accent'
                      )}
                    >
                      {name.replace('.', '')}
                    </button>
                  )
                })}
              </div>
            )}
          </FormRowGroup>
          {startDate && <p className="px-4 text-sm font-medium">{describeSchedule(schedule, t)}</p>}
        </section>

        {!buysUnits && (
          <section className="space-y-2">
            <h2 className="group-label px-1">{t('recurring.amountChanges')}</h2>
            {amountChangesEditor}
          </section>
        )}

        <section className="space-y-2">
          <h2 className="group-label px-1">{t('recurring.onTheDay')}</h2>
          {isPurchase ? (
            <p className="list-group px-4 py-3 text-[0.9375rem] text-muted-foreground">{t('recurring.planOnTheDay')}</p>
          ) : (
            <div role="radiogroup" aria-label={t('recurring.onTheDay')} className="list-group divide-y divide-border/70">
              {(['confirm', 'auto'] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={mode === value}
                  onClick={() => setMode(value)}
                  className="flex w-full items-start gap-3 px-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <span className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2', mode === value ? 'border-primary' : 'border-muted-foreground/40')}>
                    {mode === value && <span className="h-2.5 w-2.5 rounded-full bg-primary" />}
                  </span>
                  <span>
                    <span className="block text-[0.9375rem] font-semibold">{t(`recurring.mode_${value}`)}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">{t(`recurring.modeDescription_${value}`)}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
          {(mode === 'confirm' || isPurchase) && (
            <FormRowGroup>
              <FormRow label={t('recurring.reminderDays')} htmlFor="reminderDays">
                <div className="flex items-center justify-end gap-2 text-[0.9375rem] text-muted-foreground">
                  <Input
                    id="reminderDays"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    max="30"
                    className="!w-12 tabular-nums"
                    value={reminderDays}
                    onChange={(e) => setReminderDays(e.target.value)}
                  />
                  {t('recurring.daysAfter')}
                </div>
              </FormRow>
              {mode === 'confirm' && !isPurchase && (
                <>
                  <label htmlFor="estimated" className="flex min-h-14 cursor-pointer items-center justify-between gap-3 px-4">
                    <span className="text-[0.9375rem] text-muted-foreground">{t('recurring.estimated')}</span>
                    <Switch id="estimated" checked={estimated} onCheckedChange={setEstimated} />
                  </label>
                  {estimated && (
                    <FormRow label={t('recurring.estimateLatest')}>
                      <Input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max="24"
                        aria-label={t('recurring.estimateCount')}
                        className="tabular-nums"
                        value={estimateCount}
                        onChange={(e) => setEstimateCount(e.target.value)}
                      />
                    </FormRow>
                  )}
                </>
              )}
            </FormRowGroup>
          )}
        </section>

        <FormRowGroup>
          <FormRow wide>
            <Textarea id="notes" aria-label={t('classificationCommon.notes')} placeholder={t('classificationCommon.notes')} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </FormRow>
        </FormRowGroup>

        <FormActions keys>
          <Button type="button" variant="outline" onClick={() => navigate(-1)}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" disabled={!canSave} data-form-key="save">
            {t('common.save')}
          </Button>
        </FormActions>
      </form>
    </div>
  )
}

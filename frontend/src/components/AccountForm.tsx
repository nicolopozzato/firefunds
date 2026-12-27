import NumberInput from '@/components/NumberInput'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import FormRow, { FormRowGroup } from '@/components/FormRow'
import SegmentedControl from '@/components/ui/segmented-control'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import Combobox from '@/components/Combobox'
import { useCreateAccount, useUpdateAccount } from '@/hooks/use-accounts'
import { useAuth } from '@/contexts/AuthContext'
import { currencyLabel, useCurrencies, useCurrencyOptions } from '@/hooks/use-currencies'
import { useFormFill } from '@/hooks/use-form-fill'
import { handleApiError } from '@/lib/error-handler'
import { cn } from '@/lib/utils'
import type { Account, AccountType, AssetAccountKind } from '@/types/account'
import AccountHistoryCard from '@/components/AccountHistoryCard'
import FormActions from '@/components/FormActions'
import AccountAdjustmentsField from '@/components/AccountAdjustmentsField'
import { adjustmentRows, type AdjustmentRow } from '@/lib/account-adjustments'

interface AccountFormProps {
  type: AccountType
  title: string
  account?: Account
}

interface FormState {
  name: string
  iban: string
  bic: string
  accountNumber: string
  notes: string
  isActive: boolean
  currencyCode: string
  openingBalance: string
  openingBalanceDate: string
  adjustments: AdjustmentRow[]
  assetKind: AssetAccountKind | ''
}

const ASSET_KINDS: AssetAccountKind[] = ['checking', 'deposit', 'investment']
const CASH_KINDS: AssetAccountKind[] = ['checking', 'deposit']

function initialState(account?: Account, defaultCurrency = ''): FormState {
  return {
    name: account?.name ?? '',
    iban: account?.iban ?? '',
    bic: account?.bic ?? '',
    accountNumber: account?.accountNumber ?? '',
    notes: account?.notes ?? '',
    isActive: account?.isActive ?? true,
    currencyCode: account?.currencyCode ?? defaultCurrency,
    // As typed, without the database's trailing zeros (0.0000 → 0).
    openingBalance: account?.openingBalance != null ? String(Number(account.openingBalance)) : '0',
    openingBalanceDate: account?.openingBalanceDate ?? '',
    adjustments: adjustmentRows(account?.adjustments),
    assetKind: account?.assetKind ?? '',
  }
}

/**
 * One form for every account type: name, notes and bank details are shared;
 * an asset account also has a kind (chosen once, at creation), a currency
 * (locked once the account has transactions), an opening balance and its
 * other changes to the balance (AccountAdjustmentsField). Grouped as what
 * the account is and its balance (left on desktop), then its bank details
 * and, when editing, its history (right); one column on tablets and phones.
 */
export default function AccountForm({ type, title, account }: AccountFormProps) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { data: currencies } = useCurrencies()
  const currencyOptions = useCurrencyOptions()
  const createAccount = useCreateAccount(type)
  const updateAccount = useUpdateAccount()

  // A new account of money starts in the user's own currency.
  const { user } = useAuth()
  const defaultCurrency = type === 'asset' ? (user?.currency ?? '') : ''
  const [form, setForm] = useState<FormState>(initialState(account, defaultCurrency))
  const [isSubmitted, setIsSubmitted] = useState(false)

  // Once per account, not on every refetch: see useFormFill.
  useFormFill(account?.id ?? 'new', () => setForm(initialState(account, defaultCurrency)))

  const isEditing = !!account
  const isAsset = type === 'asset'
  const basePath = `/accounts/${type}`
  const isSaving = createAccount.isPending || updateAccount.isPending
  // Every amount on the account is in its currency: switching it later would change their meaning.
  const isCurrencyLocked = isEditing && account.lastActivityAt !== null
  const isAssetKindMissing = isAsset && !isEditing && !form.assetKind
  const isCurrencyMissing = isAsset && !form.currencyCode
  // A row of the other balance changes left open: saving would drop what was typed in it.
  const [isEditingAdjustment, setIsEditingAdjustment] = useState(false)

  const leave = () => (isEditing ? navigate(-1) : navigate(basePath))

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setIsSubmitted(true)

    if (isAssetKindMissing || isCurrencyMissing || isEditingAdjustment) {
      return
    }

    const payload = {
      name: form.name,
      iban: form.iban || null,
      bic: form.bic || null,
      accountNumber: form.accountNumber || null,
      notes: form.notes || null,
      isActive: form.isActive,
      ...(isAsset
        ? {
            currencyCode: form.currencyCode || null,
            openingBalance: form.openingBalance || '0',
            openingBalanceDate: form.openingBalanceDate || null,
            adjustments: form.adjustments.map((row) => ({
              ...(row.id ? { id: row.id } : {}),
              date: row.date,
              amount: row.amount,
              description: row.description.trim() || null,
            })),
          }
        : {}),
    }

    try {
      if (isEditing) {
        await updateAccount.mutateAsync({ id: account.id, data: { ...payload, ...(canSwapKind && (form.assetKind === 'checking' || form.assetKind === 'deposit') ? { assetKind: form.assetKind } : {}) } })
      } else {
        await createAccount.mutateAsync({
          type,
          ...payload,
          ...(isAsset ? { assetKind: form.assetKind || null } : {}),
        })
      }

      leave()
    } catch (error) {
      toast.error(handleApiError(error))
    }
  }

  const selectedCurrency = currencies?.find((currency) => currency.code === form.currencyCode)

  // A current account and a deposit can swap later; an investment account stays one.
  const canSwapKind = isAsset && isEditing && account?.assetKind !== 'investment'
  const kindOptions = canSwapKind ? CASH_KINDS : ASSET_KINDS
  const kindChooser = isAsset && (!isEditing || canSwapKind) && (
    <div className="space-y-2">
      <SegmentedControl
        label={t('accountsCommon.assetKind')}
        options={kindOptions.map((kind) => ({ value: kind, label: t(`accountsCommon.assetKind_${kind}`) }))}
        value={(form.assetKind || '') as AssetAccountKind}
        onChange={(kind) => setForm({ ...form, assetKind: kind })}
        fill
      />
      <p className={cn('px-4 text-xs', isSubmitted && isAssetKindMissing ? 'text-destructive' : 'text-muted-foreground')}>
        {isSubmitted && isAssetKindMissing
          ? t('accountsCommon.assetKindRequired')
          : form.assetKind
            ? t(`accountsCommon.assetKindDescription_${form.assetKind}`)
            : t('accountsCommon.assetKindChoose')}
      </p>
    </div>
  )

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <h1 className="page-title">{title}</h1>

      <form onSubmit={handleSubmit} className="space-y-5">
        {kindChooser}

        <div className="space-y-2">
          <FormRowGroup>
            <FormRow wide>
              <Input id="name" required placeholder={t('accountsCommon.name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </FormRow>
            {isAsset && isEditing && !canSwapKind && form.assetKind && (
              <FormRow label={t('accountsCommon.assetKind')}>
                <span className="block text-right text-[0.9375rem]">{t(`accountsCommon.assetKind_${form.assetKind}`)}</span>
              </FormRow>
            )}
            {isAsset && (
              <FormRow label={t('accountsCommon.currency')}>
                {isCurrencyLocked ? (
                  <span className="block truncate text-right text-[0.9375rem]">
                    {selectedCurrency ? currencyLabel(selectedCurrency, i18n.language) : form.currencyCode}
                  </span>
                ) : (
                  <Combobox
                    options={currencyOptions}
                    value={form.currencyCode}
                    onChange={(value) => setForm({ ...form, currencyCode: value })}
                    placeholder={t('transactionForm.choose')}
                  />
                )}
              </FormRow>
            )}
            {isEditing && (
              <FormRow label={t('accountsCommon.active')} htmlFor="isActive">
                <div className="flex justify-end">
                  <Switch id="isActive" checked={form.isActive} onCheckedChange={(isActive) => setForm({ ...form, isActive })} />
                </div>
              </FormRow>
            )}
          </FormRowGroup>
          {isSubmitted && isCurrencyMissing ? (
            <p className="px-4 text-xs text-destructive">{t('accountsCommon.currencyRequired')}</p>
          ) : isCurrencyLocked ? (
            <p className="px-4 text-xs text-muted-foreground">{t('accountsCommon.currencyLockedHint')}</p>
          ) : isEditing ? (
            <p className="px-4 text-xs text-muted-foreground">{t('accountsCommon.activeHint')}</p>
          ) : null}
        </div>

        {isAsset && (
          <section className="space-y-2">
            <h2 className="group-label px-1">{t('accountsCommon.sectionBalance')}</h2>
            <FormRowGroup>
              <FormRow label={t('accountsCommon.openingBalance')} htmlFor="openingBalance">
                <NumberInput
 allowNegative
                  id="openingBalance"
                  className="tabular-nums"
                  value={form.openingBalance}
                  onValueChange={(value) => setForm({ ...form, openingBalance: value })}
                />
              </FormRow>
              <FormRow label={t('accountsCommon.openingBalanceDateShort')} htmlFor="openingBalanceDate">
                <Input
                  id="openingBalanceDate"
                  type="date"
                  value={form.openingBalanceDate}
                  onChange={(e) => setForm({ ...form, openingBalanceDate: e.target.value })}
                />
              </FormRow>
            </FormRowGroup>
            {form.assetKind === 'investment' && (
              <p className="px-4 text-xs text-muted-foreground">{t('accountsCommon.openingBalanceInvestmentHint')}</p>
            )}
          </section>
        )}

        {isAsset && (
          <AccountAdjustmentsField
            rows={form.adjustments}
            onChange={(adjustments) => setForm({ ...form, adjustments })}
            currencySymbol={selectedCurrency?.symbol ?? null}
            onEditingChange={setIsEditingAdjustment}
            showOpenRowError={isSubmitted}
          />
        )}

        <section className="space-y-2">
          <h2 className="group-label px-1">{t('accountsCommon.sectionBankDetails')}</h2>
          <FormRowGroup>
            <FormRow label={t('accountsCommon.iban')} htmlFor="iban" wide>
              <Input id="iban" className="font-mono text-[0.9375rem]" autoCapitalize="characters" autoCorrect="off" spellCheck={false} value={form.iban} onChange={(e) => setForm({ ...form, iban: e.target.value })} />
            </FormRow>
            <FormRow label={t('accountsCommon.bic')} htmlFor="bic">
              <Input id="bic" autoCapitalize="characters" autoCorrect="off" spellCheck={false} value={form.bic} onChange={(e) => setForm({ ...form, bic: e.target.value })} />
            </FormRow>
            <FormRow label={t('accountsCommon.accountNumber')} htmlFor="accountNumber">
              <Input id="accountNumber" value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value })} />
            </FormRow>
          </FormRowGroup>
        </section>

        <FormRowGroup>
          <FormRow wide>
            <Textarea id="notes" rows={3} placeholder={t('accountsCommon.notes')} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </FormRow>
        </FormRowGroup>

        {isEditing && <AccountHistoryCard accountId={account.id} currencySymbol={account.currencySymbol} />}

        <FormActions>
          <Button type="button" variant="outline" onClick={leave}>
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

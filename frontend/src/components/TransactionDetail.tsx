import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Banknote, ShoppingCart, Wallet } from 'lucide-react'
import AccountName from '@/components/AccountName'
import { cn } from '@/lib/utils'
import type { AccountRef } from '@/types/transaction'

/*
 * The pieces of a transaction's or a trade's detail page, so the two read
 * the same: the headline (icon, amount, what and when), where the money went
 * (from → to) and the other fields.
 */

const TONES = {
  positive: 'bg-positive/10 text-positive',
  negative: 'bg-negative/10 text-negative',
  info: 'bg-info/10 text-info',
  invest: 'bg-invest/10 text-invest',
} as const

/** The icon on its tint (as `KindChip`), the amount large, and under it what it is and when. */
export function DetailHeadline({
  icon,
  tone,
  amount,
  subtitle,
}: {
  icon: ReactNode
  tone: keyof typeof TONES
  amount: ReactNode
  subtitle: ReactNode
}) {
  return (
    <section className="flex flex-col gap-3 px-1">
      <div className={cn('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl [&>svg]:h-6 [&>svg]:w-6', TONES[tone])}>{icon}</div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2">{amount}</div>
        <div className="mt-1 text-[0.9375rem] text-muted-foreground">{subtitle}</div>
      </div>
    </section>
  )
}

/** Where the money went: two rows, "From" and "To". */
export function DetailFlow({ from, to }: { from: ReactNode; to: ReactNode }) {
  const { t } = useTranslation()

  return (
    <dl className="list-group divide-y divide-border/70">
      <DetailRow label={t('transactionsCommon.flowFrom')}>{from}</DetailRow>
      <DetailRow label={t('transactionsCommon.flowTo')}>{to}</DetailRow>
    </dl>
  )
}

/** The other fields, one row each. */
export function DetailFields({ children }: { children: ReactNode }) {
  return <dl className="list-group divide-y divide-border/70 self-start">{children}</dl>
}

/** Wide screens: the amount and where it went on the left, the fields on the right; one under the other below that. */
export function DetailLayout({ summary, fields }: { summary: ReactNode; fields: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
      <div className="min-w-0 space-y-5">{summary}</div>
      {fields}
    </div>
  )
}

function DetailRow({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={cn('flex min-h-12 gap-4 px-4 py-3', wide ? 'flex-col gap-1' : 'items-center justify-between')}>
      <dt className="shrink-0 text-[0.9375rem] text-muted-foreground">{label}</dt>
      <dd className={cn('min-w-0 text-[0.9375rem]', !wide && 'flex justify-end text-right')}>{children}</dd>
    </div>
  )
}

/** `wide`: the label above and the value under it (e.g. notes). */
export function DetailField({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <DetailRow label={label} wide={wide}>
      {children}
    </DetailRow>
  )
}

function AccountTypeIcon({ type }: { type: AccountRef['type'] }) {
  if (type === 'expense') return <ShoppingCart className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
  if (type === 'revenue') return <Banknote className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
  return <Wallet className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
}

/** One side of the transaction: a link to the account, or "External" when there is none. */
export function AccountSide({ account }: { account: AccountRef | null }) {
  const navigate = useNavigate()

  if (account === null) {
    return <AccountName account={null} />
  }

  return (
    <button
      type="button"
      onClick={() => navigate(`/accounts/${account.type}/${account.id}`)}
      className="flex items-center gap-1.5 font-medium text-link"
    >
      <AccountTypeIcon type={account.type} />
      {account.name}
    </button>
  )
}

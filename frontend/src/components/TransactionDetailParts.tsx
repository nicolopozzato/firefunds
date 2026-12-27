import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowDownLeft, ArrowDownToLine, ArrowUpRight, ArrowUpToLine, Layers, Repeat, Wallet } from 'lucide-react'
import TransactionAmount from '@/components/TransactionAmount'
import { AccountSide, DetailField, DetailFields, DetailFlow, DetailHeadline } from '@/components/TransactionDetail'
import { Badge } from '@/components/ui/badge'
import EmptyValue from '@/components/EmptyValue'
import { useAuth } from '@/contexts/AuthContext'
import { amountColorClass, signedAmount } from '@/lib/transaction-display'
import { isDeposit, isWithdrawal } from '@/lib/transaction-sides'
import { currencySymbolFor, formatDateTime, formatMoney, formatQuantity, formatTime24h } from '@/lib/utils'
import type { Transaction } from '@/types/transaction'
import type { InvestmentTransaction } from '@/types/investment'

/*
 * What a transaction's and a trade's detail say, shared by their pages and by
 * the panel beside the lists on wide screens (DetailPanel): the summary
 * (amount, kind, day, from → to) and the fields under it.
 */

/** Withdrawal, deposit or transfer, from its sides. */
function kindOf(transaction: Transaction): 'withdrawal' | 'deposit' | 'transfer' {
  if (isWithdrawal(transaction)) return 'withdrawal'
  if (isDeposit(transaction)) return 'deposit'
  return 'transfer'
}

/** Sized and coloured by DetailHeadline. */
function TransactionIcon({ transaction }: { transaction: Transaction }) {
  if (isDeposit(transaction)) return <ArrowDownLeft />
  if (isWithdrawal(transaction)) return <ArrowUpRight />
  return <Repeat />
}

/** Amount, kind and day, then from → to. */
export function TransactionSummary({ transaction }: { transaction: Transaction }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  return (
    <>
      <DetailHeadline
        icon={<TransactionIcon transaction={transaction} />}
        tone={isWithdrawal(transaction) ? 'negative' : isDeposit(transaction) ? 'positive' : 'info'}
        amount={
          <>
            <TransactionAmount
              amount={signedAmount(transaction)}
              currencySymbol={currencySymbolFor(transaction.currency)}
              className={amountColorClass(transaction)}
            />
            {transaction.destinationAmount && transaction.destinationCurrency && (
              <span className="text-sm tabular-nums text-muted-foreground">
                → {formatMoney(transaction.destinationAmount, currencySymbolFor(transaction.destinationCurrency))}
              </span>
            )}
            {transaction.foreignAmount !== null && transaction.foreignCurrency && (
              <span className="text-sm tabular-nums text-muted-foreground">
                ({formatMoney(transaction.foreignAmount, currencySymbolFor(transaction.foreignCurrency))})
              </span>
            )}
          </>
        }
        subtitle={
          <>
            {t(`transactionsCommon.kindOne_${kindOf(transaction)}`)} ·{' '}
            {formatDateTime(transaction.occurredAt)} · {formatTime24h(transaction.occurredAt)}
            {/* Written in another timezone (e.g. abroad): the time is that place's. */}
            {transaction.timezone !== user?.timezone && <> ({transaction.timezone.replace(/_/g, ' ')})</>}
          </>
        }
      />

      <DetailFlow
        from={<AccountSide account={transaction.sourceAccount} />}
        to={<AccountSide account={transaction.destinationAccount} />}
      />
    </>
  )
}

/** Category, tags, the recurrence it came from, notes. */
export function TransactionFields({ transaction }: { transaction: Transaction }) {
  const { t } = useTranslation()
  return (
    <DetailFields>
      <DetailField label={t('transactionsCommon.category')}>
        {transaction.categoryName && transaction.categoryId ? (
          <Link to={`/categories/${transaction.categoryId}`}>
            <Badge variant="outline" className="hover:bg-accent">{transaction.categoryName}</Badge>
          </Link>
        ) : (
          <EmptyValue />
        )}
      </DetailField>
      {/* Shown only when there are some: most transactions have none. */}
      {transaction.tags.length > 0 && (
        <DetailField label={t('transactionsCommon.tags')}>
          <span className="inline-flex flex-wrap justify-end gap-1">
            {transaction.tags.map((tag) => (
              <Link key={tag.id} to={`/tags/${tag.id}`}>
                <Badge variant="secondary" className="hover:bg-accent">{tag.name}</Badge>
              </Link>
            ))}
          </span>
        </DetailField>
      )}
      {transaction.recurringId && (
        <DetailField label={t('recurring.from')}>
          <Link to={`/transactions/recurring/${transaction.recurringId}`} className="font-medium text-link">
            {transaction.recurringDescription}
          </Link>
        </DetailField>
      )}
      {transaction.notes && (
        <DetailField label={t('classificationCommon.notes')} wide>
          <p className="whitespace-pre-wrap">{transaction.notes}</p>
        </DetailField>
      )}
    </DetailFields>
  )
}

function signedTotal(transaction: InvestmentTransaction): number {
  return transaction.type === 'buy' ? -Number(transaction.totalAmount) : Number(transaction.totalAmount)
}

/** Total, kind and day, then account → instrument (or back, on a sale). */
export function TradeSummary({ trade: transaction }: { trade: InvestmentTransaction }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const isBuy = transaction.type === 'buy'
  const currencySymbol = currencySymbolFor(transaction.currency)

  const accountLink = (
    <button
      type="button"
      onClick={() => navigate(`/accounts/${transaction.account.type}/${transaction.account.id}`)}
      className="flex items-center gap-1.5 font-medium text-link"
    >
      <Wallet className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      {transaction.account.name}
    </button>
  )

  const instrumentLink = (
    <button
      type="button"
      onClick={() => navigate(`/investments/instruments/${transaction.instrumentId}`)}
      className="flex items-center gap-1.5 text-left text-link"
    >
      <Layers className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      {transaction.instrumentTicker && <span className="font-medium">{transaction.instrumentTicker}</span>}
      <span className={transaction.instrumentTicker ? 'text-muted-foreground' : 'font-medium'}>
        {transaction.instrumentName}
      </span>
    </button>
  )

  return (
    <>
      <DetailHeadline
        icon={isBuy ? <ArrowDownToLine /> : <ArrowUpToLine />}
        tone="invest"
        amount={
          <TransactionAmount
            amount={signedTotal(transaction)}
            currencySymbol={currencySymbol}
            className={isBuy ? undefined : 'text-positive'}
          />
        }
        subtitle={
          <>
            {t(`investmentTransactions.type_${transaction.type}`)} · {formatDateTime(transaction.occurredAt)}{' '}
            · {formatTime24h(transaction.occurredAt)}
            {/* Written in another timezone (e.g. abroad): the time is that place's. */}
            {transaction.timezone !== user?.timezone && <> ({transaction.timezone.replace(/_/g, ' ')})</>}
          </>
        }
      />

      {/* Cash flows from the account into the instrument on a BUY, and back on a SELL. */}
      <DetailFlow from={isBuy ? accountLink : instrumentLink} to={isBuy ? instrumentLink : accountLink} />
    </>
  )
}

/** Units, price, amount, fees, taxes, the plan it came from, notes. */
export function TradeFields({ trade: transaction }: { trade: InvestmentTransaction }) {
  const { t } = useTranslation()
  const currencySymbol = currencySymbolFor(transaction.currency)
  return (
    <DetailFields>
      <DetailField label={t('investmentTransactions.quantity')}>
        <span className="tabular-nums">{formatQuantity(transaction.quantity)}</span>
      </DetailField>
      <DetailField label={t('investmentTransactions.unitPrice')}>
        <span className="tabular-nums">{formatMoney(transaction.unitPrice, currencySymbolFor(transaction.unitPriceCurrency))}</span>
      </DetailField>
      {/* Quantity x unit price; with fees and taxes it adds up to the headline total, which isn't repeated here. */}
      <DetailField label={t('investmentTransactions.countervalue')}>
        <span className="tabular-nums">{formatMoney(transaction.amount, currencySymbol)}</span>
      </DetailField>
      <DetailField label={t('investmentTransactions.fees')}>
        <span className="tabular-nums">{formatMoney(transaction.fees, currencySymbol)}</span>
      </DetailField>
      <DetailField label={t('investmentTransactions.taxes')}>
        <span className="tabular-nums">{formatMoney(transaction.taxes, currencySymbol)}</span>
      </DetailField>
      {transaction.recurringId && (
        <DetailField label={t('recurring.from')}>
          <Link to={`/transactions/recurring/${transaction.recurringId}`} className="font-medium text-link">
            {transaction.recurringDescription}
          </Link>
        </DetailField>
      )}
      {transaction.notes && (
        <DetailField label={t('classificationCommon.notes')} wide>
          <p className="whitespace-pre-wrap">{transaction.notes}</p>
        </DetailField>
      )}
    </DetailFields>
  )
}

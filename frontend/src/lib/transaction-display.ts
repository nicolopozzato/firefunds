import { isDeposit, isTransfer, isWithdrawal } from '@/lib/transaction-sides'
import { signedMoney } from '@/lib/report-format'
import { currencySymbolFor } from '@/lib/utils'
import type { Transaction } from '@/types/transaction'

/** A row of the unified lists is a money transaction or a trade (BUY / SELL). */
export function isInvestmentRow(transaction: Transaction): boolean {
  return transaction.kind === 'investmentBuy' || transaction.kind === 'investmentSell'
}

export function detailPath(transaction: Transaction): string {
  return isInvestmentRow(transaction) ? `/transactions/investments/${transaction.id}` : `/transactions/${transaction.id}`
}

export function editPath(transaction: Transaction): string {
  return isInvestmentRow(transaction)
    ? `/transactions/investments/${transaction.id}/edit`
    : `/transactions/${transaction.id}/edit`
}

export function clonePath(transaction: Transaction): string {
  return isInvestmentRow(transaction)
    ? `/transactions/investments/new?cloneFrom=${transaction.id}`
    : `/transactions/new?cloneFrom=${transaction.id}`
}

/**
 * The amount as a list shows it: money leaving is negative (withdrawals and
 * BUYs), money coming in positive (deposits and SELLs). A transfer has no
 * direction of its own: with `accountId` (the list of one account) it is
 * negative on its source and positive on its destination, in a list across
 * accounts it stays positive.
 */
export function signedAmount(transaction: Transaction, accountId?: string): number {
  if (isWithdrawal(transaction) || transaction.kind === 'investmentBuy') return -Number(transaction.amount)
  if (accountId !== undefined && isTransfer(transaction) && transaction.sourceAccount?.id === accountId) return -Number(transaction.amount)
  return Number(arrivedAmount(transaction, accountId))
}

/** A transfer between currencies credits its destination with another amount than the one that left the source. */
function arrivedAmount(transaction: Transaction, accountId?: string): string {
  const credited = accountId !== undefined && isTransfer(transaction) && transaction.destinationAccount?.id === accountId
  return credited && transaction.destinationAmount ? transaction.destinationAmount : transaction.amount
}

/** The currency the amount in the list of this account is in: the destination's own for a transfer that crossed currencies. */
export function amountCurrency(transaction: Transaction, accountId?: string): string {
  const credited = accountId !== undefined && isTransfer(transaction) && transaction.destinationAccount?.id === accountId
  return credited && transaction.destinationAmount && transaction.destinationCurrency ? transaction.destinationCurrency : transaction.currency
}

/**
 * The colour of an amount: money coming in is green, a transfer only moves
 * money (muted), what goes out keeps the text's colour. The kind's chip
 * (KindChip) already says what it is: a red on every expense was noise.
 */
export function amountColorClass(transaction: Transaction): string {
  if (isDeposit(transaction) || transaction.kind === 'investmentSell') return 'text-positive'
  if (isTransfer(transaction)) return 'text-muted-foreground'
  return ''
}

/**
 * What a day of a list adds up to, as its heading shows it: money in minus
 * money out, transfers left out (they only move it). Nothing when the day
 * mixes currencies or holds only transfers.
 */
export function dayTotal(transactions: Transaction[]): string | undefined {
  const counted = transactions.filter((transaction) => !isTransfer(transaction))
  const currencies = new Set(counted.map((transaction) => transaction.currency))
  if (counted.length === 0 || currencies.size !== 1) return undefined
  const total = counted.reduce((sum, transaction) => sum + signedAmount(transaction), 0)
  return signedMoney(total, currencySymbolFor(counted[0].currency))
}

/** What a transaction does with money: the four kinds the app tells apart by colour (KindChip). */
export type MoneyKind = 'out' | 'in' | 'transfer' | 'invest'

export function moneyKindOf(transaction: Transaction): MoneyKind {
  if (transaction.kind === 'investmentBuy' || transaction.kind === 'investmentSell') return 'invest'
  if (isDeposit(transaction)) return 'in'
  if (isWithdrawal(transaction)) return 'out'
  return 'transfer'
}

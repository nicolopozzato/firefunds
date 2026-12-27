import { useNavigate } from 'react-router-dom'
import type React from 'react'
import { useTranslation } from 'react-i18next'
import { format } from 'date-fns'
import PageHeader from '@/components/PageHeader'
import Hero from '@/components/Hero'
import { WealthSectionTabs } from '@/components/layout/SectionTabs'
import PositionMiniChart from '@/components/PositionMiniChart'
import PieChart from '@/components/PieChart'
import MonthlyFlowsChart from '@/components/MonthlyFlowsChart'
import AfterTaxTooltip from '@/components/AfterTaxTooltip'
import EmptyValue from '@/components/EmptyValue'
import { MobileListCard, MobileListRow } from '@/components/MobileList'
import { Skeleton } from '@/components/ui/skeleton'
import { useInvestmentPortfolio } from '@/hooks/use-investments'
import { useTimeframe } from '@/contexts/TimeframeContext'
import { cn, formatMoney, formatPercent, formatQuantity, moneyColorClass } from '@/lib/utils'
import type { PortfolioPosition } from '@/types/investment'
import type { DistributionEntry } from '@/types/transaction'
import LoadFailed from '@/components/LoadFailed'
import EmptyState from '@/components/EmptyState'
function signed(amount: string, text: string): string {
  return `${Number(amount) >= 0 ? '+' : ''}${text}`
}

/** What the portfolio is made of: each position's market value. */
function portfolioComposition(positions: PortfolioPosition[]): DistributionEntry[] {
  return positions.map((p) => ({ id: p.instrumentId, name: p.instrumentTicker ?? p.instrumentName, total: p.currentValue ?? '0' }))
}

function valueByAccount(positions: PortfolioPosition[]): DistributionEntry[] {
  const byAccount = new Map<string, DistributionEntry>()
  for (const holding of positions.flatMap((p) => p.accounts)) {
    const entry = byAccount.get(holding.accountId) ?? { id: holding.accountId, name: holding.accountName, total: '0' }
    entry.total = (Number(entry.total) + Number(holding.currentValue ?? 0)).toFixed(4)
    byAccount.set(holding.accountId, entry)
  }
  return [...byAccount.values()]
}

/** One instrument across every account: its units and share, its value and gain; it opens the instrument. */
function PositionRow({ position, currencySymbol }: { position: PortfolioPosition; currencySymbol: string | null }) {
  const { t } = useTranslation()
  const navigate = useNavigate()

  return (
    <MobileListRow
      onClick={() => navigate(`/investments/instruments/${position.instrumentId}`)}
      title={position.instrumentTicker ?? position.instrumentName}
      subtitle={[
        t('investmentsOverview.units', { quantity: formatQuantity(position.quantity) }),
        position.portfolioShare !== null ? t('investmentsOverview.ofPortfolio', { percent: formatPercent(position.portfolioShare, 0) }) : null,
      ]
        .filter(Boolean)
        .join(' · ')}
      value={position.currentValue !== null ? formatMoney(position.currentValue, currencySymbol) : <EmptyValue />}
      valueDetail={
        position.gainAmount !== null && position.gainPercent !== null ? (
          <span className={moneyColorClass(position.gainAmount)}>
            {signed(position.gainAmount, formatMoney(position.gainAmount, currencySymbol))} ({signed(position.gainPercent, formatPercent(position.gainPercent))})
          </span>
        ) : undefined
      }
    />
  )
}

export default function InvestmentsOverview() {
  const { t } = useTranslation()
  const { timeframe } = useTimeframe()
  const from = format(timeframe.from, 'yyyy-MM-dd')
  const to = format(timeframe.to, 'yyyy-MM-dd')
  const { data: portfolio, isLoading, error, refetch } = useInvestmentPortfolio(from, to)

  const header = (
    <>
      <PageHeader title={t('investmentsOverview.title')} />
      <WealthSectionTabs />
    </>
  )

  if (!portfolio && error) {
    return <LoadFailed error={error} onRetry={() => void refetch()} />
  }

  if (isLoading || !portfolio) {
    return (
      <div className="space-y-5">
        {header}
        <Skeleton className="h-24 w-2/3" />
        <Skeleton className="h-40 w-full rounded-[20px]" />
        <Skeleton className="h-72 w-full rounded-[20px]" />
      </div>
    )
  }

  const currency = portfolio.currencySymbol

  return (
    <div className="space-y-5 md:space-y-6">
      {header}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <div className="min-w-0 space-y-5">
          <Hero
            label={t('investmentsOverview.marketValue')}
            value={
              <AfterTaxTooltip variant="value" amount={portfolio.marketValue} estimatedTax={portfolio.estimatedTax} currencySymbol={currency}>
                {formatMoney(portfolio.marketValue, currency)}
              </AfterTaxTooltip>
            }
            detail={
              <span className={moneyColorClass(portfolio.gainAmount)}>
                {t('investmentsOverview.gainSincePurchase', {
                  amount: signed(portfolio.gainAmount, formatMoney(portfolio.gainAmount, currency)),
                  percent: signed(portfolio.gainPercent, formatPercent(portfolio.gainPercent)),
                })}
              </span>
            }
          />

          <dl className="list-group divide-y divide-border/70">
            <FigureRow label={t('investmentsOverview.costBasis')}>{formatMoney(portfolio.costBasis, currency)}</FigureRow>
            <FigureRow label={t('investmentsOverview.estimatedTax')}>{formatMoney(portfolio.estimatedTax, currency)}</FigureRow>
            <FigureRow label={t('investmentsOverview.cash')}>
              <span className={cn(Number(portfolio.cash) < 0 && 'text-negative')}>{formatMoney(portfolio.cash, currency)}</span>
            </FigureRow>
            <FigureRow label={t('investmentsOverview.netWorthShare')}>
              {portfolio.netWorthShare !== null ? (
                <>
                  {formatPercent(portfolio.netWorthShare, 1)}
                  <span className="ml-1.5 text-muted-foreground">{t('investmentsOverview.netWorthShareOf', { amount: formatMoney(portfolio.netWorth, currency) })}</span>
                </>
              ) : (
                <EmptyValue />
              )}
            </FigureRow>
          </dl>
        </div>

        <section className="min-w-0 space-y-2">
          <h2 className="group-label px-1">{t('investmentsOverview.positions')}</h2>
          {portfolio.positions.length === 0 ? (
            <div className="list-group">
              <EmptyState title={t('investmentsOverview.noPositions')} />
            </div>
          ) : (
            <MobileListCard>
              {portfolio.positions.map((position) => (
                <PositionRow key={position.instrumentId} position={position} currencySymbol={currency} />
              ))}
            </MobileListCard>
          )}
        </section>
      </div>

      <PositionMiniChart title={t('investmentsOverview.valueTrend')} history={portfolio.history} currency={currency} height={280} />

      {/* grid-cols-1: a column that can shrink, or a long legend widens the page on phones. */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <PieChart
          title={t('investmentsOverview.portfolioComposition')}
          entries={portfolioComposition(portfolio.positions)}
          currency={currency ?? undefined}
          emptyLabel={t('charts.noData')}
        />
        <PieChart
          title={t('investmentsOverview.valueByAccount')}
          entries={valueByAccount(portfolio.positions)}
          currency={currency ?? undefined}
          emptyLabel={t('charts.noData')}
        />
      </div>

      <MonthlyFlowsChart
        title={t('investmentsOverview.monthlyFlows')}
        flows={portfolio.monthlyFlows}
        currency={currency}
        emptyLabel={t('charts.noData')}
      />
    </div>
  )
}

function FigureRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 px-4 py-3">
      <dt className="text-[0.9375rem] text-muted-foreground">{label}</dt>
      <dd className="text-right text-[0.9375rem] font-semibold tabular-nums">{children}</dd>
    </div>
  )
}

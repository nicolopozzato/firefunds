import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { eachDayOfInterval, format, isToday, parseISO } from 'date-fns'
import { it, enUS } from 'date-fns/locale'
import { Inbox, Maximize2, SlidersHorizontal } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import Hero from '@/components/Hero'
import ChartFullscreen from '@/components/charts/ChartFullscreen'
import TimeChart from '@/components/charts/TimeChart'
import NoticeRow from '@/components/NoticeRow'
import KindChip from '@/components/KindChip'
import { MobileListCard, MobileListRow, MobileListSkeleton } from '@/components/MobileList'
import MultiLineChart, { type LineSeries } from '@/components/MultiLineChart'
import RankedBarChart from '@/components/RankedBarChart'
import PillGroup from '@/components/ui/pill-group'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useDashboard } from '@/hooks/use-dashboard'
import { useTimeframe } from '@/contexts/TimeframeContext'
import { OTHER_COLOR, SERIES_COLORS } from '@/lib/chart'
import { cn, currencySymbolFor, formatMoney, formatPercent, formatWholeMoney, moneyColorClass } from '@/lib/utils'
import { useTransactions } from '@/hooks/use-transactions'
import { usePendingDraftCount } from '@/hooks/use-drafts'
import { amountColorClass, detailPath, signedAmount, moneyKindOf } from '@/lib/transaction-display'
import type { Dashboard as DashboardData } from '@/types/dashboard'
import LoadFailed from '@/components/LoadFailed'
import { useAuth } from '@/contexts/AuthContext'
import { DEFAULT_DASHBOARD_SECTIONS, useSavePreferences } from '@/hooks/use-preferences'
import type { DashboardSectionKey, User } from '@/types/auth'
import GettingStarted from '@/components/GettingStarted'
import WealthSummary from '@/components/WealthSummary'

const EXPENSE_COLOR = 'hsl(var(--series-2))'
const REVENUE_COLOR = 'hsl(var(--series-1))'

type TrendView = User['dashboardTrendView']
type InvestmentUnit = User['dashboardInvestmentUnit']

/** The rankings and the chart: the sections that stack in the main column, in the user's order. */
const MAIN_SECTIONS: DashboardSectionKey[] = ['trend', 'expensesByCategory', 'expenseAccounts', 'revenueAccounts']

/** A fixed slot per series, in the order given; past the eighth a neutral gray, never a cycled hue. */
function seriesColor(index: number): string {
  return SERIES_COLORS[index] ?? OTHER_COLOR
}

function signedMoney(amount: string | number, currency: string | null): string {
  return `${Number(amount) > 0 ? '+' : ''}${formatMoney(amount, currency)}`
}

function signedPercent(value: string | number, decimals = 2): string {
  return `${Number(value) > 0 ? '+' : ''}${formatPercent(value, decimals)}`
}

/**
 * The net worth, large, with how it moved in the period and its line. A
 * finger on the line (or the pointer) shows any day of it in the figure;
 * the corner button opens the line on the whole screen.
 */
function NetWorthHero({ dashboard }: { dashboard: DashboardData }) {
  const { t, i18n } = useTranslation()
  const locale = i18n.language === 'it' ? it : enUS
  const { summary, currencySymbol: currency, valuesOn, netWorthHistory } = dashboard
  const [active, setActive] = useState<number | null>(null)
  const [full, setFull] = useState(false)
  const day = parseISO(valuesOn)
  const days = useMemo(() => netWorthHistory.map((point) => point.date), [netWorthHistory])
  const series = useMemo(
    () => [{ id: 'net-worth', label: t('dashboard.netWorth'), color: 'hsl(var(--foreground))', area: true, points: netWorthHistory }],
    [netWorthHistory, t]
  )
  const point = active !== null ? netWorthHistory[active] : null
  const first = netWorthHistory.length > 0 ? Number(netWorthHistory[0].value) : 0
  const change = point ? Number(point.value) - first : Number(summary.netWorthChange)
  const percent = point ? (first !== 0 ? (change / Math.abs(first)) * 100 : null) : summary.netWorthChangePercent

  return (
    <Hero
      label={
        point
          ? format(parseISO(point.date), 'd MMMM yyyy', { locale })
          : isToday(day)
            ? t('dashboard.netWorthToday')
            : t('dashboard.netWorthOn', { date: format(day, 'd MMMM yyyy', { locale }) })
      }
      value={formatMoney(point ? point.value : summary.netWorthEnd, currency)}
      detail={
        <span className={cn('tabular-nums', moneyColorClass(change))}>
          {t(point ? 'dashboard.sinceStart' : 'dashboard.inPeriod', {
            amount: signedMoney(change, currency) + (percent !== null ? ` (${signedPercent(percent, 1)})` : ''),
          })}
        </span>
      }
    >
      {netWorthHistory.length > 1 && (
        <div className="relative">
          <TimeChart
            compact
            height={64}
            days={days}
            series={series}
            formatValue={(value) => formatMoney(value, currency)}
            onActive={setActive}
            label={t('dashboard.netWorth')}
          />
          <Button
            variant="ghost"
            size="icon"
            className="absolute -top-9 right-0 h-8 w-8 text-muted-foreground"
            aria-label={t('charts.fullscreen')}
            title={t('charts.fullscreen')}
            onClick={() => setFull(true)}
          >
            <Maximize2 className="h-4 w-4" />
          </Button>
          <ChartFullscreen
            open={full}
            onClose={() => setFull(false)}
            title={t('dashboard.netWorth')}
            days={days}
            series={series}
            formatValue={(value) => formatMoney(value, currency)}
            formatTick={(value) => formatWholeMoney(value, currency)}
          />
        </div>
      )}
    </Hero>
  )
}

/** Income and expenses of the period, the share spent as a bar, and what was saved. */
function FlowsCard({ dashboard }: { dashboard: DashboardData }) {
  const { t } = useTranslation()
  const { summary, currencySymbol: currency } = dashboard
  const income = Number(summary.income)
  const expenses = Number(summary.expenses)
  const balance = Number(summary.balance)
  const spentShare = income > 0 ? Math.min(100, (expenses / income) * 100) : expenses > 0 ? 100 : 0

  return (
    <section className="list-group flex flex-col gap-3.5 p-[1.125rem]">
      <div className="grid grid-cols-2 gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="stat-label">{t('dashboard.income')}</span>
          <span className="figure-md truncate text-positive">{formatMoney(income, currency)}</span>
        </div>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="stat-label">{t('dashboard.expenses')}</span>
          <span className="figure-md truncate">{formatMoney(expenses, currency)}</span>
        </div>
      </div>
      <div className="flex h-2 overflow-hidden rounded-full bg-positive/15" aria-hidden>
        <div className="rounded-full bg-negative" style={{ width: `${spentShare}%` }} />
      </div>
      <p className="text-[0.8125rem] text-muted-foreground">
        {balance < 0
          ? t('dashboard.overspent', { amount: formatMoney(-balance, currency) })
          : summary.savingsRate !== null
            ? t('dashboard.saved', { amount: formatMoney(balance, currency), percent: formatPercent(summary.savingsRate, 0) })
            : t('dashboard.savedNoIncome', { amount: formatMoney(balance, currency) })}
      </p>
      {Number(summary.investmentsEnd) !== 0 && (
        <Link to="/investments/overview" className="-mx-1 flex items-center justify-between gap-3 rounded-lg border-t px-1 pt-3">
          <span className="text-sm text-muted-foreground">{t('dashboard.investments')}</span>
          <span className="flex flex-col items-end tabular-nums">
            <span className="text-[0.9375rem] font-semibold">{formatMoney(summary.investmentsEnd, currency)}</span>
            <span className={cn('text-[0.8125rem]', moneyColorClass(summary.investmentGain))}>
              {t('dashboard.investmentsLine', { amount: signedMoney(summary.investmentGain, currency) })}
            </span>
          </span>
        </Link>
      )}
    </section>
  )
}

function SectionHeading({ title, to, linkLabel }: { title: string; to: string; linkLabel: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-1 pb-2">
      <h2 className="section-title text-[1.0625rem]">{title}</h2>
      <Link to={to} className="text-sm font-medium text-muted-foreground hover:text-foreground">
        {linkLabel}
      </Link>
    </div>
  )
}

/** The accounts chosen for the dashboard as tiles: name and balance, a row to swipe on phones. */
function AccountTiles({ dashboard, stacked = false }: { dashboard: DashboardData; stacked?: boolean }) {
  const { t } = useTranslation()
  const navigate = useNavigate()

  return (
    <section>
      <SectionHeading title={t('dashboard.accounts')} to="/accounts/asset" linkLabel={t('dashboard.accountsAll')} />
      {dashboard.accounts.length === 0 ? (
        <div className="list-group space-y-2 p-4 text-sm text-muted-foreground">
          <p>{t('dashboard.noAccountsShown')}</p>
          <Link to="/preferences?tab=dashboard" className="font-medium text-foreground underline-offset-4 hover:underline">
            {t('dashboard.chooseAccounts')}
          </Link>
        </div>
      ) : stacked ? (
        // The desktop's side column: one row each.
        <MobileListCard>
          {dashboard.accounts.map((account) => (
            <MobileListRow
              key={account.id}
              title={account.name}
              value={formatMoney(account.balance, account.currencySymbol)}
              valueClassName={Number(account.balance) < 0 ? 'text-negative' : undefined}
              onClick={() => navigate(`/accounts/asset/${account.id}`)}
            />
          ))}
        </MobileListCard>
      ) : (
        <div className="-mx-4 flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-2 md:px-0 xl:grid-cols-3">
          {dashboard.accounts.map((account) => (
            <Link
              key={account.id}
              to={`/accounts/asset/${account.id}`}
              className="list-group flex w-[9.5rem] shrink-0 snap-start flex-col gap-1.5 p-3.5 transition-colors hover:bg-accent/60 md:w-auto"
            >
              <span className="truncate text-[0.8125rem] text-muted-foreground">{account.name}</span>
              <span className={cn('truncate font-display text-lg font-semibold tabular-nums', Number(account.balance) < 0 && 'text-negative')}>
                {formatMoney(account.balance, account.currencySymbol)}
              </span>
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}

/** The latest transactions of the period, newest first. */
function LatestTransactions() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data, isLoading } = useTransactions('all', 1)
  const latest = data?.items.slice(0, 5) ?? []

  return (
    <section>
      <SectionHeading title={t('dashboard.latest')} to="/transactions" linkLabel={t('dashboard.latestAll')} />
      {isLoading ? (
        <MobileListSkeleton rows={4} />
      ) : (
        <MobileListCard>
          {latest.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">{t('dashboard.noLatest')}</p>
          ) : (
            latest.map((transaction) => (
              <MobileListRow
                key={transaction.id}
                onClick={() => navigate(detailPath(transaction))}
                leading={<KindChip kind={moneyKindOf(transaction)} />}
                title={transaction.description || '—'}
                subtitle={[transaction.sourceAccount?.name ?? '—', transaction.destinationAccount?.name ?? '—'].join(' → ')}
                value={formatMoney(signedAmount(transaction), currencySymbolFor(transaction.currency))}
                valueClassName={amountColorClass(transaction)}
              />
            ))
          )}
        </MobileListCard>
      )}
    </section>
  )
}

function DraftsNotice() {
  const { t } = useTranslation()
  const { data: count } = usePendingDraftCount()
  if (!count) return null
  return (
    <NoticeRow to="/transactions/drafts" icon={<Inbox />}>
      {t('dashboard.draftsWaiting', { count })}
    </NoticeRow>
  )
}

function TrendCard({ dashboard, days }: { dashboard: DashboardData; days: string[] }) {
  const { t } = useTranslation()
  const { user } = useAuth()
  const savePreferences = useSavePreferences()
  // From the profile, so every device opens on the last one chosen; saved in the background.
  const [view, setView] = useState<TrendView>(user?.dashboardTrendView ?? 'accounts')
  const [unit, setUnit] = useState<InvestmentUnit>(user?.dashboardInvestmentUnit ?? 'percent')
  const currency = dashboard.currencySymbol
  const hasInstruments = dashboard.instruments.length > 0
  const shownView: TrendView = hasInstruments ? view : 'accounts'

  const changeView = (next: TrendView) => {
    setView(next)
    savePreferences({ dashboardTrendView: next }).catch(() => {
      // Not remembered: the chart still shows it.
    })
  }
  const changeUnit = (next: InvestmentUnit) => {
    setUnit(next)
    savePreferences({ dashboardInvestmentUnit: next }).catch(() => {
      // Not remembered: the chart still shows it.
    })
  }

  // Investment accounts belong to the investments view: their value would flatten the cash accounts' lines.
  // Colors follow the account's place among all the shown ones, as its box on the right.
  const accountSeries: LineSeries[] = dashboard.accounts.flatMap((account, index) =>
    account.assetKind === 'investment'
      ? []
      : [{ id: account.id, label: account.name, color: seriesColor(index), points: account.history }]
  )

  const instrumentSeries: LineSeries[] = dashboard.instruments.map((instrument, index) => ({
    id: instrument.instrumentId,
    label: instrument.instrumentTicker ?? instrument.instrumentName,
    color: seriesColor(index),
    points: unit === 'percent' ? instrument.performance : instrument.values,
    detail: (
      <>
        {instrument.priceChangePercent !== null && (
          <span className={moneyColorClass(instrument.priceChangePercent)}>{signedPercent(instrument.priceChangePercent)}</span>
        )}
        <span className="text-muted-foreground"> · {formatMoney(instrument.valueEnd, currency)} · </span>
        <span className={moneyColorClass(instrument.gain)}>{signedMoney(instrument.gain, currency)}</span>
      </>
    ),
  }))

  const wholeMoney = (value: number) => formatWholeMoney(value, currency)
  const chartTitle = shownView === 'accounts' ? t('dashboard.accountsTrend') : t('dashboard.investmentsTrend')

  return (
    <section className="list-group p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="section-title">{chartTitle}</h3>
        <div className="flex flex-wrap items-center gap-3">
          {shownView === 'investments' && (
            <PillGroup
              label={t('dashboard.unit')}
              value={unit}
              onChange={changeUnit}
              options={[
                { value: 'percent', label: '%' },
                { value: 'money', label: currency ?? '€' },
              ]}
            />
          )}
          {hasInstruments && (
            <PillGroup
              label={t('dashboard.show')}
              value={shownView}
              onChange={changeView}
              options={[
                { value: 'accounts', label: t('dashboard.viewAccounts') },
                { value: 'investments', label: t('dashboard.viewInvestments') },
              ]}
            />
          )}
        </div>
      </div>

      {shownView === 'accounts' ? (
        <MultiLineChart
          key="accounts"
          title={chartTitle}
          days={days}
          series={accountSeries}
          formatValue={(value) => formatMoney(value, currency)}
          formatTick={wholeMoney}
          legendColumns={3}
          emptyLabel={t('dashboard.noCashAccountsShown')}
        />
      ) : (
        <>
          {unit === 'percent' ? (
            <MultiLineChart
              key="investments-percent"
              title={chartTitle}
              days={days}
              series={instrumentSeries}
              formatValue={(value) => signedPercent(value)}
              formatTick={(value) => formatPercent(value, Math.abs(value) < 10 ? 1 : 0)}
              baseline={0}
              legendColumns={1}
              emptyLabel={t('charts.noData')}
            />
          ) : (
            <MultiLineChart
              key="investments-money"
              title={chartTitle}
              days={days}
              series={instrumentSeries}
              formatValue={(value) => formatMoney(value, currency)}
              formatTick={wholeMoney}
              legendColumns={1}
              emptyLabel={t('charts.noData')}
            />
          )}
          <p className="mt-2 text-xs text-muted-foreground">{unit === 'percent' ? t('dashboard.investmentsTrendHint') : t('dashboard.investmentsValueHint')}</p>
        </>
      )}
    </section>
  )
}

export default function Dashboard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { timeframe } = useTimeframe()
  const from = format(timeframe.from, 'yyyy-MM-dd')
  const to = format(timeframe.to, 'yyyy-MM-dd')
  const { data: dashboard, isLoading, error, refetch } = useDashboard(from, to)
  const { user } = useAuth()
  const sections = user?.dashboardSections ?? DEFAULT_DASHBOARD_SECTIONS
  const shown = (key: DashboardSectionKey) => sections.some((section) => section.key === key && section.visible)
  const mainSections = sections.filter((section) => section.visible && MAIN_SECTIONS.includes(section.key)).map((section) => section.key)
  const showsAccounts = shown('accounts')

  const days = useMemo(
    () => (timeframe.from <= timeframe.to ? eachDayOfInterval({ start: timeframe.from, end: timeframe.to }).map((day) => format(day, 'yyyy-MM-dd')) : []),
    [timeframe.from, timeframe.to]
  )

  const header = (
    <PageHeader
      title={t('dashboard.title')}
      actions={
        <Button variant="outline" onClick={() => navigate('/preferences?tab=dashboard')} aria-label={t('dashboard.customize')}>
          <SlidersHorizontal className="h-4 w-4 md:mr-2" />
          <span className="hidden md:inline">{t('dashboard.customize')}</span>
        </Button>
      }
    />
  )

  if (!dashboard && error) {
    return <LoadFailed error={error} onRetry={() => void refetch()} />
  }

  if (isLoading || !dashboard) {
    return (
      <div className="space-y-5 md:space-y-6">
        <div className="max-md:hidden">{header}</div>
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-36 w-full rounded-[20px]" />
          <Skeleton className="h-36 w-full rounded-[20px]" />
        </div>
        <Skeleton className="h-24 w-full rounded-[20px]" />
        <Skeleton className="h-72 w-full rounded-[20px]" />
      </div>
    )
  }

  const currency = dashboard.currencySymbol

  return (
    <div className="space-y-6">
      {/* Phones: the period in the top bar is the page's heading; the title would only repeat "Home". */}
      <div className="max-md:hidden">{header}</div>

      <GettingStarted />

      {/* Wide screens: what the period was on the left, where the money is on the right. */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start">
        <div className="min-w-0 space-y-6">
      {shown('summary') && (
        <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
          <NetWorthHero dashboard={dashboard} />
          <FlowsCard dashboard={dashboard} />
        </div>
      )}

      {/* Up to wide screens one column; then these move to the side column. */}
      <div className="space-y-6 xl:hidden">
        <DraftsNotice />
        {showsAccounts && <AccountTiles dashboard={dashboard} />}
        <LatestTransactions />
      </div>

      {mainSections.length > 0 && (
        <div className="min-w-0 space-y-4">
          {mainSections.map((key) => {
            switch (key) {
              case 'trend':
                return <TrendCard key={key} dashboard={dashboard} days={days} />
              case 'expensesByCategory':
                return (
                  <RankedBarChart
                    key={key}
                    title={t('dashboard.expensesByCategory')}
                    entries={dashboard.expensesByCategory}
                    color={EXPENSE_COLOR}
                    currency={currency}
                    emptyLabel={t('charts.noData')}
                  />
                )
              case 'expenseAccounts':
                return (
                  <RankedBarChart
                    key={key}
                    title={t('dashboard.expenseAccounts')}
                    entries={dashboard.expenseAccounts}
                    color={EXPENSE_COLOR}
                    currency={currency}
                    emptyLabel={t('charts.noData')}
                    nullLabel={t('dashboard.noAccount')}
                  />
                )
              default:
                return (
                  <RankedBarChart
                    key={key}
                    title={t('dashboard.revenueAccounts')}
                    entries={dashboard.revenueAccounts}
                    color={REVENUE_COLOR}
                    currency={currency}
                    emptyLabel={t('charts.noData')}
                    nullLabel={t('dashboard.noAccount')}
                  />
                )
            }
          })}
        </div>
      )}

        </div>

        <aside className="hidden min-w-0 space-y-6 xl:block">
          <DraftsNotice />
          <WealthSummary />
          {showsAccounts && <AccountTiles dashboard={dashboard} stacked />}
          <LatestTransactions />
        </aside>
      </div>

      {mainSections.length === 0 && !showsAccounts && !shown('summary') && (
        <Card>
          <CardContent className="space-y-2 pt-4 sm:pt-5 text-sm text-muted-foreground">
            <p>{t('dashboard.nothingShown')}</p>
            <Link to="/preferences?tab=dashboard" className="font-medium text-primary hover:underline">
              {t('dashboard.customize')}
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Phones have no header: what the Home shows is chosen from here. */}
      <div className="flex justify-center md:hidden">
        <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => navigate('/preferences?tab=dashboard')}>
          <SlidersHorizontal className="mr-2 h-4 w-4" />
          {t('dashboard.customize')}
        </Button>
      </div>
    </div>
  )
}

import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useWealth } from '@/hooks/use-wealth'
import { formatMoney, formatPercent } from '@/lib/utils'
import type { WealthGroup } from '@/types/wealth'
import { GROUP_COLOR, share } from '@/lib/wealth'

/** The three groups side by side, each as wide as its share of the net worth. */
export function WealthBar({ groups, total }: { groups: WealthGroup[]; total: string }) {
  return (
    <div className="flex h-3 gap-[3px] overflow-hidden rounded-full bg-muted" aria-hidden>
      {groups.map((group) => {
        const width = share(group.total, total)
        return width > 0 ? <div key={group.key} style={{ width: `${width * 100}%`, background: GROUP_COLOR[group.key] }} /> : null
      })}
    </div>
  )
}

/** The three groups of the net worth in a few lines, leading to Patrimonio: the Home's side column. */
export default function WealthSummary() {
  const { t } = useTranslation()
  const { data: wealth } = useWealth()
  if (!wealth) return null

  return (
    <section>
      <div className="flex items-baseline justify-between gap-3 px-1 pb-2">
        <h2 className="section-title text-[1.0625rem]">{t('wealth.title')}</h2>
        <Link to="/wealth" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          {t('dashboard.accountsAll')}
        </Link>
      </div>
      <div className="list-group space-y-3.5 p-4">
        <WealthBar groups={wealth.groups} total={wealth.total} />
        {wealth.groups.map((group) => (
          <div key={group.key} className="flex items-center gap-2.5 text-[0.9375rem]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: GROUP_COLOR[group.key] }} aria-hidden />
            <span className="flex-1 font-medium">{t(`wealth.group_${group.key}`)}</span>
            <span className="text-[0.8125rem] text-muted-foreground">{formatPercent(share(group.total, wealth.total) * 100, 0)}</span>
            <span className="w-28 text-right font-semibold tabular-nums">{formatMoney(group.total, wealth.currencySymbol)}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

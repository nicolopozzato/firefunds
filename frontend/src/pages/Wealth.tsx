import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import PageHeader from '@/components/PageHeader'
import Hero from '@/components/Hero'
import LoadFailed from '@/components/LoadFailed'
import { MobileListCard, MobileListRow, MobileListSection, MobileListSkeleton } from '@/components/MobileList'
import { WealthSectionTabs } from '@/components/layout/SectionTabs'
import { WealthBar } from '@/components/WealthSummary'
import { GROUP_COLOR, share } from '@/lib/wealth'
import { useWealth } from '@/hooks/use-wealth'
import { formatMoney, formatPercent } from '@/lib/utils'
import type { WealthGroup, WealthItem } from '@/types/wealth'

function itemSubtitle(item: WealthItem, t: (key: string) => string): string | undefined {
  if (item.kind === null) return item.type === 'instrument' ? t('wealth.noClass') : undefined
  return item.type === 'account' ? t(`accountsCommon.assetKind_${item.kind}`) : t(`instrumentClass.${item.kind}`)
}

function GroupSection({ group, total, currency }: { group: WealthGroup; total: string; currency: string | null }) {
  const { t } = useTranslation()
  const navigate = useNavigate()

  return (
    <MobileListSection
      title={
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: GROUP_COLOR[group.key] }} aria-hidden />
          {t(`wealth.group_${group.key}`)}
          <span className="font-normal text-muted-foreground">{formatPercent(share(group.total, total) * 100, 0)}</span>
        </span>
      }
      total={formatMoney(group.total, currency)}
    >
      {group.items.length === 0 ? (
        <p className="list-group px-4 py-3.5 text-sm text-muted-foreground">{t(`wealth.empty_${group.key}`)}</p>
      ) : (
        <MobileListCard>
          {group.items.map((item) => (
            <MobileListRow
              key={`${item.type}-${item.id}`}
              title={item.name}
              subtitle={itemSubtitle(item, t)}
              value={formatMoney(item.value, currency)}
              onClick={() => navigate(item.type === 'account' ? `/accounts/asset/${item.id}` : `/investments/instruments/${item.id}`)}
            />
          ))}
        </MobileListCard>
      )}
    </MobileListSection>
  )
}

/** The net worth today, split by what the money is for: to spend, set aside, invested. */
export default function Wealth() {
  const { t } = useTranslation()
  const { data: wealth, isLoading, error, refetch } = useWealth()

  const header = (
    <>
      <PageHeader title={t('wealth.title')} />
      <WealthSectionTabs />
    </>
  )

  if (!wealth && error) {
    return <LoadFailed error={error} onRetry={() => void refetch()} />
  }

  return (
    <div className="space-y-5 md:space-y-6">
      {header}
      {isLoading || !wealth ? (
        <MobileListSkeleton />
      ) : (
        <>
          <Hero label={t('wealth.today')} value={formatMoney(wealth.total, wealth.currencySymbol)}>
            <WealthBar groups={wealth.groups} total={wealth.total} />
            <p className="mt-2 text-[13px] text-muted-foreground">{t('wealth.explain')}</p>
          </Hero>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3 md:items-start">
            {wealth.groups.map((group) => (
              <GroupSection key={group.key} group={group} total={wealth.total} currency={wealth.currencySymbol} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}

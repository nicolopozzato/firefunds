import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { MobileListCard, MobileListRow, MobileListSection } from '@/components/MobileList'
import { useInvestmentPortfolio } from '@/hooks/use-investments'
import { cn, formatMoney, formatPercent, moneyColorClass, numberFormatter } from '@/lib/utils'

function units(quantity: string): string {
  return numberFormatter({ maximumFractionDigits: 6 }).format(Number(quantity))
}

/**
 * What the user holds of an instrument today, every account together, then
 * account by account: units, value, gain since bought, tax if sold today.
 * Nothing when none is held.
 */
export default function InstrumentHoldings({ instrumentId }: { instrumentId: string }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data: portfolio } = useInvestmentPortfolio()
  const position = portfolio?.positions.find((candidate) => candidate.instrumentId === instrumentId)

  if (!portfolio || !position || Number(position.quantity) === 0) return null
  const currency = portfolio.currencySymbol

  return (
    <MobileListSection title={t('instrumentHoldings.title')}>
      <div className="space-y-2">
      <div className="list-group grid grid-cols-2 gap-x-4 gap-y-3 p-4 sm:grid-cols-4">
        <div>
          <p className="stat-label">{t('instrumentHoldings.units')}</p>
          <p className="figure-sm">{units(position.quantity)}</p>
        </div>
        <div>
          <p className="stat-label">{t('instrumentHoldings.value')}</p>
          <p className="figure-sm">{position.currentValue !== null ? formatMoney(position.currentValue, currency) : '—'}</p>
        </div>
        <div>
          <p className="stat-label">{t('instrumentHoldings.gain')}</p>
          <p className={cn('figure-sm', moneyColorClass(position.gainAmount ?? 0))}>
            {position.gainAmount !== null ? formatMoney(position.gainAmount, currency) : '—'}
            {position.gainPercent !== null && <span className="ml-1 text-sm font-medium">({formatPercent(position.gainPercent, 1)})</span>}
          </p>
        </div>
        <div>
          <p className="stat-label">{t('instrumentHoldings.tax')}</p>
          <p className="figure-sm">{position.estimatedTax !== null ? formatMoney(position.estimatedTax, currency) : '—'}</p>
        </div>
      </div>
      {position.accounts.length > 0 && (
        <MobileListCard>
          {position.accounts.map((account) => (
            <MobileListRow
              key={account.accountId}
              title={account.accountName}
              subtitle={t('instrumentHoldings.unitsOf', { units: units(account.quantity) })}
              value={account.currentValue !== null ? formatMoney(account.currentValue, currency) : '—'}
              onClick={() => navigate(`/accounts/asset/${account.accountId}`)}
            />
          ))}
        </MobileListCard>
      )}
      </div>
    </MobileListSection>
  )
}

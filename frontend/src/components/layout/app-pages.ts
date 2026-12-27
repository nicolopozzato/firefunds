import { useTranslation } from 'react-i18next'
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Banknote,
  BarChart3,
  CalendarClock,
  FileUp,
  Home,
  Hourglass,
  Inbox,
  Landmark,
  Layers,
  LineChart,
  ListOrdered,
  PieChart,
  Repeat,
  Settings,
  ShoppingCart,
  Smartphone,
  Tag,
  Tags,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export interface AppPage {
  name: string
  href: string
  icon: LucideIcon
  /** The section it belongs to, beside a name that alone says little ("Tutte", "Uscite"). */
  section?: string
}

/** Every page a user goes to, in the sidebar's order: what the command palette offers under "Go to". */
export function useAppPages(): AppPage[] {
  const { t } = useTranslation()
  const transactions = t('navigation.transactions')
  const wealth = t('navigation.wealth')
  const reports = t('navigation.reports')
  return [
    { name: t('navigation.dashboard'), href: '/dashboard', icon: Home },
    { name: t('navigation.allTransactions'), href: '/transactions', icon: ListOrdered, section: transactions },
    { name: t('navigation.withdrawalTransactions'), href: '/transactions/withdrawal', icon: ArrowUpCircle, section: transactions },
    { name: t('navigation.depositTransactions'), href: '/transactions/deposit', icon: ArrowDownCircle, section: transactions },
    { name: t('navigation.transferTransactions'), href: '/transactions/transfers', icon: Repeat, section: transactions },
    { name: t('navigation.investmentTransactions'), href: '/transactions/investments', icon: LineChart, section: transactions },
    { name: t('navigation.drafts'), href: '/transactions/drafts', icon: Inbox, section: transactions },
    { name: t('navigation.recurringTransactions'), href: '/transactions/recurring', icon: CalendarClock },
    { name: t('navigation.categories'), href: '/categories', icon: Tag },
    { name: t('navigation.tags'), href: '/tags', icon: Tags },
    { name: t('navigation.expenseAccounts'), href: '/accounts/expense', icon: ShoppingCart },
    { name: t('navigation.revenueAccounts'), href: '/accounts/revenue', icon: Banknote },
    { name: t('navigation.importCsv'), href: '/transactions/import', icon: FileUp },
    { name: t('sources.title'), href: '/sources', icon: Smartphone },
    { name: t('navigation.wealthOverview'), href: '/wealth', icon: PieChart, section: wealth },
    { name: t('navigation.wealthAccounts'), href: '/accounts/asset', icon: Wallet, section: wealth },
    { name: t('navigation.investments'), href: '/investments/overview', icon: TrendingUp, section: wealth },
    { name: t('navigation.investmentInstruments'), href: '/investments/instruments', icon: Layers, section: wealth },
    { name: t('navigation.incomeExpensesReport'), href: '/reports/income-expenses', icon: BarChart3, section: reports },
    { name: t('navigation.netWorthReport'), href: '/reports/net-worth', icon: Landmark, section: reports },
    { name: t('navigation.cashFlowReport'), href: '/reports/cash-flow', icon: Hourglass, section: reports },
    { name: t('navigation.settings'), href: '/preferences', icon: Settings },
  ]
}

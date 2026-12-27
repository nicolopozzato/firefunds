export type WealthGroupKey = 'spend' | 'setAside' | 'invested'

export interface WealthItem {
  type: 'account' | 'instrument'
  id: string
  name: string
  /** In the user's currency. */
  value: string
  /** An account's kind (checking, investment, deposit) or an instrument's class; null when not said. */
  kind: string | null
}

export interface WealthGroup {
  key: WealthGroupKey
  total: string
  /** Largest first. */
  items: WealthItem[]
}

/** The net worth on a day, split by what the money is for (GET /api/wealth). */
export interface Wealth {
  on: string
  currencySymbol: string | null
  total: string
  /** Always the three, in this order. */
  groups: WealthGroup[]
}

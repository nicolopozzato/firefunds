import type { WealthGroupKey } from '@/types/wealth'

/** Each group's colour, the same in the bar and beside its title. */
export const GROUP_COLOR: Record<WealthGroupKey, string> = {
  spend: 'hsl(var(--series-1))',
  setAside: 'hsl(var(--series-3))',
  invested: 'hsl(var(--series-2))',
}

export function share(part: string, total: string): number {
  const whole = Number(total)
  return whole > 0 ? Math.max(Number(part), 0) / whole : 0
}

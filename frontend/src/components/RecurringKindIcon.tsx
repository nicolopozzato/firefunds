import KindChip from '@/components/KindChip'
import type { RecurringKind } from '@/types/recurring'

const KIND = { withdrawal: 'out', deposit: 'in', transfer: 'transfer', purchase: 'invest' } as const

/** A recurring transaction's kind, as the transaction lists show it. */
export default function RecurringKindIcon({ kind, size = 'md' }: { kind: RecurringKind; size?: 'sm' | 'md' }) {
  return <KindChip kind={KIND[kind]} size={size} />
}

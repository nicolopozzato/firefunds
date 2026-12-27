import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { CalendarClock, Copy, Maximize2, MoreHorizontal, Pencil, Trash2, X, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import ConfirmDialog from '@/components/ConfirmDialog'
import LoadFailed from '@/components/LoadFailed'
import { TradeFields, TradeSummary, TransactionFields, TransactionSummary } from '@/components/TransactionDetailParts'
import { useDeleteTransaction, useTransaction } from '@/hooks/use-transactions'
import { useDeleteInvestmentTransaction, useInvestmentTransaction } from '@/hooks/use-investment-transactions'
import { useDetailPanel, type DetailRef } from '@/hooks/use-detail-panel'
import { handleApiError } from '@/lib/error-handler'
import { isTyping } from '@/lib/keyboard'

interface ListWithDetailProps {
  /** The rows of the list in the order shown: ↑ and ↓ move through them. */
  items: DetailRef[]
  children: ReactNode
}

/**
 * A list of transactions with, on larger screens, the detail of the row
 * opened in a panel over the page from the right (useDetailPanel); the
 * list stays as it is under it. ↑ and ↓ open the row above or below, Esc or
 * the X close it.
 */
export default function ListWithDetail({ items, children }: ListWithDetailProps) {
  const { t } = useTranslation()
  const { current, open, close } = useDetailPanel()

  const index = current ? items.findIndex((item) => item.kind === current.kind && item.id === current.id) : -1

  useEffect(() => {
    if (!current) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return
      if (document.querySelector('[role="dialog"][data-state="open"], [role="menu"][data-state="open"]')) return
      if (event.key === 'Escape') {
        close()
        return
      }
      const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
      if (!step || index < 0) return
      const next = items[index + step]
      if (!next) return
      event.preventDefault()
      open(next)
      document.querySelector(`[data-detail-id="${next.kind}:${next.id}"]`)?.scrollIntoView({ block: 'nearest' })
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [current, index, items, open, close])

  // After a delete: the next row, else the one before, else nothing.
  const afterDelete = () => {
    const next = index >= 0 ? items[index + 1] ?? items[index - 1] : undefined
    if (next) open(next)
    else close()
  }

  return (
    <>
      {children}
      {/* Over the page from the right, the list left as it is under it. In a portal: the page fades in
          with a transform, which would hold a fixed panel inside it. */}
      {current &&
        createPortal(
          <aside
            aria-label={t('detailPanel.title')}
            className="fixed inset-y-0 right-0 z-40 w-[26rem] max-w-[calc(100vw-4rem)] overflow-y-auto border-l bg-card shadow-2xl animate-in slide-in-from-right duration-200 motion-reduce:animate-none"
          >
            {current.kind === 'cash' ? (
              <CashDetail key={current.id} id={current.id} onClose={close} onDeleted={afterDelete} />
            ) : (
              <TradeDetail key={current.id} id={current.id} onClose={close} onDeleted={afterDelete} />
            )}
          </aside>,
          document.body
        )}
    </>
  )
}

interface PanelAction {
  label: string
  icon: LucideIcon
  onClick: () => void
  destructive?: boolean
}

/** The panel's frame: title, edit, the other actions behind "⋯", close; the detail; the keys. */
function PanelFrame({ title, onEdit, actions, onClose, children }: { title: string; onEdit?: () => void; actions: PanelAction[]; onClose: () => void; children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-5 p-5">
      <div className="flex items-start gap-2">
        <h2 className="section-title min-w-0 flex-1 break-words pt-1">{title}</h2>
        {onEdit && (
          <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={onEdit}>
            <Pencil className="h-4 w-4" />
            {t('common.edit')}
          </Button>
        )}
        {actions.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label={t('common.moreActions')}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {actions.map((action, i) => (
                <div key={action.label}>
                  {action.destructive && i > 0 && <DropdownMenuSeparator />}
                  <DropdownMenuItem onClick={action.onClick} className={action.destructive ? 'text-destructive focus:text-destructive' : undefined}>
                    <action.icon className="mr-2 h-4 w-4" />
                    {action.label}
                  </DropdownMenuItem>
                </div>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label={t('common.close')} onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      {children}
      <p className="text-xs text-muted-foreground">{t('detailPanel.keys')}</p>
    </div>
  )
}

function PanelLoading({ onClose, error, onRetry }: { onClose: () => void; error?: unknown; onRetry: () => void }) {
  return (
    <PanelFrame title="" actions={[]} onClose={onClose}>
      {error ? (
        <LoadFailed error={error} onRetry={onRetry} canGoBack={false} />
      ) : (
        <div className="space-y-5">
          <Skeleton className="h-12 w-12 rounded-2xl" />
          <Skeleton className="h-11 w-48" />
          <Skeleton className="h-28 w-full rounded-[20px]" />
        </div>
      )}
    </PanelFrame>
  )
}

function CashDetail({ id, onClose, onDeleted }: { id: string; onClose: () => void; onDeleted: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data: transaction, error, refetch } = useTransaction(id)
  const remove = useDeleteTransaction()
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (!transaction) return <PanelLoading onClose={onClose} error={error} onRetry={() => void refetch()} />

  const handleDelete = async () => {
    try {
      await remove.mutateAsync(transaction.id)
      setConfirmDelete(false)
      onDeleted()
    } catch (err) {
      toast.error(handleApiError(err))
    }
  }

  return (
    <PanelFrame
      title={transaction.description ?? t('transactionDetail.noDescription')}
      onEdit={() => navigate(`/transactions/${transaction.id}/edit`)}
      onClose={onClose}
      actions={[
        { label: t('detailPanel.openPage'), icon: Maximize2, onClick: () => navigate(`/transactions/${transaction.id}`) },
        { label: t('transactionsCommon.clone'), icon: Copy, onClick: () => navigate(`/transactions/new?cloneFrom=${transaction.id}`) },
        ...(transaction.recurringId
          ? []
          : [{ label: t('recurring.makeRecurring'), icon: CalendarClock, onClick: () => navigate(`/transactions/recurring/new?fromTransaction=${transaction.id}`) }]),
        { label: t('common.delete'), icon: Trash2, destructive: true, onClick: () => setConfirmDelete(true) },
      ]}
    >
      <TransactionSummary transaction={transaction} />
      <TransactionFields transaction={transaction} />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t('transactionsCommon.deleteConfirmTitle')}
        description={t('transactionsCommon.deleteConfirmDescription')}
        onConfirm={handleDelete}
        pending={remove.isPending}
      />
    </PanelFrame>
  )
}

const tradesPath = '/transactions/investments'

function TradeDetail({ id, onClose, onDeleted }: { id: string; onClose: () => void; onDeleted: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data: trade, error, refetch } = useInvestmentTransaction(id)
  const remove = useDeleteInvestmentTransaction()
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (!trade) return <PanelLoading onClose={onClose} error={error} onRetry={() => void refetch()} />

  const handleDelete = async () => {
    try {
      await remove.mutateAsync(trade.id)
      setConfirmDelete(false)
      onDeleted()
    } catch (err) {
      toast.error(handleApiError(err))
    }
  }

  return (
    <PanelFrame
      title={trade.description ?? trade.instrumentName}
      onEdit={() => navigate(`${tradesPath}/${trade.id}/edit`)}
      onClose={onClose}
      actions={[
        { label: t('detailPanel.openPage'), icon: Maximize2, onClick: () => navigate(`${tradesPath}/${trade.id}`) },
        { label: t('transactionsCommon.clone'), icon: Copy, onClick: () => navigate(`${tradesPath}/new?cloneFrom=${trade.id}`) },
        ...(trade.type === 'buy' && !trade.recurringId
          ? [{ label: t('recurring.makePlan'), icon: CalendarClock, onClick: () => navigate(`/transactions/recurring/new?kind=purchase&fromTrade=${trade.id}`) }]
          : []),
        { label: t('common.delete'), icon: Trash2, destructive: true, onClick: () => setConfirmDelete(true) },
      ]}
    >
      <TradeSummary trade={trade} />
      <TradeFields trade={trade} />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t('investmentTransactions.deleteConfirmTitle')}
        description={t('investmentTransactions.deleteConfirmDescription')}
        onConfirm={handleDelete}
        pending={remove.isPending}
      />
    </PanelFrame>
  )
}

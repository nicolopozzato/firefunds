import { useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { MoreHorizontal, Pencil, Trash2, GripVertical, Wallet, LineChart, ShoppingCart, Banknote, PiggyBank } from 'lucide-react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { restrictToVerticalAxis } from '@dnd-kit/modifiers'
import { CSS } from '@dnd-kit/utilities'
import PageHeader from '@/components/PageHeader'
import { WealthSectionTabs } from '@/components/layout/SectionTabs'
import FilterBar from '@/components/FilterBar'
import PillGroup from '@/components/ui/pill-group'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import DateWithTime from '@/components/DateWithTime'
import Pagination from '@/components/Pagination'
import TableSkeleton from '@/components/TableSkeleton'
import { useAccounts, useHasAnyAccount, useMoveAccount } from '@/hooks/use-accounts'
import DeleteAccountDialog from '@/components/DeleteAccountDialog'
import { cn, formatDateTime, formatIban, formatMoney, totalAccountValue } from '@/lib/utils'
import type { Account, AccountStatusFilter, AccountType, AssetAccountKind, MoveAccountTarget } from '@/types/account'
import { format } from 'date-fns'
import EmptyValue from '@/components/EmptyValue'
import AfterTaxTooltip from '@/components/AfterTaxTooltip'
import { handleApiError } from '@/lib/error-handler'
import { MobileListCard, MobileListRow, MobileListSection, MobileListSkeleton } from '@/components/MobileList'
import { useIsMobile } from '@/hooks/use-media-query'
import { useKeepPageInRange, useListPage } from '@/hooks/use-list-page'
import EmptyState from '@/components/EmptyState'
import LoadFailed from '@/components/LoadFailed'

type KindFilter = AssetAccountKind | 'all'

const STATUS_FILTERS: AccountStatusFilter[] = ['all', 'active', 'inactive']
const KIND_FILTERS: KindFilter[] = ['all', 'checking', 'deposit', 'investment']
/** Phones: the asset accounts grouped by kind, in this order. */
const ASSET_GROUPS: AssetAccountKind[] = ['checking', 'deposit', 'investment']
/** Inactive (closed) accounts are hidden unless asked for. */
const DEFAULT_STATUS: AccountStatusFilter = 'active'

/** Phones: an account as a list row; edit and delete are on its page, the order is changed on a larger screen. */
function AccountListRow({ account, onClick }: { account: Account; onClick: () => void }) {
  const { t } = useTranslation()
  const Icon =
    account.type === 'expense' ? ShoppingCart : account.type === 'revenue' ? Banknote : account.assetKind === 'investment' ? LineChart : account.assetKind === 'deposit' ? PiggyBank : Wallet
  const icon = (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-muted text-muted-foreground">
      <Icon className="h-5 w-5" />
    </span>
  )
  // The kind is the group's title on phones; only what the group doesn't say is left.
  const subtitle = [
    !account.isActive ? t('accountsCommon.inactive') : null,
    account.lastActivityAt ? formatDateTime(account.lastActivityAt) : null,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <MobileListRow
      onClick={onClick}
      leading={icon}
      title={account.name}
      subtitle={subtitle || undefined}
      value={formatMoney(totalAccountValue(account), account.currencySymbol)}
      valueClassName={Number(totalAccountValue(account)) < 0 ? 'text-negative' : undefined}
    />
  )
}

function pick<T extends string>(value: string | null, allowed: T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback
}

interface AccountCellsProps {
  account: Account
  isAsset: boolean
  onEdit: () => void
  onDelete: () => void
}

/** The cells of one account's row, shared by the plain and the draggable row. */
function AccountCells({ account, isAsset, onEdit, onDelete }: AccountCellsProps) {
  const { t } = useTranslation()

  return (
    <>
      <TableCell className={cn('font-medium', isAsset && 'pl-1')}>{account.name}</TableCell>
      <TableCell className={cn('text-right font-medium tabular-nums', Number(totalAccountValue(account)) < 0 && 'text-negative')}>
        <AfterTaxTooltip
          variant="value"
          amount={totalAccountValue(account)}
          estimatedTax={account.estimatedTax}
          currencySymbol={account.currencySymbol}
        >
          {formatMoney(totalAccountValue(account), account.currencySymbol)}
        </AfterTaxTooltip>
      </TableCell>
      <TableCell className="hidden tabular-nums text-muted-foreground xl:table-cell">
        {account.iban ? formatIban(account.iban) : <EmptyValue />}
      </TableCell>
      {isAsset && (
        <TableCell className="text-muted-foreground">
          {account.assetKind ? t(`accountsCommon.assetKind_${account.assetKind}`) : <EmptyValue />}
        </TableCell>
      )}
      <TableCell>
        <Badge variant={account.isActive ? 'success' : 'secondary'}>
          {account.isActive ? t('common.yes') : t('common.no')}
        </Badge>
      </TableCell>
      <TableCell className="text-muted-foreground">
        {account.lastActivityAt ? <DateWithTime date={account.lastActivityAt} /> : <EmptyValue />}
      </TableCell>
      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={t('common.moreActions')}>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onEdit}>
              <Pencil className="mr-2 h-4 w-4" />
              {t('common.edit')}
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={onDelete}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              {t('common.delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </>
  )
}

/** A row the user can drag by its handle (keyboard too: focus the handle, Space, arrows, Space). */
function SortableAccountRow({ id, onClick, children }: { id: string; onClick: () => void; children: ReactNode }) {
  const { t } = useTranslation()
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id })

  return (
    <TableRow
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('group cursor-pointer', isDragging && 'relative z-10 bg-background shadow-lg')}
      onClick={onClick}
    >
      <TableCell className="w-0 pl-2 pr-0 [&_button:has(>svg:only-child)]:w-5" onClick={(e) => e.stopPropagation()}>
        <button
          ref={setActivatorNodeRef}
          type="button"
          {...attributes}
          {...listeners}
          aria-label={t('accountsCommon.dragToReorder')}
          title={t('accountsCommon.dragToReorder')}
          className="flex h-8 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground/40 transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing group-hover:text-muted-foreground"
        >
          <GripVertical className="h-4 w-4" />
        </button>
      </TableCell>
      {children}
    </TableRow>
  )
}

interface AccountsTableProps {
  type: AccountType
  title: string
  description: string
  emptyTitle: string
  emptyDescription: string
}

export default function AccountsTable({
  type,
  title,
  description,
  emptyTitle,
  emptyDescription,
}: AccountsTableProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const isAsset = type === 'asset'
  // Kept in the URL, so coming back to the list (or sharing the link) keeps the filters.
  const status = pick(searchParams.get('status'), STATUS_FILTERS, DEFAULT_STATUS)
  const kind: KindFilter = isAsset ? pick(searchParams.get('kind'), KIND_FILTERS, 'all') : 'all'
  const isFiltered = status !== 'all' || kind !== 'all'
  // A list of accounts shows where they stand today: it doesn't follow the period.
  const balanceDay = format(new Date(), 'yyyy-MM-dd')
  const { page, setPage } = useListPage([status, kind])
  const { data, isLoading, isPlaceholderData, error, refetch } = useAccounts(
    type,
    page,
    {
      status,
      kind: kind === 'all' ? undefined : kind,
    },
    balanceDay
  )
  const loadError = data ? null : error
  const balanceHeading = t('accountsCommon.balanceOn', { date: formatDateTime(balanceDay) })
  useKeepPageInRange(page, setPage, isPlaceholderData ? undefined : data)
  const isMobile = useIsMobile()
  const moveAccount = useMoveAccount()
  // The order just dropped, shown until the list comes back from the server in that order.
  const [droppedOrder, setDroppedOrder] = useState<{ items: Account[]; of: typeof data } | null>(null)
  const accounts = droppedOrder && droppedOrder.of === data ? droppedOrder.items : data?.items
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const isEmpty = !isLoading && (!accounts || accounts.length === 0)
  // Only asked when the filtered list is empty: no account at all means inviting to add the first one.
  const { data: hasAnyAccount, isLoading: isCheckingAny } = useHasAnyAccount(type, isEmpty && isFiltered)
  const showFilteredEmpty = isEmpty && isFiltered && hasAnyAccount === true
  const [accountToDelete, setAccountToDelete] = useState<Account | null>(null)

  const basePath = `/accounts/${type}`

  /** Sent as "after/before this neighbour", so it works on a filtered or paginated list too. */
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!accounts || !over || active.id === over.id) return
    const from = accounts.findIndex((account) => account.id === active.id)
    const to = accounts.findIndex((account) => account.id === over.id)
    const reordered = arrayMove(accounts, from, to)
    const target: MoveAccountTarget = to > 0 ? { afterId: reordered[to - 1].id } : { beforeId: reordered[1].id }

    setDroppedOrder({ items: reordered, of: data })
    moveAccount.mutate(
      { id: String(active.id), target },
      {
        onError: (error) => {
          setDroppedOrder(null)
          toast.error(handleApiError(error))
        },
      }
    )
  }

  const setFilter = (key: 'status' | 'kind', value: string, defaultValue: string) => {
    const next = new URLSearchParams(searchParams)
    if (value === defaultValue) next.delete(key)
    else next.set(key, value)
    // The page goes back to the first through useListPage.
    setSearchParams(next, { replace: true })
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <PageHeader
        title={title}
        description={description}
      />
      {isAsset && <WealthSectionTabs />}

      <FilterBar
        end={
          <PillGroup
            label={t('accountsCommon.filterStatus')}
            options={STATUS_FILTERS.map((value) => ({
              value,
              label: t(value === 'all' ? 'accountsCommon.filterAll' : `accountsCommon.status_${value}`),
            }))}
            value={status}
            onChange={(value) => setFilter('status', value, DEFAULT_STATUS)}
          />
        }
      >
        {isAsset && !isMobile && (
          <PillGroup
            label={t('accountsCommon.assetKind')}
            options={KIND_FILTERS.map((value) => ({
              value,
              label: t(value === 'all' ? 'accountsCommon.filterAll' : `accountsCommon.kindFilter_${value}`),
            }))}
            value={kind}
            onChange={(value) => setFilter('kind', value, 'all')}
          />
        )}
      </FilterBar>

      {loadError ? (
        <LoadFailed error={loadError} onRetry={() => void refetch()} canGoBack={false} />
      ) : isMobile ? (
        isLoading || (isEmpty && isFiltered && isCheckingAny) ? (
          <MobileListSkeleton rows={4} />
        ) : !accounts || accounts.length === 0 ? (
          <MobileListCard>
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              {showFilteredEmpty ? t('accountsCommon.noFilteredTitle') : emptyTitle}
            </p>
          </MobileListCard>
        ) : (
          <div className="space-y-4">
            {(isAsset ? ASSET_GROUPS : [null]).map((group) => {
              const rows = group === null ? accounts : accounts.filter((account) => (account.assetKind ?? 'checking') === group)
              if (rows.length === 0) return null
              const list = rows.map((account) => <AccountListRow key={account.id} account={account} onClick={() => navigate(`${basePath}/${account.id}`)} />)
              return group === null ? (
                <MobileListCard key="all">{list}</MobileListCard>
              ) : (
                <MobileListSection key={group} title={t(`accountsCommon.kindFilter_${group}`)}>
                  {list}
                </MobileListSection>
              )
            })}
            {data && data.total > data.pageSize && (
              <MobileListCard>
                <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={setPage} />
              </MobileListCard>
            )}
          </div>
        )
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0 sm:p-0">
            {isLoading || (isEmpty && isFiltered && isCheckingAny) ? (
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow>
                    {isAsset && <TableHead className="w-8 pl-2 pr-0" />}
                    <TableHead className={cn(isAsset && 'pl-1')}>{t('accountsCommon.name')}</TableHead>
                    <TableHead className="w-40 text-right">{balanceHeading}</TableHead>
                    <TableHead className="hidden w-[17rem] xl:table-cell">{t('accountsCommon.iban')}</TableHead>
                    {isAsset && <TableHead className="w-32">{t('accountsCommon.assetKind')}</TableHead>}
                    <TableHead className="w-20">{t('accountsCommon.active')}</TableHead>
                    <TableHead className="w-32">{t('accountsCommon.lastActivity')}</TableHead>
                    <TableHead className="w-16"><span className="sr-only">{t('accountsCommon.actions')}</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableSkeleton
                  columns={[
                    ...(isAsset ? [{ cellClassName: 'pl-2 pr-0', skeletonClassName: 'h-4 w-5' }] : []),
                    { cellClassName: cn(isAsset && 'pl-1'), skeletonClassName: 'w-40' },
                    { cellClassName: 'text-right', skeletonClassName: 'ml-auto w-20' },
                    { cellClassName: 'hidden xl:table-cell', skeletonClassName: 'w-28' },
                    ...(isAsset ? [{ skeletonClassName: 'w-24' }] : []),
                    { skeletonClassName: 'h-5 w-14 rounded-full' },
                    { skeletonClassName: 'w-28' },
                    { cellClassName: 'text-right', skeletonClassName: 'ml-auto h-8 w-8 rounded-full' },
                  ]}
                />
              </Table>
            ) : showFilteredEmpty ? (
              <EmptyState title={t('accountsCommon.noFilteredTitle')} description={t('accountsCommon.noFilteredDescription')} />
            ) : !accounts || accounts.length === 0 ? (
              <EmptyState title={emptyTitle} description={emptyDescription} action={{ label: t('accountsCommon.add'), onClick: () => navigate(`${basePath}/new`) }} />
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                modifiers={[restrictToVerticalAxis]}
                onDragEnd={handleDragEnd}
              >
                <Table className="table-fixed">
                  <TableHeader>
                    <TableRow>
                      {isAsset && <TableHead className="w-8 pl-2 pr-0" />}
                      <TableHead className={cn(isAsset && 'pl-1')}>{t('accountsCommon.name')}</TableHead>
                      <TableHead className="w-40 text-right">{balanceHeading}</TableHead>
                      <TableHead className="hidden w-[17rem] xl:table-cell">{t('accountsCommon.iban')}</TableHead>
                      {isAsset && <TableHead className="w-32">{t('accountsCommon.assetKind')}</TableHead>}
                      <TableHead className="w-20">{t('accountsCommon.active')}</TableHead>
                      <TableHead className="w-32">{t('accountsCommon.lastActivity')}</TableHead>
                      <TableHead className="w-16"><span className="sr-only">{t('accountsCommon.actions')}</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <SortableContext
                      items={accounts.map((account) => account.id)}
                      strategy={verticalListSortingStrategy}
                      disabled={!isAsset || moveAccount.isPending}
                    >
                      {accounts.map((account) => {
                        const open = () => navigate(`${basePath}/${account.id}`)
                        const cells = (
                          <AccountCells
                            account={account}
                            isAsset={isAsset}
                            onEdit={() => navigate(`${basePath}/${account.id}/edit`)}
                            onDelete={() => setAccountToDelete(account)}
                          />
                        )

                        return isAsset ? (
                          <SortableAccountRow key={account.id} id={account.id} onClick={open}>
                            {cells}
                          </SortableAccountRow>
                        ) : (
                          <TableRow key={account.id} className="cursor-pointer" onClick={open}>
                            {cells}
                          </TableRow>
                        )
                      })}
                    </SortableContext>
                  </TableBody>
                </Table>
              </DndContext>
            )}
          </CardContent>
          {data && (
            <Pagination
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              onPageChange={setPage}
            />
          )}
        </Card>
      )}

      <DeleteAccountDialog account={accountToDelete} onClose={() => setAccountToDelete(null)} />
    </div>
  )
}

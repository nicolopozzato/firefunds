import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { ChevronDown, Play } from 'lucide-react'
import AdminTabs from '@/components/layout/AdminTabs'
import PageHeader from '@/components/PageHeader'
import Pagination from '@/components/Pagination'
import { Button } from '@/components/ui/button'
import SettingsSection from '@/components/SettingsSection'
import { useRunTask, useTaskRuns, useTasks } from '@/hooks/use-admin'
import { handleApiError } from '@/lib/error-handler'
import { describeCron, runSummary } from '@/lib/task-runs'
import { cn, formatDateTime, formatTime24h } from '@/lib/utils'
import type { DataStatus, ScheduledTask, TaskRun, TaskRunStatus } from '@/types/admin'
import { Skeleton } from '@/components/ui/skeleton'

const RUN_TONES: Record<TaskRunStatus, string> = {
  running: 'bg-info/10 text-info',
  success: 'bg-positive/10 text-positive',
  partial: 'bg-warning/10 text-warning',
  failed: 'bg-negative/10 text-negative',
  interrupted: 'bg-negative/10 text-negative',
}
const DATA_TONES: Record<DataStatus, string> = {
  ok: 'bg-positive/10 text-positive',
  stale: 'bg-warning/10 text-warning',
  missing: 'bg-negative/10 text-negative',
}
const RUNS_PER_PAGE = 10
/** Problems first, then alphabetical. */
const DATA_ORDER: Record<DataStatus, number> = { missing: 0, stale: 1, ok: 2 }

function Pill({ tone, children }: { tone: string; children: ReactNode }) {
  return <span className={cn('inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium', tone)}>{children}</span>
}

function instant(value: string): string {
  return `${formatDateTime(value)} · ${formatTime24h(value)}`
}

function RunEntry({ task, run }: { task: ScheduledTask; run: TaskRun }) {
  const { t } = useTranslation()
  const summary = runSummary(task.key, run)

  return (
    <li className="space-y-1 py-2.5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span>
          {run.repeats > 1 && run.firstStartedAt
            ? t('admin.tasks.repeated', { count: run.repeats, since: instant(run.firstStartedAt), last: formatTime24h(run.startedAt) })
            : instant(run.startedAt)}
        </span>
        <span>· {t(`admin.tasks.trigger_${run.trigger}`)}</span>
        <Pill tone={RUN_TONES[run.status]}>{t(`admin.tasks.status_${run.status}`)}</Pill>
      </div>
      {summary && <p className="text-sm">{t(`admin.tasks.summary.${summary.key}`, summary.params)}</p>}
      {run.error && <pre className="whitespace-pre-wrap break-words rounded-md bg-muted px-2 py-1.5 font-mono text-xs text-muted-foreground">{run.error}</pre>}
    </li>
  )
}

/** A task's runs, newest first, page by page: loaded only once opened. */
function RunLog({ task }: { task: ScheduledTask }) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  const [page, setPage] = useState(1)
  const { data, isLoading } = useTaskRuns(task.key, page, RUNS_PER_PAGE, isOpen)

  return (
    <details className="group" onToggle={(event) => setIsOpen(event.currentTarget.open)}>
      <summary className="flex cursor-pointer list-none items-center gap-2 py-1 text-sm font-medium [&::-webkit-details-marker]:hidden">
        {t('admin.tasks.log')}
        <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="pt-2">
        {isLoading || !data ? (
          <Skeleton className="h-24 w-full" />
        ) : data.items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('admin.tasks.noRuns')}</p>
        ) : (
          <ul className="divide-y divide-border/70">
            {data.items.map((run) => (
              <RunEntry key={run.id} task={task} run={run} />
            ))}
          </ul>
        )}
        {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPageChange={setPage} />}
      </div>
    </details>
  )
}

function TaskRow({ task, timezone }: { task: ScheduledTask; timezone: string }) {
  const { t } = useTranslation()
  const runTask = useRunTask()
  const latest = task.latestRun
  const schedule = describeCron(task.cron)
  const isRunning = runTask.isPending || latest?.status === 'running'

  const runNow = async () => {
    try {
      const overview = await runTask.mutateAsync(task.key)
      const run = overview.tasks.find((other) => other.key === task.key)?.latestRun
      if (run?.status === 'failed') toast.error(t('admin.tasks.runFailed'))
      else toast.success(t('admin.tasks.runDone'))
    } catch (error) {
      toast.error(handleApiError(error))
    }
  }

  const scheduleText =
    schedule === null
      ? task.cron
      : schedule.kind === 'every'
        ? t('admin.tasks.scheduleEvery', { count: schedule.minutes })
        : schedule.kind === 'hourly'
          ? t('admin.tasks.scheduleHourly', { minute: String(schedule.minute).padStart(2, '0') })
          : t('admin.tasks.scheduleDaily', { times: schedule.times.join(', '), timezone })

  // A row of the list: its name, state and next run; opened, what it does, when, and its log.
  return (
    <details className="group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[0.9375rem] font-medium">{t(`admin.tasks.task_${task.key}`)}</div>
          <div className="truncate text-xs text-muted-foreground">
            {t('admin.tasks.nextRun')} {instant(task.nextRunAt)}
          </div>
        </div>
        {latest && <Pill tone={RUN_TONES[latest.status]}>{t(`admin.tasks.status_${latest.status}`)}</Pill>}
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 px-4 pb-4">
        <p className="text-sm text-muted-foreground">{t(`admin.tasks.taskDescription_${task.key}`)}</p>
        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="shrink-0 text-muted-foreground">{t('admin.tasks.schedule')}</dt>
            <dd className="text-right">{scheduleText}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="shrink-0 text-muted-foreground">{t('admin.tasks.lastDone')}</dt>
            <dd className="text-right">{task.lastDoneAt ? instant(task.lastDoneAt) : t('admin.tasks.never')}</dd>
          </div>
        </dl>
        <div className="flex items-start justify-between gap-3">
          <RunLog task={task} />
          <Button variant="outline" size="sm" onClick={runNow} disabled={isRunning} className="shrink-0">
            <Play className="mr-2 h-4 w-4" />
            {isRunning ? t('admin.tasks.running') : t('admin.tasks.runNow')}
          </Button>
        </div>
      </div>
    </details>
  )
}

export default function AdminTasks() {
  const { t } = useTranslation()
  const { data: overview, isLoading } = useTasks()

  const symbols = [...(overview?.symbols ?? [])].sort((a, b) => DATA_ORDER[a.status] - DATA_ORDER[b.status] || a.symbol.localeCompare(b.symbol))
  const currencies = [...(overview?.currencies ?? [])].sort((a, b) => DATA_ORDER[a.status] - DATA_ORDER[b.status] || a.currency.localeCompare(b.currency))

  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.tasks.title')} />
      <AdminTabs />

      {isLoading || !overview ? (
        <Skeleton className="h-48 w-full rounded-xl" />
      ) : (
        <>
          <div className="list-group divide-y divide-border/70">
            {overview.tasks.map((task) => (
              <TaskRow key={task.key} task={task} timezone={overview.timezone} />
            ))}
          </div>

          <div className="grid items-start gap-6 lg:grid-cols-2">
            <SettingsSection title={t('admin.tasks.prices')} description={t('admin.tasks.pricesDescription')} contentClassName="px-0 py-0">
              {symbols.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-muted-foreground">{t('admin.tasks.noSymbols')}</p>
              ) : (
                <ul className="divide-y divide-border/70">
                  {symbols.map((row) => (
                    <li key={row.symbol} className="flex min-h-12 items-center gap-3 px-4 py-2">
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-mono text-sm">{row.symbol}</div>
                        <div className="text-xs text-muted-foreground">
                          {t('admin.tasks.latestClose')} {row.latestClose ? formatDateTime(row.latestClose) : '—'}
                        </div>
                      </div>
                      <Pill tone={DATA_TONES[row.status]}>{t(`admin.tasks.price_${row.status}`)}</Pill>
                    </li>
                  ))}
                </ul>
              )}
            </SettingsSection>

            <SettingsSection title={t('admin.tasks.rates')} description={t('admin.tasks.ratesDescription')} contentClassName="px-0 py-0">
              {currencies.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-muted-foreground">{t('admin.tasks.noCurrencies')}</p>
              ) : (
                <ul className="divide-y divide-border/70">
                  {currencies.map((row) => (
                    <li key={row.currency} className="flex min-h-12 items-center gap-3 px-4 py-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium">{row.currency}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          {t('admin.tasks.latestRate')} {row.latest ? formatDateTime(row.latest) : '—'}
                          {row.published && ` · ${t('admin.tasks.published')} ${formatDateTime(row.published)}${row.source ? ` · ${t(`exchangeRates.source_${row.source}`)}` : ''}`}
                        </div>
                      </div>
                      <Pill tone={DATA_TONES[row.status]}>{t(`admin.tasks.rate_${row.status}`)}</Pill>
                    </li>
                  ))}
                </ul>
              )}
            </SettingsSection>
          </div>
        </>
      )}
    </div>
  )
}

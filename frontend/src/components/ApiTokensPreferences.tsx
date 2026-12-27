import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import SettingsSection from '@/components/SettingsSection'
import { toast } from 'sonner'
import { Link } from 'react-router-dom'
import { Copy, Download, KeyRound, Pencil, Plus, Trash2 } from 'lucide-react'
import ApiTokenRenameDialog from '@/components/ApiTokenRenameDialog'
import ApiUsage from '@/components/ApiUsage'
import ConfirmDialog from '@/components/ConfirmDialog'
import Disclosure from '@/components/Disclosure'
import FormRow from '@/components/FormRow'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import SegmentedControl from '@/components/ui/segmented-control'
import { useApiTokens, useCreateApiToken, useRevokeApiToken } from '@/hooks/use-drafts'
import { handleApiError } from '@/lib/error-handler'
import { formatShortDate } from '@/lib/utils'
import type { ApiToken, ApiTokenScope } from '@/types/draft'

/**
 * Preferences → API: personal access tokens for other programs (a phone
 * reading the bank's notifications, a script), each with what it may do. A
 * new token is shown once, then only its first characters.
 */
export default function ApiTokensPreferences() {
  const { t } = useTranslation()
  const { data: tokens } = useApiTokens()
  const create = useCreateApiToken()
  const revoke = useRevokeApiToken()
  const [name, setName] = useState('')
  const [scope, setScope] = useState<ApiTokenScope>('drafts')
  const [made, setMade] = useState<ApiToken | null>(null)
  const [adding, setAdding] = useState(false)
  const [renaming, setRenaming] = useState<ApiToken | null>(null)
  const [revoking, setRevoking] = useState<ApiToken | null>(null)

  const submit = async () => {
    try {
      setMade(await create.mutateAsync({ name: name.trim(), scope }))
      setName('')
      setAdding(false)
    } catch (error) {
      toast.error(handleApiError(error))
    }
  }

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text)
    toast.success(t('apiTokens.copied'))
  }

  return (
    <div className="space-y-6">
      <SettingsSection title={t('apiTokens.list')} contentClassName="px-0 py-0">
        <ul className="divide-y divide-border/70">
          {(tokens ?? []).map((token) => (
            <li key={token.id} className="flex min-h-14 items-center gap-3 py-2 pl-4 pr-2">
              <KeyRound className="h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-[0.9375rem] font-medium">
                  <span className="truncate">{token.name}</span>
                  <Badge variant="outline" className="shrink-0 font-normal">
                    {t(`apiTokens.scope_${token.scope}`)}
                  </Badge>
                </div>
                <div className="truncate text-xs text-muted-foreground">
                  {token.lastUsedAt ? t('apiTokens.lastUsed', { date: formatShortDate(token.lastUsedAt) }) : t('apiTokens.neverUsed')}
                  {' · '}
                  {t('apiTokens.createdOn', { date: formatShortDate(token.createdAt) })}
                </div>
              </div>
              <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label={t('apiTokens.rename')} title={t('apiTokens.rename')} onClick={() => setRenaming(token)}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" className="text-muted-foreground" aria-label={t('apiTokens.revoke')} title={t('apiTokens.revoke')} onClick={() => setRevoking(token)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
          {tokens && tokens.length === 0 && !adding && <li className="px-4 py-3 text-sm text-muted-foreground">{t('apiTokens.none')}</li>}
          {adding ? (
            <li>
              <FormRow label={t('apiTokens.name')} htmlFor="tokenName">
                <Input id="tokenName" value={name} maxLength={100} placeholder={t('apiTokens.namePlaceholder')} autoFocus onChange={(e) => setName(e.target.value)} />
              </FormRow>
              <div className="space-y-2 border-t border-border/70 px-4 py-3">
                <SegmentedControl
                  label={t('apiTokens.scope')}
                  value={scope}
                  onChange={setScope}
                  fill
                  options={[
                    { value: 'drafts', label: t('apiTokens.scope_drafts') },
                    { value: 'full', label: t('apiTokens.scope_full') },
                  ]}
                />
                <p className="text-xs text-muted-foreground">{t(`apiTokens.scopeHint_${scope}`)}</p>
              </div>
              <div className="flex justify-end gap-2 border-t border-border/70 px-4 py-3">
                <Button variant="ghost" onClick={() => setAdding(false)}>
                  {t('common.cancel')}
                </Button>
                <Button disabled={!name.trim() || create.isPending} onClick={() => void submit()}>
                  {t('apiTokens.create')}
                </Button>
              </div>
            </li>
          ) : (
            <li>
              <button type="button" className="flex min-h-12 w-full items-center gap-3 px-4 text-left text-[0.9375rem] font-medium" onClick={() => setAdding(true)}>
                <Plus className="h-4 w-4 text-muted-foreground" />
                {t('apiTokens.new')}
              </button>
            </li>
          )}
        </ul>
      </SettingsSection>

      {made?.token && (
        <div className="space-y-2 rounded-[20px] border border-positive/40 bg-positive/5 p-4">
          <p className="text-sm font-medium">{t('apiTokens.madeTitle', { name: made.name })}</p>
          <p className="text-xs text-muted-foreground">{t('apiTokens.madeHint')}</p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded bg-muted px-2 py-1.5 font-mono text-xs select-all">{made.token}</code>
            <Button variant="outline" size="icon" aria-label={t('apiTokens.copy')} title={t('apiTokens.copy')} onClick={() => void copy(made.token!)}>
              <Copy className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <SettingsSection title={t('androidApp.title')} description={t('androidApp.description')} contentClassName="px-0 py-0">
        <div className="flex flex-wrap gap-2 px-4 py-3">
          <Button asChild>
            <a href="/downloads/firefunds.apk" download>
              <Download className="mr-2 h-4 w-4" />
              {t('androidApp.download')}
            </a>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/sources">{t('androidApp.sources')}</Link>
          </Button>
        </div>
        <Disclosure title={t('androidApp.howTo')} className="border-t border-border/70">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm">
            {['step1', 'step2', 'step3', 'step4', 'step5'].map((step) => (
              <li key={step}>{t(`androidApp.${step}`)}</li>
            ))}
          </ol>
        </Disclosure>
      </SettingsSection>

      <ApiUsage token={made?.token} />

      <ApiTokenRenameDialog token={renaming} onClose={() => setRenaming(null)} />

      <ConfirmDialog
        open={!!revoking}
        onOpenChange={(open) => !open && setRevoking(null)}
        title={t('apiTokens.revokeTitle', { name: revoking?.name })}
        description={t('apiTokens.revokeDescription')}
        confirmLabel={t('apiTokens.revoke')}
        pending={revoke.isPending}
        onConfirm={() => revoking && revoke.mutate(revoking.id, { onSuccess: () => setRevoking(null) })}
      />
    </div>
  )
}

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Download, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import SettingsSection from '@/components/SettingsSection'
import SettingRow from '@/components/SettingRow'
import { Button } from '@/components/ui/button'
import { exportApi } from '@/lib/export-api'
import { handleApiError } from '@/lib/error-handler'

/** Settings → Account: everything of the user's as one file, to keep or take elsewhere. */
export default function DataExportSettings() {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)

  const download = async () => {
    setBusy(true)
    try {
      await exportApi.everything()
    } catch (error) {
      toast.error(handleApiError(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <SettingsSection title={t('dataExport.title')}>
      <SettingRow label={t('dataExport.everything')} hint={t('dataExport.everythingHint')}>
        <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={download} disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {t('dataExport.download')}
        </Button>
      </SettingRow>
    </SettingsSection>
  )
}

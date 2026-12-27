import { Compass } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

/** An address that matches no page (a mistyped or outdated link). */
export default function NotFound() {
  const { t } = useTranslation()

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <Compass className="h-6 w-6" aria-hidden />
      </span>
      <h1 className="section-title">{t('notFound.title')}</h1>
      <p className="text-sm text-muted-foreground">{t('notFound.description')}</p>
      <Button asChild className="mt-2">
        <Link to="/dashboard">{t('notFound.back')}</Link>
      </Button>
    </div>
  )
}

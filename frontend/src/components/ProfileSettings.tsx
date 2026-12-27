import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import SettingsSection from '@/components/SettingsSection'
import DataExportSettings from '@/components/DataExportSettings'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import FormRow from '@/components/FormRow'
import { useAuth } from '@/contexts/AuthContext'
import { authApi } from '@/lib/auth-api'
import { handleApiError } from '@/lib/error-handler'

/** Settings → Account: name, email and password. */
export default function ProfileSettings() {
  const { t } = useTranslation()
  const { user, refreshUser } = useAuth()

  const [firstName, setFirstName] = useState(user?.firstName ?? '')
  const [lastName, setLastName] = useState(user?.lastName ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [emailPassword, setEmailPassword] = useState('')
  const emailChanged = email.trim().toLowerCase() !== (user?.email ?? '')
  const [profileError, setProfileError] = useState<string | null>(null)
  const [profileSuccess, setProfileSuccess] = useState(false)
  const [isSavingProfile, setIsSavingProfile] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [passwordSuccess, setPasswordSuccess] = useState(false)
  const [isSavingPassword, setIsSavingPassword] = useState(false)

  const handleProfileSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setProfileError(null)
    setProfileSuccess(false)
    setIsSavingProfile(true)

    try {
      await authApi.updateProfile({
        firstName,
        lastName,
        email,
        currentPassword: emailChanged ? emailPassword : undefined,
      })
      await refreshUser()
      setEmailPassword('')
      setProfileSuccess(true)
    } catch (error) {
      setProfileError(handleApiError(error))
    } finally {
      setIsSavingProfile(false)
    }
  }

  const handlePasswordSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setPasswordError(null)
    setPasswordSuccess(false)

    if (newPassword !== confirmPassword) {
      setPasswordError(t('profile.passwordMismatch'))
      return
    }

    setIsSavingPassword(true)

    try {
      await authApi.changePassword({ currentPassword, newPassword })
      // Every session was revoked, this one included: sign straight back in.
      await authApi.login({ email: user?.email ?? '', password: newPassword })
      setPasswordSuccess(true)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (error) {
      setPasswordError(handleApiError(error))
    } finally {
      setIsSavingPassword(false)
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleProfileSubmit} className="space-y-3">
        <SettingsSection title={t('profile.personalInfo')} contentClassName="px-0 py-0">
          <div className="divide-y divide-border/70">
            <FormRow label={t('common.firstName')} htmlFor="firstName">
              <Input id="firstName" autoComplete="given-name" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </FormRow>
            <FormRow label={t('common.lastName')} htmlFor="lastName">
              <Input id="lastName" autoComplete="family-name" required value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </FormRow>
            <FormRow label={t('common.email')} htmlFor="email">
              <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </FormRow>
            {emailChanged && (
              <FormRow label={t('profile.emailPassword')} htmlFor="emailPassword">
                <Input
                  id="emailPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={emailPassword}
                  onChange={(e) => setEmailPassword(e.target.value)}
                />
              </FormRow>
            )}
          </div>
        </SettingsSection>
        {profileError && <p className="px-4 text-sm text-destructive">{profileError}</p>}
        {profileSuccess && <p className="px-4 text-sm text-positive">{t('profile.saved')}</p>}
        <div className="flex justify-end">
          <Button type="submit" disabled={isSavingProfile}>
            {t('common.save')}
          </Button>
        </div>
      </form>

      <form onSubmit={handlePasswordSubmit} className="space-y-3">
        <SettingsSection title={t('profile.changePassword')} contentClassName="px-0 py-0">
          <div className="divide-y divide-border/70">
            <FormRow label={t('profile.currentPassword')} htmlFor="currentPassword">
              <Input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </FormRow>
            <FormRow label={t('profile.newPassword')} htmlFor="newPassword">
              <Input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </FormRow>
            <FormRow label={t('profile.confirmNewPassword')} htmlFor="confirmPassword">
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </FormRow>
          </div>
        </SettingsSection>
        {passwordError && <p className="px-4 text-sm text-destructive">{passwordError}</p>}
        {passwordSuccess && <p className="px-4 text-sm text-positive">{t('profile.passwordChanged')}</p>}
        <div className="flex justify-end">
          <Button type="submit" disabled={isSavingPassword}>
            {t('profile.changePassword')}
          </Button>
        </div>
      </form>

      <DataExportSettings />
    </div>
  )
}

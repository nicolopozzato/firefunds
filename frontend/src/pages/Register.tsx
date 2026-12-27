import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import { authApi } from '@/lib/auth-api';
import { handleApiError } from '@/lib/error-handler';
import { LanguageSelector } from '@/components/LanguageSelector';
import { Button } from '@/components/ui/button';
import FormRow, { FormRowGroup } from '@/components/FormRow'
import { Input } from '@/components/ui/input';
import Logo from '@/components/Logo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function Register() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { register, isAuthenticated } = useAuth();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [registrationAllowed, setRegistrationAllowed] = useState(false);
  const [hasUsers, setHasUsers] = useState(true);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/');
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    const checkRegistration = async () => {
      try {
        const data = await authApi.checkRegistration();
        setRegistrationAllowed(data.registrationAllowed);
        setHasUsers(data.hasUsers);

        if (!data.registrationAllowed) {
          setError(t('errors.api.registration_disabled'));
        }
      } catch (err) {
        console.error('Failed to check registration status:', err);
        setError(handleApiError(err));
      } finally {
        setChecking(false);
      }
    };

    checkRegistration();
  }, [t]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validation
    if (formData.password !== formData.confirmPassword) {
      setError(t('profile.passwordMismatch'));
      return;
    }

    // Same minimum as the backend (RegisterRequest).
    if (formData.password.length < 8) {
      setError(t('errors.passwordTooShort'));
      return;
    }

    setLoading(true);

    try {
      await register({
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        password: formData.password,
      });
      navigate('/');
    } catch (err) {
      setError(handleApiError(err));
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-b-2 border-foreground" />
          <p className="mt-4 text-muted-foreground">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  if (!registrationAllowed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="absolute top-4 right-4">
          <LanguageSelector />
        </div>
        <Card className="w-full max-w-md border-0 bg-transparent shadow-none sm:border sm:bg-card">
          <CardHeader>
            <CardTitle className="page-title text-center">{t('auth.registrationDisabled')}</CardTitle>
            <CardDescription className="text-center">
              {t('auth.registrationNotAvailable')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground text-center mb-4">
              {t('auth.contactAdmin')}
            </p>
            <Link to="/login">
              <Button className="w-full">{t('auth.backToLogin')}</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="absolute top-4 right-4">
        <LanguageSelector />
      </div>
      <Card className="w-full max-w-md border-0 bg-transparent shadow-none sm:border sm:bg-card">
        <CardHeader className="space-y-1">
          <div className="flex items-center justify-center mb-4">
            <Logo className="h-12 w-12" />
          </div>
          <CardTitle className="page-title text-center">
            {hasUsers ? t('auth.createAccount') : t('auth.createAdminAccount')}
          </CardTitle>
          <CardDescription className="text-center">
            {hasUsers ? t('auth.joinFireFunds') : t('auth.adminAccountSetup')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 text-sm text-negative bg-negative/10 border border-negative/30 rounded-md">
                {error}
              </div>
            )}

            {!hasUsers && (
              <div className="p-3 text-sm text-info bg-info/10 border border-info/30 rounded-md">
                {t('auth.adminAccountInfo')}
              </div>
            )}

            <FormRowGroup>
              <FormRow label={t('common.firstName')} htmlFor="firstName" wide>
                <Input
                  id="firstName"
                  name="firstName"
                  autoComplete="given-name"
                  value={formData.firstName}
                  onChange={handleChange}
                  required
                  autoFocus
                />
              </FormRow>
              <FormRow label={t('common.lastName')} htmlFor="lastName" wide>
                <Input
                  id="lastName"
                  name="lastName"
                  autoComplete="family-name"
                  value={formData.lastName}
                  onChange={handleChange}
                  required
                />
              </FormRow>
            <FormRow label={t('common.email')} htmlFor="email" wide>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="admin@firefunds.local"
                value={formData.email}
                onChange={handleChange}
                required
                autoComplete="email"
              />
            </FormRow>
            <FormRow label={t('common.password')} htmlFor="password" wide>
              <Input
                id="password"
                name="password"
                type="password"
                value={formData.password}
                onChange={handleChange}
                required
                autoComplete="new-password"
              />
            </FormRow>
            <FormRow label={t('auth.confirmPassword')} htmlFor="confirmPassword" wide>
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                value={formData.confirmPassword}
                onChange={handleChange}
                required
                autoComplete="new-password"
              />
            </FormRow>
            </FormRowGroup>

<Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? t('auth.creatingAccount') : hasUsers ? t('auth.createAccount') : t('auth.createAdminAccount')}
            </Button>

            <div className="text-center text-sm text-muted-foreground">
              {t('auth.alreadyHaveAccount')}{' '}
              <Link to="/login" className="underline hover:text-foreground">
                {t('auth.login')}
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

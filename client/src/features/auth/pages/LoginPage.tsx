import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Eye, EyeOff, LogIn } from 'lucide-react';
import { toast } from 'sonner';
import { Logo } from '@/components/common/Logo';
import { FormField } from '@/components/forms/FormField';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { paths } from '@/routes/paths';
import { useAuth } from '../hooks/useAuth';
import { loginSchema, type LoginFormValues } from '../schemas/login.schema';

export function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const navigate = useNavigate();
  const { login } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onTouched',
  });

  const onSubmit = handleSubmit(async (data) => {
    setServerError(null);
    try {
      const user = await login(data);
      toast.success(`Welcome back, ${user.firstName}!`);
      navigate(paths.dashboard);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Invalid login credentials';
      setServerError(message);
    }
  });

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <section className="relative hidden flex-col justify-between bg-foreground p-10 text-white lg:flex">
        <Logo wordmarkClassName="text-white" />
        <div className="max-w-md">
          <h1 className="text-3xl font-semibold leading-tight text-white">
            One platform for municipal and private waste operations.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Coordinate collections, routes, fleets, workforce, customers and billing with secure,
            organization-level access for every team.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-slate-300">
            {['Municipal sanitation management', 'Private company operations', 'Real-time operational visibility'].map(
              (feature) => (
                <li key={feature} className="flex items-center gap-3">
                  <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                  {feature}
                </li>
              ),
            )}
          </ul>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>© {new Date().getFullYear()} EcoTrack</span>
          <span>Phase 02 · Authentication & Organizations</span>
        </div>
      </section>

      {/* Form panel */}
      <section className="flex items-center justify-center bg-muted px-4 py-12 sm:px-6">
        <div className="w-full max-w-sm">
          <Logo className="mb-8 justify-center lg:hidden" />
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Sign in</CardTitle>
              <CardDescription>Enter your email and password to access your EcoTrack workspace.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={onSubmit} noValidate className="space-y-4" aria-label="Sign in form">
                {serverError && (
                  <Alert variant="destructive">
                    <AlertTitle>Sign-in failed</AlertTitle>
                    <AlertDescription>{serverError}</AlertDescription>
                  </Alert>
                )}

                <FormField label="Email" error={errors.email?.message}>
                  {(field) => (
                    <Input
                      {...field}
                      type="email"
                      autoComplete="email"
                      placeholder="name@organization.com"
                      {...register('email')}
                    />
                  )}
                </FormField>

                <FormField label="Password" error={errors.password?.message}>
                  {(field) => (
                    <div className="relative">
                      <Input
                        {...field}
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        className="pr-10"
                        {...register('password')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                      >
                        {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                  )}
                </FormField>

                <Button type="submit" className="w-full" loading={isSubmitting}>
                  <LogIn />
                  Sign in
                </Button>
              </form>

              <div className="mt-6 border-t pt-4 text-center text-xs text-muted-foreground">
                <p>Registering a new municipality or company?</p>
                <Link
                  to="/register"
                  className="mt-1 inline-flex items-center gap-1 font-medium text-primary hover:underline"
                >
                  <Building2 className="size-3.5" />
                  Register organization application
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}

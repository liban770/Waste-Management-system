import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Building2, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { Logo } from '@/components/common/Logo';
import { FormField } from '@/components/forms/FormField';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { authService } from '@/services/auth.service';
import { paths } from '@/routes/paths';

const registerOrgSchema = z.object({
  firstName: z.string().trim().min(2, 'First name is required').max(100),
  lastName: z.string().trim().min(2, 'Last name is required').max(100),
  email: z.string().trim().email('Enter a valid personal/work email').max(254),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  phoneNumber: z.string().trim().max(50).optional(),
  organizationName: z.string().trim().min(3, 'Organization name must be at least 3 characters').max(200),
  organizationType: z.enum(['MUNICIPALITY', 'PRIVATE_COMPANY']),
  registrationNumber: z.string().trim().min(2, 'Registration number is required').max(100),
  taxNumber: z.string().trim().max(100).optional(),
  organizationEmail: z.string().trim().email('Enter a valid official email').max(254),
  organizationPhone: z.string().trim().min(5, 'Official phone number is required').max(50),
  city: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  address: z.string().trim().max(500).optional(),
});

type RegisterOrgFormValues = z.infer<typeof registerOrgSchema>;

export function RegisterOrganizationPage() {
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterOrgFormValues>({
    resolver: zodResolver(registerOrgSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      phoneNumber: '',
      organizationName: '',
      organizationType: 'PRIVATE_COMPANY',
      registrationNumber: '',
      taxNumber: '',
      organizationEmail: '',
      organizationPhone: '',
      city: '',
      country: '',
      address: '',
    },
  });

  const onSubmit = handleSubmit(async (data) => {
    setServerError(null);
    try {
      await authService.register(data);
      setSubmittedSuccess(true);
      toast.success('Registration application submitted successfully!');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Registration failed. Please check your details.';
      setServerError(message);
    }
  });

  if (submittedSuccess) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted px-4 py-12">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-success/10 text-success">
              <CheckCircle2 className="size-6" />
            </div>
            <CardTitle className="text-xl">Application Submitted</CardTitle>
            <CardDescription>
              Your organization registration request has been submitted for review.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              A Super Administrator will review your credentials. Once approved, your organization account will be activated and you will be able to sign in.
            </p>
            <Button asChild className="w-full">
              <Link to={paths.login}>Return to Sign In</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <Logo />
          <Button variant="ghost" size="sm" onClick={() => navigate(paths.login)}>
            <ArrowLeft />
            Back to sign in
          </Button>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 text-primary">
              <Building2 className="size-5" />
              <span className="text-sm font-semibold uppercase tracking-wider">Onboarding</span>
            </div>
            <CardTitle className="text-2xl">Register an Organization</CardTitle>
            <CardDescription>
              Register a municipality sanitation department or a private waste management company on EcoTrack.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} noValidate className="space-y-6">
              {serverError && (
                <Alert variant="destructive">
                  <AlertTitle>Registration error</AlertTitle>
                  <AlertDescription>{serverError}</AlertDescription>
                </Alert>
              )}

              {/* Organization Section */}
              <div className="space-y-4">
                <h3 className="border-b pb-1.5 text-sm font-semibold text-foreground">Organization Details</h3>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Organization Name" error={errors.organizationName?.message}>
                    {(field) => (
                      <Input {...field} placeholder="e.g. City Sanitation Board" {...register('organizationName')} />
                    )}
                  </FormField>

                  <FormField label="Organization Type" error={errors.organizationType?.message}>
                    {(field) => (
                      <select
                        {...field}
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        {...register('organizationType')}
                      >
                        <option value="MUNICIPALITY">Municipality (Government)</option>
                        <option value="PRIVATE_COMPANY">Private Company</option>
                      </select>
                    )}
                  </FormField>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Official Registration Number" error={errors.registrationNumber?.message}>
                    {(field) => <Input {...field} placeholder="e.g. REG-2026-99" {...register('registrationNumber')} />}
                  </FormField>

                  <FormField label="Tax Number (Optional)" error={errors.taxNumber?.message}>
                    {(field) => <Input {...field} placeholder="e.g. TAX-00129" {...register('taxNumber')} />}
                  </FormField>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Official Email" error={errors.organizationEmail?.message}>
                    {(field) => (
                      <Input
                        {...field}
                        type="email"
                        placeholder="contact@organization.gov"
                        {...register('organizationEmail')}
                      />
                    )}
                  </FormField>

                  <FormField label="Official Phone Number" error={errors.organizationPhone?.message}>
                    {(field) => <Input {...field} placeholder="+1-555-0100" {...register('organizationPhone')} />}
                  </FormField>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="City" error={errors.city?.message}>
                    {(field) => <Input {...field} placeholder="City name" {...register('city')} />}
                  </FormField>

                  <FormField label="Country" error={errors.country?.message}>
                    {(field) => <Input {...field} placeholder="Country" {...register('country')} />}
                  </FormField>
                </div>

                <FormField label="Physical Address" error={errors.address?.message}>
                  {(field) => <Input {...field} placeholder="Headquarters street address" {...register('address')} />}
                </FormField>
              </div>

              {/* Admin Contact Section */}
              <div className="space-y-4">
                <h3 className="border-b pb-1.5 text-sm font-semibold text-foreground">Lead Administrator Account</h3>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="First Name" error={errors.firstName?.message}>
                    {(field) => <Input {...field} placeholder="First name" {...register('firstName')} />}
                  </FormField>

                  <FormField label="Last Name" error={errors.lastName?.message}>
                    {(field) => <Input {...field} placeholder="Last name" {...register('lastName')} />}
                  </FormField>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Admin Work Email" error={errors.email?.message}>
                    {(field) => (
                      <Input {...field} type="email" placeholder="admin@organization.com" {...register('email')} />
                    )}
                  </FormField>

                  <FormField label="Admin Password" error={errors.password?.message}>
                    {(field) => (
                      <Input
                        {...field}
                        type="password"
                        placeholder="Minimum 8 characters"
                        {...register('password')}
                      />
                    )}
                  </FormField>
                </div>
              </div>

              <Button type="submit" className="w-full" loading={isSubmitting}>
                Submit Organization Application
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

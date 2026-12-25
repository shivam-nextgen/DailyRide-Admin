'use client';

import { Suspense, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Shield, Lock } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/inputs';
import { ErrorBanner } from '@/components/shared/error-banner';
import { BikeLoader } from '@/components/shared/bike-loader';
import { authApi } from '@/lib/api-client';
import type { AdminIdentity } from '@/lib/api-types';

const loginFormSchema = z.object({
  email: z.string().trim().email('Enter a valid admin email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

interface LoginResponseData {
  admin: AdminIdentity;
  mustChangePassword: boolean;
  expiresInSeconds: number;
}

function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<unknown>(null);
  const [redirecting, setRedirecting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
  });

  const busy = isSubmitting || redirecting;

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      const data = await authApi<LoginResponseData>('login', {
        method: 'POST',
        body: values,
      });
      setRedirecting(true);
      toast.success(`Welcome back, ${data.admin.name}`);
      router.replace('/');
    } catch (err) {
      setRedirecting(false);
      setError(err);
    }
  });

  const appEnv = process.env.NEXT_PUBLIC_APP_ENV ?? 'staging';

  if (busy) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6">
        <div className="w-full max-w-md">
          <BikeLoader slogan="Starting the engine — let's hit the road!" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <div className="mb-6 flex flex-col items-center gap-2 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
          <Shield className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-semibold tracking-tight">Daily Ride Admin</h1>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          {appEnv} environment
        </p>
      </div>

      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Sign in</CardTitle>
          <CardDescription>
            Use your admin credentials. Sessions use secure httpOnly cookies and expire after 30 minutes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? <ErrorBanner error={error} /> : null}
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="admin@dailyride.in"
                {...register('email')}
              />
              {errors.email ? (
                <p className="text-xs text-red-600">{errors.email.message}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••••••"
                {...register('password')}
              />
              {errors.password ? (
                <p className="text-xs text-red-600">{errors.password.message}</p>
              ) : null}
            </div>

            <Button type="submit" className="w-full">
              <Lock className="h-4 w-4" />
              Sign in
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

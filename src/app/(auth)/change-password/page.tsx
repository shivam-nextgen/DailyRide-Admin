'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/inputs';
import { ErrorBanner } from '@/components/shared/error-banner';
import { authApi } from '@/lib/api-client';
import { useQueryClient } from '@tanstack/react-query';

const changePasswordFormSchema = z
  .object({
    current_password: z.string().min(1, 'Current password is required'),
    new_password: z.string().min(12, 'Use a strong password of at least 12 characters'),
    confirm_password: z.string().min(1, 'Confirm your new password'),
  })
  .refine((val) => val.new_password === val.confirm_password, {
    path: ['confirm_password'],
    message: 'Passwords do not match',
  })
  .refine((val) => val.new_password !== val.current_password, {
    path: ['new_password'],
    message: 'New password must be different from the current password',
  });

type ChangePasswordFormValues = z.infer<typeof changePasswordFormSchema>;

export default function ChangePasswordPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [error, setError] = useState<unknown>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { current_password: '', new_password: '', confirm_password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await authApi('change-password', {
        method: 'POST',
        body: {
          current_password: values.current_password,
          new_password: values.new_password,
        },
      });
      toast.success('Password updated. Your session has been rotated.');
      await queryClient.invalidateQueries({ queryKey: ['admin-session'] });
      router.replace('/');
      router.refresh();
    } catch (err) {
      setError(err);
    }
  });

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
            <KeyRound className="h-5 w-5" />
          </div>
          <CardTitle>Change password</CardTitle>
          <CardDescription>
            Update your admin password to continue. Existing tokens are invalidated immediately when you change it.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error ? <ErrorBanner error={error} /> : null}
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="current_password">Current password</Label>
              <Input
                id="current_password"
                type="password"
                autoComplete="current-password"
                {...register('current_password')}
              />
              {errors.current_password ? (
                <p className="text-xs text-red-600">{errors.current_password.message}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="new_password">New password</Label>
              <Input
                id="new_password"
                type="password"
                autoComplete="new-password"
                {...register('new_password')}
              />
              {errors.new_password ? (
                <p className="text-xs text-red-600">{errors.new_password.message}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm_password">Confirm new password</Label>
              <Input
                id="confirm_password"
                type="password"
                autoComplete="new-password"
                {...register('confirm_password')}
              />
              {errors.confirm_password ? (
                <p className="text-xs text-red-600">{errors.confirm_password.message}</p>
              ) : null}
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Updating password…' : 'Update password'}
              </Button>
              <Button variant="ghost" asChild>
                <Link href="/">
                  <ArrowLeft className="h-4 w-4" />
                  Back to dashboard
                </Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

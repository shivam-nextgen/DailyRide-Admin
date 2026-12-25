'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/lib/api-client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/inputs';
import { ErrorBanner } from '@/components/shared/error-banner';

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

export function ChangePasswordCard() {
  const queryClient = useQueryClient();
  const [error, setError] = useState<unknown>(null);

  const {
    register,
    handleSubmit,
    reset,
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
      reset();
      await queryClient.invalidateQueries();
    } catch (err) {
      setError(err);
    }
  });

  return (
    <Card id="security">
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
            <KeyRound className="h-4 w-4" />
          </div>
          <div>
            <CardTitle>Change Admin Password</CardTitle>
            <CardDescription className="mt-1">
              Update your account password. Existing tokens are invalidated immediately after changing it.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? <ErrorBanner error={error} /> : null}
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="settings_current_password">Current password</Label>
            <Input
              id="settings_current_password"
              type="password"
              autoComplete="current-password"
              {...register('current_password')}
            />
            {errors.current_password ? (
              <p className="text-xs text-red-600">{errors.current_password.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="settings_new_password">New password</Label>
            <Input
              id="settings_new_password"
              type="password"
              autoComplete="new-password"
              {...register('new_password')}
            />
            {errors.new_password ? (
              <p className="text-xs text-red-600">{errors.new_password.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="settings_confirm_password">Confirm new password</Label>
            <Input
              id="settings_confirm_password"
              type="password"
              autoComplete="new-password"
              {...register('confirm_password')}
            />
            {errors.confirm_password ? (
              <p className="text-xs text-red-600">{errors.confirm_password.message}</p>
            ) : null}
          </div>

          <div className="sm:col-span-3 flex justify-end">
            <Button type="submit" disabled={isSubmitting}>
              <KeyRound className="h-4 w-4" />
              {isSubmitting ? 'Updating password…' : 'Update Password'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/feedback';
import { getDictionary } from '@/config/dictionary';
import type { Locale } from '@/lib/i18n';
import { createClientSideClient } from '@/lib/supabase.browser';

export function GoogleSignInButton({ locale }: { locale: Locale }) {
  const { auth } = getDictionary(locale);
  const [status, setStatus] = useState<'idle' | 'pending' | 'error'>('idle');

  async function startSignIn() {
    setStatus('pending');
    const callback = new URL('/auth/google/callback', window.location.origin);
    callback.searchParams.set('locale', locale);

    try {
      const supabase = createClientSideClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: callback.href },
      });
      if (error) setStatus('error');
    } catch {
      setStatus('error');
    }
  }

  return (
    <div className="mt-4 space-y-3">
      <Button
        variant="outline"
        size="lg"
        block
        loading={status === 'pending'}
        onClick={startSignIn}
      >
        {auth.googleSignIn}
      </Button>
      {status === 'error' && <Alert tone="error">{auth.loginNotice.authFailed}</Alert>}
    </div>
  );
}

import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

import { defaultLocale, isLocale, localePath } from '@/lib/i18n';
import { DEFAULT_REDIRECT, safeNextPath } from '@/lib/safeRedirect';
import { createUserClient } from '@/lib/server/supabase';

const emailOtpTypes: ReadonlySet<string> = new Set<EmailOtpType>([
  'recovery',
  'email',
  'signup',
  'invite',
  'magiclink',
  'email_change',
]);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requestedLocale = url.searchParams.get('locale') ?? '';
  const locale = isLocale(requestedLocale) ? requestedLocale : defaultLocale;
  const redirect = (destination: URL) =>
    NextResponse.redirect(destination, {
      headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' },
    });

  const failure = new URL(`${localePath(locale, '/login')}?error=expired`, url);
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') ?? '';
  const code = url.searchParams.get('code');
  const otpType = emailOtpTypes.has(type) ? (type as EmailOtpType) : null;
  const isEmailOtp = tokenHash && otpType;
  if (!isEmailOtp && !code) return redirect(failure);

  // Complete the exchange in a Route Handler so the session cookies survive the redirect.
  const supabase = await createUserClient();
  const result = isEmailOtp
    ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type: otpType })
    : code && (await supabase.auth.exchangeCodeForSession(code));
  const nextPath = safeNextPath(url.searchParams.get('next'));
  if (!result || result.error) {
    // A code is handed out only after the mailed link was accepted. It then fails here when
    // the link is opened in another browser than the one that signed up, which is what a
    // phone's mail app does. The address is confirmed, and only signing in is left.
    const isConfirmedSignup = !isEmailOtp && nextPath === DEFAULT_REDIRECT;
    return redirect(
      isConfirmedSignup ? new URL(`${localePath(locale, '/login')}?confirmed=1`, url) : failure,
    );
  }

  const next = new URL(nextPath, url);
  return redirect(next.origin === url.origin ? next : new URL(DEFAULT_REDIRECT, url));
}

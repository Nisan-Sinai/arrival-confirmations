import { NextResponse } from 'next/server';

import { defaultLocale, isLocale, localePath } from '@/lib/i18n';
import { DEFAULT_REDIRECT } from '@/lib/safeRedirect';
import { createUserClient } from '@/lib/server/supabase';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requestedLocale = url.searchParams.get('locale') ?? '';
  const locale = isLocale(requestedLocale) ? requestedLocale : defaultLocale;
  let destination = `${localePath(locale, '/login')}?error=auth`;

  const code = url.searchParams.get('code');
  if (code && !url.searchParams.has('error')) {
    // A Route Handler can persist the session cookies before redirecting to the dashboard.
    const supabase = await createUserClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) destination = DEFAULT_REDIRECT;
  }

  return NextResponse.redirect(new URL(destination, url.origin), {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

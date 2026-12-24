import { redirect } from 'next/navigation';

import { HashSessionHandoff } from '@/features/auth/HashSessionHandoff';
import { SiteHeader } from '@/features/layout/SiteHeader';
import { localePath, type Locale } from '@/lib/i18n';
import { safeNextPath } from '@/lib/safeRedirect';

/**
 * The landing point for every auth link (§8, §4.4), shared by both locales.
 *
 * Supabase can arrive here in three shapes, and only two are visible to the server:
 *   `?code=…`         PKCE, exchanged against a verifier cookie.
 *   `?token_hash=…`   the stateless OTP flow.
 *   `#access_token=…` the implicit flow — a fragment the server never sees, so the
 *                     client component below finishes it.
 *
 * The two server-visible cases redirect before anything renders; the fragment case
 * falls through to the client. Every redirect stays inside the reader's locale so an
 * English recovery is completed on the English side.
 */

export async function AuthCallbackPageBody({
  locale,
  params,
}: {
  locale: Locale;
  params: Record<string, string | string[] | undefined>;
}) {
  const one = (key: string): string | null => {
    const value = params[key];
    return typeof value === 'string' ? value : null;
  };

  const failurePath = (reason: string) => `${localePath(locale, '/login')}?error=${reason}`;
  const next = safeNextPath(one('next'));

  // A refused consent or an expired link, reported as query parameters. The provider's
  // own description can name the account, so it is not passed through.
  if (one('error') !== null) {
    redirect(failurePath(one('error_code') === 'otp_expired' ? 'expired' : 'auth'));
  }

  const tokenHash = one('token_hash');
  const type = one('type');
  const code = one('code');
  if ((tokenHash && type) || code) {
    const query = new URLSearchParams({ locale, next });
    if (tokenHash && type) {
      query.set('token_hash', tokenHash);
      query.set('type', type);
    }
    if (code) query.set('code', code);
    redirect(`/auth/complete?${query}`);
  }

  /*
   * Nothing in the query string. Either the tokens are in the fragment — the implicit
   * flow — or the link is genuinely malformed. The client component tells the two
   * apart, because only it can see a fragment.
   */
  return (
    <>
      <SiteHeader minimal locale={locale} />
      <main
        id="main"
        className="from-secondary/30 flex flex-1 items-center justify-center bg-gradient-to-b to-transparent px-5 py-16 sm:py-24"
      >
        <HashSessionHandoff next={next} locale={locale} />
      </main>
    </>
  );
}

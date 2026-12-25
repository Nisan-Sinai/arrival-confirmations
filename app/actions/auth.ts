'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { getDictionary } from '@/config/dictionary';
import { defaultLocale, isLocale, localePath, type Locale } from '@/lib/i18n';
import { isBreachedPassword } from '@/lib/server/breachedPassword';
import { resolveClientIpHash } from '@/lib/server/ip';
import { createPrivilegedClient, createUserClient } from '@/lib/server/supabase';
import { hashIdentity, TOKEN_PURPOSES } from '@/lib/server/tokens';

/**
 * Sign-in, sign-up and password recovery (§8, §4.4).
 *
 * Errors are deliberately generic. Supabase distinguishes "no such user" from "wrong
 * password", and passing that through would turn the login form into an oracle for
 * which email addresses hold an account — §4.4 forbids exactly that.
 */

export interface AuthFormState {
  readonly status: 'idle' | 'error' | 'sent';
  readonly message: string;
  /**
   * The address the user typed, echoed back so a rejected submission does not empty
   * the field. React resets uncontrolled inputs once a form action resolves, so
   * without this the user re-types their email after every failed attempt — which on
   * a login form is precisely when they are least patient.
   */
  readonly email?: string;
}

function isValidEmail(value: unknown): value is string {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

/** A 12-character application floor raises the baseline above Supabase's legacy default. */
const MIN_PASSWORD_LENGTH = 12;

const AUTH_RATE_LIMITS = {
  'sign-in': { limit: 10, windowSeconds: 300 },
  'sign-up': { limit: 5, windowSeconds: 3600 },
  'password-reset': { limit: 5, windowSeconds: 900 },
} as const;

type AuthRateLimitScope = keyof typeof AUTH_RATE_LIMITS;

/** Never echoed unless it is safe to: a password is not put back into the DOM. */
const echo = (value: FormDataEntryValue | null): string => (typeof value === 'string' ? value : '');

/**
 * The locale the form was rendered under, carried in a hidden field. It decides only
 * which language the reply is written in and where the mail links land — never where a
 * successful sign-in goes, which is the (Hebrew) application at `/dashboard`.
 */
function localeOf(formData: FormData): Locale {
  const value = formData.get('locale');
  return typeof value === 'string' && isLocale(value) ? value : defaultLocale;
}

/**
 * Distributed, fail-closed throttling for public auth operations.
 *
 * Two independent hashed buckets are consumed for every provider call: one for the
 * source IP and one for the account identifier. That stops a single source from
 * spraying many addresses and also stops a single account from being attacked by
 * rotating source addresses. No raw IP or email is stored in the limiter table.
 */
async function checkAuthAttempt(
  scope: AuthRateLimitScope,
  email: string,
): Promise<'allowed' | 'limited' | 'unavailable'> {
  const { limit, windowSeconds } = AUTH_RATE_LIMITS[scope];
  const { hash: ipHash } = resolveClientIpHash(await headers());
  const emailHash = hashIdentity(email.trim().toLocaleLowerCase('en-US'), TOKEN_PURPOSES.rateLimit);
  const db = createPrivilegedClient();

  const [ipResult, accountResult] = await Promise.all([
    db.rpc('consume_rate_limit', {
      p_bucket_key: `auth:${scope}:ip:${ipHash}`,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    }),
    db.rpc('consume_rate_limit', {
      p_bucket_key: `auth:${scope}:account:${emailHash}`,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    }),
  ]);

  const ip = ipResult.data?.[0];
  const account = accountResult.data?.[0];
  if (ipResult.error !== null || accountResult.error !== null || !ip || !account) {
    return 'unavailable';
  }
  return ip.allowed && account.allowed ? 'allowed' : 'limited';
}

/** `null` when the attempt may go ahead, otherwise what to tell the person. */
async function refusedAttempt(
  scope: AuthRateLimitScope,
  email: string,
  locale: Locale,
): Promise<string | null> {
  const verdict = await checkAuthAttempt(scope, email);
  if (verdict === 'allowed') return null;
  const { auth, errors } = getDictionary(locale);
  // "Refresh the page" sent someone who had run out of attempts round in a circle.
  return verdict === 'limited' ? auth.errors.tooManyAttempts : errors.genericBody;
}

export async function signInAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const locale = localeOf(formData);
  const { auth } = getDictionary(locale);
  const email = formData.get('email');
  const password = formData.get('password');

  if (!isValidEmail(email) || typeof password !== 'string' || password === '') {
    return { status: 'error', message: auth.errors.loginFailed, email: echo(email) };
  }

  const refused = await refusedAttempt('sign-in', email, locale);
  if (refused !== null) return { status: 'error', message: refused, email };

  const supabase = await createUserClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  // One message for every provider failure mode, on purpose.
  if (error) {
    return { status: 'error', message: auth.errors.loginFailed, email };
  }

  revalidatePath('/', 'layout');
  redirect('/dashboard');
}

/**
 * What to say when the provider refused a sign-up. `null` means the address already has
 * an account, which must not be confirmed: that person gets the usual "check your inbox".
 *
 * Everything else means no account was created and no mail is on its way. Answering those
 * with "check your inbox" as well left people waiting for a mail that was never sent.
 */
function signUpRefusal(
  code: string | undefined,
  { auth }: ReturnType<typeof getDictionary>,
): string | null {
  switch (code) {
    case 'user_already_exists':
    case 'email_exists':
      return null;
    case 'weak_password':
      return auth.errors.passwordWeak;
    case 'email_address_invalid':
      return auth.errors.invalidEmail;
    // Also the answer to signing up twice within a minute, when the first mail did go out.
    case 'over_email_send_rate_limit':
      return auth.errors.signupMailLimit;
    default:
      return auth.errors.signupFailed;
  }
}

export async function signUpAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const locale = localeOf(formData);
  const dictionary = getDictionary(locale);
  const { auth } = dictionary;
  const email = formData.get('email');
  const password = formData.get('password');

  if (!isValidEmail(email)) {
    return { status: 'error', message: auth.errors.invalidEmail, email: echo(email) };
  }
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return {
      status: 'error',
      message: auth.errors.passwordTooShort.replace('{min}', String(MIN_PASSWORD_LENGTH)),
      email,
    };
  }

  const refused = await refusedAttempt('sign-up', email, locale);
  if (refused !== null) return { status: 'error', message: refused, email };
  if (await isBreachedPassword(password)) {
    return { status: 'error', message: auth.errors.passwordBreached, email };
  }

  const supabase = await createUserClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    // Confirmation mail lands on the exchange route, not on a page that cannot spend
    // the code. Without this the link opens the site root and the account stays
    // unconfirmed with nothing on screen to say so. The reader's locale is kept so an
    // English sign-up is completed on the English side.
    options: {
      emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? ''}${localePath(locale, '/auth/callback')}`,
    },
  });

  if (error) {
    const refusal = signUpRefusal(error.code, dictionary);
    if (refusal === null) return { status: 'sent', message: auth.sent.signup, email };
    // The code only: the provider's own message can carry the address.
    console.error('sign-up refused', { code: error.code, status: error.status });
    return { status: 'error', message: refusal, email };
  }

  /**
   * When the project requires email confirmation, `signUp` succeeds with no session.
   * Redirecting to /dashboard here sent the user to a page the middleware immediately
   * bounced back to /login — the account had been created and the screen said nothing
   * about it. Branch on the session rather than on the absence of an error.
   *
   * An address that already has an account gets this same answer and no mail, so the copy
   * has to be true for both.
   */
  if (data.session === null) {
    return { status: 'sent', message: auth.sent.signup, email };
  }

  revalidatePath('/', 'layout');
  redirect('/dashboard');
}

/**
 * Password reset (§8 auth, §4.4).
 *
 * Always reports success, whether or not the address has an account. Saying "no such
 * user" would turn this form into the account-enumeration oracle the login page
 * refuses to be, and it is the easier of the two to overlook.
 */
export async function requestPasswordResetAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const locale = localeOf(formData);
  const { auth } = getDictionary(locale);
  const email = formData.get('email');
  if (!isValidEmail(email)) {
    return { status: 'error', message: auth.errors.invalidEmail, email: echo(email) };
  }

  const refused = await refusedAttempt('password-reset', email, locale);
  if (refused !== null) return { status: 'error', message: refused, email };

  const supabase = await createUserClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    // Through the exchange route, not straight at /reset-password. The mail carries a
    // one-time code that has to be spent for a session to exist; a link that landed
    // on the form directly left the user on a page that could not save anything. Both
    // hops keep the reader's locale so the reset is completed on the same side.
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? ''}${localePath(locale, '/auth/callback')}?next=${localePath(locale, '/reset-password')}`,
  });

  // Only an address with an account can fail here, so the error is logged and not shown.
  if (error) {
    console.error('password reset mail not sent', { code: error.code, status: error.status });
  }
  return { status: 'sent', message: auth.sent.resetLink };
}

/** Sets a new password for the session the reset link established. */
export async function updatePasswordAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const { auth } = getDictionary(localeOf(formData));
  const password = formData.get('password');
  const confirmation = formData.get('passwordConfirmation');

  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    return {
      status: 'error',
      message: auth.errors.passwordTooShort.replace('{min}', String(MIN_PASSWORD_LENGTH)),
    };
  }
  // Typed twice because there is nothing to compare against: the user cannot see the
  // value and cannot recover from a typo except by running the whole reset again.
  if (password !== confirmation) {
    return { status: 'error', message: auth.errors.passwordsMismatch };
  }

  const supabase = await createUserClient();

  // updateUser on a request with no recovery session silently targets nobody. Check
  // first, so an expired link says so instead of appearing to succeed.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user === null) {
    return { status: 'error', message: auth.errors.linkExpired };
  }
  if (await isBreachedPassword(password)) {
    return { status: 'error', message: auth.errors.passwordBreached };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    // Asking for another link would not have helped with either of these.
    const message =
      error.code === 'same_password'
        ? auth.errors.passwordReused
        : error.code === 'weak_password'
          ? auth.errors.passwordWeak
          : auth.errors.linkExpired;
    return { status: 'error', message };
  }

  revalidatePath('/', 'layout');
  redirect('/dashboard');
}

export async function signOutAction(): Promise<void> {
  const supabase = await createUserClient();
  await supabase.auth.signOut({ scope: 'local' });
  revalidatePath('/', 'layout');
  redirect('/');
}

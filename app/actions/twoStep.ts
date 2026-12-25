'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { assertPlatformOwner } from '@/app/_lib/platformAdmin';
import { hasSecondStep } from '@/app/_lib/secondStep';
import {
  createPrivilegedClient,
  createUserClient,
  type TypedSupabaseClient,
} from '@/lib/server/supabase';

/**
 * Two-step sign-in with an authenticator app, on Supabase's own TOTP factors.
 *
 * The factor belongs to the account and not to this site, so it is the auth server that
 * keeps it, checks the codes and refuses a new password or a second factor from a session
 * that has not given one. What this file adds is the asking.
 */

export interface TwoStepState {
  readonly message?: string;
  /** Present between scanning the code and proving that the app has it. */
  readonly pending?: { readonly factorId: string; readonly uri: string; readonly secret: string };
}

const WRONG_CODE = 'הקוד שגוי או שפג תוקפו. הקלידו את הקוד שמופיע עכשיו באפליקציה.';
const TOO_MANY = 'נעשו יותר מדי ניסיונות. נסו שוב בעוד רבע שעה.';
const FAILED = 'הפעולה לא הושלמה. נסו שוב בעוד רגע.';

/** Authenticator apps show the six digits with a space in the middle, and people copy it. */
function codeOf(formData: FormData): string | null {
  const value = formData.get('code');
  const digits = typeof value === 'string' ? value.replace(/\s/g, '') : '';
  return /^[0-9]{6}$/.test(digits) ? digits : null;
}

/** `null` once the session holds the second step, otherwise what to tell the person. */
async function giveCode(
  supabase: TypedSupabaseClient,
  userId: string,
  factorId: string,
  code: string | null,
): Promise<string | null> {
  if (code === null) return WRONG_CODE;

  const { data, error: limiterError } = await createPrivilegedClient().rpc('consume_rate_limit', {
    p_bucket_key: `auth:two-step:account:${userId}`,
    p_limit: 10,
    p_window_seconds: 900,
  });
  if (limiterError !== null || !data?.[0]) return FAILED;
  if (!data[0].allowed) return TOO_MANY;

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  return error === null ? null : WRONG_CODE;
}

/** The question after signing in. Open to any account that has a second step. */
export async function giveSecondStepAction(
  _previous: TwoStepState,
  formData: FormData,
): Promise<TwoStepState> {
  const supabase = await createUserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user === null) redirect('/login');

  const factor = user.factors?.find(({ status }) => status === 'verified');
  if (factor !== undefined) {
    const refused = await giveCode(supabase, user.id, factor.id, codeOf(formData));
    if (refused !== null) return { message: refused };
  }

  revalidatePath('/', 'layout');
  redirect(formData.get('next') === 'reset' ? '/reset-password' : '/admin/events');
}

/** Two presses of one form: the first draws the code to scan, the second proves it was. */
export async function startSecondStepAction(
  previous: TwoStepState,
  formData: FormData,
): Promise<TwoStepState> {
  const owner = await assertPlatformOwner();
  const supabase = await createUserClient();

  if (previous.pending !== undefined) {
    const { pending } = previous;
    const refused = await giveCode(supabase, owner.id, pending.factorId, codeOf(formData));
    if (refused !== null) return { pending, message: refused };
    revalidatePath('/', 'layout');
    redirect('/admin/settings/two-step?saved=on');
  }

  if (hasSecondStep(owner)) redirect('/admin/settings/two-step');

  // A code that was drawn and never confirmed is of no use, and it holds the name.
  for (const factor of owner.factors ?? [])
    await supabase.auth.mfa.unenroll({ factorId: factor.id });

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    issuer: 'Arrival Confirmations',
    friendlyName: 'Arrival Confirmations',
  });
  if (error !== null) return { message: FAILED };
  return { pending: { factorId: data.id, uri: data.totp.uri, secret: data.totp.secret } };
}

/** Turning it off takes a current code too, so an open computer is not enough. */
export async function stopSecondStepAction(
  _previous: TwoStepState,
  formData: FormData,
): Promise<TwoStepState> {
  const owner = await assertPlatformOwner();
  const supabase = await createUserClient();
  const factor = owner.factors?.find(({ status }) => status === 'verified');

  if (factor !== undefined) {
    const refused = await giveCode(supabase, owner.id, factor.id, codeOf(formData));
    if (refused !== null) return { message: refused };
    const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
    if (error !== null) return { message: FAILED };
  }

  revalidatePath('/', 'layout');
  redirect('/admin/settings/two-step?saved=off');
}

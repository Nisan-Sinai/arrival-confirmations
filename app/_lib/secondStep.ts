import 'server-only';

import type { User } from '@supabase/supabase-js';

import type { TypedSupabaseClient } from '@/lib/server/supabase';

/** Whether this account asks for a code from an authenticator app after signing in. */
export function hasSecondStep(user: Pick<User, 'factors'>): boolean {
  return user.factors?.some((factor) => factor.status === 'verified') ?? false;
}

/**
 * Whether this session still owes its code. An account that never turned the second step
 * on owes nothing, so nobody is locked out by a deployment. The level is read from the
 * verified token (`getClaims`), never from the cookie as it stands.
 */
export async function owesSecondStep(
  supabase: TypedSupabaseClient,
  user: Pick<User, 'factors'>,
): Promise<boolean> {
  if (!hasSecondStep(user)) return false;
  const { data } = await supabase.auth.getClaims();
  return data?.claims.aal !== 'aal2';
}

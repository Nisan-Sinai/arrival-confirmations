import 'server-only';

import type { User } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';

import { owesSecondStep } from '@/app/_lib/secondStep';
import { createUserClient, type TypedSupabaseClient } from '@/lib/server/supabase';

export const PLATFORM_OWNER_EMAIL = 'nisan.sinai5@gmail.com' as const;

/**
 * The one test of who runs the platform. The address counts only once its owner has shown
 * that it is theirs. Two pages used to compare the address alone.
 */
export function isPlatformOwner(user: Pick<User, 'email' | 'email_confirmed_at'>): boolean {
  return (
    user.email?.toLowerCase() === PLATFORM_OWNER_EMAIL &&
    typeof user.email_confirmed_at === 'string'
  );
}

/** The owner, on a session that has given its second step where the account has one. */
export async function actsAsPlatformOwner(
  supabase: TypedSupabaseClient,
  user: User,
): Promise<boolean> {
  return isPlatformOwner(user) && !(await owesSecondStep(supabase, user));
}

export async function requirePlatformOwner() {
  const supabase = await createUserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user === null || !isPlatformOwner(user)) redirect('/dashboard');
  if (await owesSecondStep(supabase, user)) redirect('/two-step');
  return user;
}

export async function assertPlatformOwner() {
  const supabase = await createUserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user === null || !(await actsAsPlatformOwner(supabase, user))) {
    throw new Error('Unauthorized platform administration attempt');
  }
  return user;
}

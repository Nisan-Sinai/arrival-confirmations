import 'server-only';

import type { User } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';

import { createUserClient } from '@/lib/server/supabase';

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

async function getPlatformOwner() {
  const supabase = await createUserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user !== null && isPlatformOwner(user) ? user : null;
}

export async function requirePlatformOwner() {
  const user = await getPlatformOwner();
  if (user === null) redirect('/dashboard');
  return user;
}

export async function assertPlatformOwner() {
  const user = await getPlatformOwner();
  if (user === null) throw new Error('Unauthorized platform administration attempt');
  return user;
}

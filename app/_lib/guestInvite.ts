import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { appConfig } from '@/config/event.config';
import { guestInviteToken } from '@/lib/server/tokens';

export interface GuestInvite {
  /** The last part of the guest's link, `/invite/[token]`. */
  readonly token: string;
  readonly issuedAt: string;
  readonly expiresAt: string;
}

/** Opens a guest's personal link, or keeps the one they have open for longer. */
export async function issueGuestInvite(
  db: SupabaseClient,
  guest: { readonly id: string; readonly eventId: string; readonly phoneNormalized: string },
): Promise<GuestInvite | null> {
  const invite = guestInviteToken(guest.id, guest.phoneNormalized);
  const issuedAt = new Date().toISOString();
  const expiresAt = new Date(
    Date.now() + appConfig.inviteTokenTtlDays * 24 * 60 * 60 * 1000,
  ).toISOString();

  const { data: before, error: readError } = await db
    .from('guests')
    .select('invite_token_hash')
    .eq('id', guest.id)
    .eq('event_id', guest.eventId)
    .maybeSingle();
  if (readError || before === null) return null;

  const { error } = await db
    .from('guests')
    .update({
      invite_token_hash: invite.hash,
      token_expires_at: expiresAt,
      token_revoked_at: null,
      invite_link_issued_at: issuedAt,
    })
    .eq('id', guest.id)
    .eq('event_id', guest.eventId);
  if (error) return null;

  // Another link means another number, and whoever came in with the first one leaves. The
  // same link leaves the guest who has the invitation open where they are.
  if (before.invite_token_hash !== invite.hash) {
    await db
      .from('invite_sessions')
      .update({ revoked_at: issuedAt })
      .eq('guest_id', guest.id)
      .is('revoked_at', null);
  }

  return { token: invite.raw, issuedAt, expiresAt };
}

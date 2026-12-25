import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import type { PremiumMessageKind } from '@/lib/premiumWhatsApp';

import { issueGuestInvite } from './guestInvite';
import {
  sendWhatsAppTemplate,
  type WhatsAppCloudConfig,
  type WhatsAppSendResult,
} from './whatsappCloud';

export interface WhatsAppGuest {
  readonly id: string;
  readonly fullName: string;
  /** As `guests.phone_normalized` stores it. */
  readonly phone: string;
}

export interface WhatsAppEvent {
  readonly id: string;
  readonly title: string;
}

export async function deliverAutomaticWhatsApp(input: {
  readonly db: SupabaseClient;
  readonly config: WhatsAppCloudConfig;
  readonly event: WhatsAppEvent;
  readonly guest: WhatsAppGuest;
  readonly kind: PremiumMessageKind;
  readonly note?: string;
  readonly siteOrigin: string;
}): Promise<WhatsAppSendResult> {
  let invitationUrl: string | null = null;
  if (input.kind !== 'thanks') {
    const invite = await issueGuestInvite(input.db, {
      id: input.guest.id,
      eventId: input.event.id,
      phoneNormalized: input.guest.phone,
    });
    if (invite === null) throw new Error('invite_token_write_failed');
    invitationUrl = `${input.siteOrigin.replace(/\/$/, '')}/invite/${invite.token}`;
  }

  return sendWhatsAppTemplate(input.config, {
    kind: input.kind,
    recipientPhone: input.guest.phone,
    guestName: input.guest.fullName,
    eventTitle: input.event.title,
    invitationUrl,
    note: input.note,
  });
}

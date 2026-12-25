import { NextResponse } from 'next/server';
import { prefixHebrew } from '@/lib/hebrew';
import type { SupabaseClient } from '@supabase/supabase-js';

import { issueGuestInvite } from '@/app/_lib/guestInvite';
import { actsAsPlatformOwner } from '@/app/_lib/platformAdmin';
import {
  buildPremiumWhatsAppMessage,
  parsePremiumMessageKind,
  PERSONAL_INVITE_NOTE_MAX,
} from '@/lib/premiumWhatsApp';
import { createPrivilegedClient, createUserClient } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ guestId: string }> },
): Promise<NextResponse> {
  const { guestId } = await params;
  const userClient = await createUserClient();
  const {
    data: { user },
  } = await userClient.auth.getUser();
  if (user === null) return NextResponse.redirect(new URL('/login', request.url));

  const privileged = createPrivilegedClient() as unknown as SupabaseClient;
  const { data: guest, error: guestError } = await privileged
    .from('guests')
    .select('id, event_id, full_name, phone, phone_normalized, is_active')
    .eq('id', guestId)
    .maybeSingle();
  if (guestError || guest === null || !guest.is_active) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  const { data: event, error: eventError } = await privileged
    .from('events')
    .select('id, owner_user_id, title, is_active')
    .eq('id', guest.event_id)
    .maybeSingle();
  if (eventError || event === null) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  const asPlatformOwner = await actsAsPlatformOwner(userClient, user);
  if (!asPlatformOwner && event.owner_user_id !== user.id) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  const guestListUrl = (error: string) =>
    new URL(
      asPlatformOwner
        ? `/admin/events/${event.id}?error=${error}`
        : `/dashboard/events/${event.id}/guests?error=${error}`,
      request.url,
    );
  const asJson = new URL(request.url).searchParams.get('format') === 'json';

  // A personal link into a draft opens on "not available", so it is refused before the
  // message that carries it reaches the guest.
  if (!event.is_active) {
    return asJson
      ? NextResponse.json({ error: 'event_unpublished' }, { status: 409 })
      : NextResponse.redirect(guestListUrl('event-draft'));
  }

  const invite = await issueGuestInvite(privileged, {
    id: guest.id,
    eventId: event.id,
    phoneNormalized: guest.phone_normalized,
  });
  if (invite === null) return NextResponse.redirect(guestListUrl('invite-link'));

  await privileged.from('audit_logs').insert({
    admin_user_id: asPlatformOwner ? user.id : null,
    action: asPlatformOwner ? 'admin_guest_invite_issued' : 'host_guest_invite_issued',
    entity_type: 'guest',
    entity_id: guest.id,
    metadata: { eventId: event.id, expiresAt: invite.expiresAt, issuedAt: invite.issuedAt },
  });

  const requestUrl = new URL(request.url);
  const personalUrl = `${requestUrl.origin}/invite/${invite.token}`;

  // The one-by-one list sends no `kind` and keeps the wording it always had. The Premium
  // send centre passes a template — invitation, reminder or an update carrying the host's
  // own words — and it is built here, around this guest's *personal* link, so the reply
  // is attributed instead of arriving anonymously through the public form. `thanks` never
  // reaches this route: it carries no link, so there is nothing to issue a token for.
  const templateKind = parsePremiumMessageKind(requestUrl.searchParams.get('kind'));
  const message =
    templateKind === null || templateKind === 'thanks'
      ? [
          `היי ${guest.full_name},`,
          `נשמח לקבל את אישור ההגעה שלך ${prefixHebrew('ל', event.title)}.`,
          '',
          'בלחיצה על הקישור אפשר לבחור מגיע/ה, לא מגיע/ה או אולי:',
          personalUrl,
        ].join('\n')
      : buildPremiumWhatsAppMessage({
          kind: templateKind,
          guestName: guest.full_name,
          eventTitle: event.title,
          inviteUrl: personalUrl,
          note: (requestUrl.searchParams.get('note') ?? '').slice(0, PERSONAL_INVITE_NOTE_MAX),
        });
  const phone = guest.phone_normalized.replace(/^\+/, '');
  const whatsappUrl = `https://api.whatsapp.com/send?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(message)}`;

  // The send centre fetches the prepared URL before launching WhatsApp. This keeps the
  // dashboard mounted underneath the native app, so returning from WhatsApp resumes the
  // host's filtered list and bulk-send progress instead of leaving an about:blank tab.
  if (asJson) {
    return NextResponse.json({ whatsappUrl });
  }

  return NextResponse.redirect(whatsappUrl);
}

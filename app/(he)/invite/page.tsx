import type { Metadata } from 'next';

import { Card } from '@/components/ui/card';
import { InvitationPalette } from '@/features/invite/InvitationPalette';
import { InvitationStage, RsvpBand } from '@/features/invite/InvitationStage';
import { invitationPalette } from '@/features/invite/palette';
import { RsvpJumpLink } from '@/features/invite/RsvpJumpLink';
import { GiftLink } from '@/features/invite/GiftLink';
import { SeatCard } from '@/features/invite/SeatCard';
import { PersonalInviteOpenTracker } from '@/features/rsvp/PersonalInviteOpenTracker';
import { PersonalRsvpButtons } from '@/features/rsvp/PersonalRsvpButtons';
import { getActiveInviteContext } from '@/lib/server/currentInvite';
import { createPrivilegedClient } from '@/lib/server/supabase';
import { getEventBrandingByPublicId, getEventByPublicId } from '@/repositories/eventRepository';

export const metadata: Metadata = {
  title: 'אישור הגעה אישי',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function PersonalInvitePage() {
  const context = await getActiveInviteContext();
  if (context === null) {
    return (
      <main id="main" className="flex flex-1 items-center justify-center px-4 py-16">
        <Card padding="lg" className="max-w-lg text-center">
          <h1 className="text-h1 text-primary font-bold">הקישור האישי אינו תקף</h1>
          <p className="text-muted-foreground mt-4 leading-relaxed">
            ייתכן שהקישור פג, בוטל או הוחלף בקישור חדש. בקשו מבעלי האירוע לשלוח לכם שוב את ההזמנה
            האישית.
          </p>
        </Card>
      </main>
    );
  }

  const [event, branding] = await Promise.all([
    getEventByPublicId(context.event.publicId),
    getEventBrandingByPublicId(context.event.publicId),
  ]);
  if (event === null) {
    return (
      <main id="main" className="flex flex-1 items-center justify-center px-4 py-16">
        <Card padding="lg" className="max-w-lg text-center">
          <h1 className="text-h1 text-primary font-bold">האירוע אינו זמין</h1>
          <p className="text-muted-foreground mt-4 leading-relaxed">
            ההזמנה אינה מפורסמת כרגע. אפשר לפנות לבעלי האירוע לקבלת פרטים.
          </p>
        </Card>
      </main>
    );
  }

  const privileged = createPrivilegedClient();
  const { data: existingRsvp } = await privileged
    .from('rsvps')
    .select('attendance_status, adults_count')
    .eq('event_id', context.event.id)
    .eq('guest_id', context.guest.id)
    .maybeSingle();

  const palette = invitationPalette(event.event_type, branding);

  return (
    <main
      id="main"
      data-invitation-style={branding.invitationStyle}
      className="bg-surface-ink flex flex-1 flex-col items-center"
    >
      <InvitationPalette palette={palette} />
      <PersonalInviteOpenTracker />

      <InvitationStage event={event} branding={branding} label="הזמנה אישית ממותגת" />

      <RsvpBand>
        {/* Above the buttons, not below: a guest who already answered comes back to this
            page for exactly one reason, and it is not to answer again. */}
        <SeatCard
          tableName={context.guest.tableName}
          seatNumber={context.guest.seatNumber}
          partySize={context.guest.partySize}
        />

        <PersonalRsvpButtons
          guestName={context.guest.fullName}
          partySize={context.guest.partySize}
          currentStatus={existingRsvp?.attendance_status ?? null}
          currentAttendeeCount={
            existingRsvp?.attendance_status === 'attending' ? existingRsvp.adults_count : null
          }
        />

        <GiftLink url={context.event.giftUrl} />
      </RsvpBand>

      <RsvpJumpLink />
    </main>
  );
}

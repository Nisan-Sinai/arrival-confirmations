import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';

import { getEventLicense, hasPremiumTools } from '@/app/_lib/eventLicenses';
import { getPlanDefinition } from '@/app/_lib/plans';
import { loadPlatformWhatsAppSettings } from '@/app/_lib/platformWhatsAppSettings';
import { readWhatsAppCloudConfig } from '@/app/_lib/whatsappCloud';
import { buttonClass } from '@/components/ui/button';
import { Alert } from '@/components/ui/feedback';
import { Icon } from '@/components/ui/icons';
import { Container } from '@/components/ui/layout';
import { BackLink, PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat';
import { UI_MESSAGES } from '@/config/messages';
import { GuestManagementPanel } from '@/features/admin/GuestManagementPanel';
import { GuestQuickNav } from '@/features/admin/GuestQuickNav';
import { PremiumToolsPanel } from '@/features/admin/PremiumToolsPanel';
import { AutomaticWhatsAppSendPanel } from '@/features/admin/AutomaticWhatsAppSendPanel';
import { WhatsAppSendCenter } from '@/features/admin/WhatsAppSendCenter';
import type { PremiumAttendanceStatus } from '@/lib/premiumWhatsApp';
import type { ProSeatingTable, SeatingSnapshot, TableShape } from '@/lib/proSeating';
import { fetchAllRows } from '@/lib/server/allRows';
import { createPrivilegedClient, createUserClient } from '@/lib/server/supabase';
import { linkRepliesToGuests, seatsNeeded } from '@/services/rsvpStats';

export const metadata: Metadata = {
  title: 'ניהול מוזמנים',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

interface GuestPageProps {
  readonly params: Promise<{ id: string }>;
  readonly searchParams: Promise<{
    saved?: string;
    error?: string;
    guest?: string;
    count?: string;
    skipped?: string;
    send?: string;
  }>;
}

// The select string is built at runtime (pro columns are added only for a Pro plan), so
// the typed client cannot infer the row shape from it. These describe what actually comes
// back; the pro-only fields are optional because the basic select omits them.
interface GuestRow {
  readonly id: string;
  readonly full_name: string;
  readonly phone: string;
  readonly phone_normalized: string;
  readonly email: string | null;
  readonly party_size: number;
  readonly table_name: string | null;
  readonly seat_number: string | null;
  readonly family_side: string | null;
  readonly notes: string | null;
  readonly checked_in_at: string | null;
  readonly invite_link_issued_at: string | null;
  readonly invite_first_opened_at: string | null;
  readonly invite_last_opened_at: string | null;
  readonly invite_open_count: number;
  readonly table_id?: string | null;
  readonly seating_group?: string | null;
  readonly meal_preference?: string | null;
  readonly accessibility_needs?: string | null;
  readonly seating_priority?: number | null;
  readonly seat_locked?: boolean | null;
}

interface RsvpRow {
  readonly guest_id: string | null;
  readonly phone_normalized: string;
  readonly attendance_status: Exclude<PremiumAttendanceStatus, null>;
  readonly adults_count: number;
  readonly children_count: number;
  readonly babies_count: number;
  readonly updated_at: string;
}

interface SeatingTableRow {
  readonly id: string;
  readonly name: string;
  readonly shape: TableShape;
  readonly capacity: number;
  readonly zone: string | null;
  readonly notes: string | null;
  readonly sort_order: number;
}

/**
 * Automatic sending replaces the manual send centre only once the platform can actually
 * send: token, sender and all four approved templates present. Until then a premium host
 * keeps the manual centre that works today instead of a panel whose every click fails.
 */
async function automaticWhatsAppReady(): Promise<boolean> {
  try {
    const settings = await loadPlatformWhatsAppSettings(
      createPrivilegedClient() as unknown as SupabaseClient,
    );
    return (
      readWhatsAppCloudConfig({
        ...process.env,
        ...(settings === null ? {} : { WHATSAPP_PHONE_NUMBER_ID: settings.phoneNumberId }),
      }).config !== null
    );
  } catch {
    return false;
  }
}

export default async function GuestPage({ params, searchParams }: GuestPageProps) {
  const { id } = await params;
  const { saved = '', error = '', guest = '', count = '', skipped = '', send } = await searchParams;
  const supabase = await createUserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user === null) redirect('/login');

  const guestDb = supabase as unknown as SupabaseClient;
  const { data: event } = await guestDb
    .from('events')
    .select(
      'id, title, public_id, is_active, brand_primary_color, brand_accent_color, brand_logo_url, invitation_style',
    )
    .eq('id', id)
    .maybeSingle();
  if (event === null) notFound();

  // The advanced tools live on this page too, so the plan gate is decided here. A licensed
  // host gets the live suite; everyone else gets it greyed and
  // inert, right under their own list — the product behind glass rather than a price list.
  const license = await getEventLicense(event.id);
  const toolsEnabled = hasPremiumTools(license);
  const isPro = license.plan === 'pro' && license.status === 'active';
  const automaticSending = toolsEnabled && (await automaticWhatsAppReady());
  // The live limit for a plan that is on; premium's number for the locked preview, so the
  // greyed card shows what the host would get rather than their trial's ten.
  const attendeeLimit =
    getPlanDefinition(toolsEnabled ? license.plan : 'premium')?.attendeeLimit ?? 1_000;

  const baseGuestColumns =
    'id, full_name, phone, phone_normalized, email, party_size, table_name, seat_number, family_side, notes, checked_in_at, invite_link_issued_at, invite_first_opened_at, invite_last_opened_at, invite_open_count';
  const guestColumns = isPro
    ? `${baseGuestColumns}, table_id, seating_group, meal_preference, accessibility_needs, seating_priority, seat_locked`
    : baseGuestColumns;

  const [guestList, replies, tableResult, snapshotResult] = await Promise.all([
    fetchAllRows<GuestRow>('guests', (from, to) =>
      guestDb
        .from('guests')
        .select(guestColumns)
        .eq('event_id', id)
        .eq('is_active', true)
        .order('full_name')
        .order('id')
        .range(from, to)
        .overrideTypes<GuestRow[], { merge: false }>(),
    ),
    fetchAllRows<RsvpRow>('replies', (from, to) =>
      guestDb
        .from('rsvps')
        .select(
          'guest_id, phone_normalized, attendance_status, adults_count, children_count, babies_count, updated_at',
        )
        .eq('event_id', id)
        .order('id')
        .range(from, to)
        .overrideTypes<RsvpRow[], { merge: false }>(),
    ),
    isPro
      ? guestDb
          .from('event_seating_tables')
          .select('id, name, shape, capacity, zone, notes, sort_order')
          .eq('event_id', id)
          .order('sort_order')
          .order('name')
      : Promise.resolve({ data: [] }),
    isPro
      ? guestDb
          .from('event_seating_snapshots')
          .select('id, label')
          .eq('event_id', id)
          .order('created_at', { ascending: false })
          .limit(20)
      : Promise.resolve({ data: [] }),
  ]);

  // From the replies themselves, not from what the personal link last recorded: a guest who
  // answered through the public link has answered, and one whose reply the host deleted
  // has not.
  const replyByGuest = new Map(
    linkRepliesToGuests(replies, guestList).map((reply) => [reply.guest_id, reply]),
  );
  const guestRows = guestList.map((guest) => ({
    id: guest.id,
    fullName: guest.full_name,
    phone: guest.phone,
    email: guest.email,
    partySize: guest.party_size,
    tableName: guest.table_name,
    seatNumber: guest.seat_number,
    notes: guest.notes,
    checkedInAt: guest.checked_in_at,
    inviteLinkIssuedAt: guest.invite_link_issued_at,
    inviteFirstOpenedAt: guest.invite_first_opened_at,
    inviteLastOpenedAt: guest.invite_last_opened_at,
    inviteOpenCount: guest.invite_open_count,
    inviteLastResponseAt: replyByGuest.get(guest.id)?.updated_at ?? null,
    inviteLastResponseStatus: replyByGuest.get(guest.id)?.attendance_status ?? null,
  }));
  const totalPeople = guestRows.reduce((sum, guest) => sum + guest.partySize, 0);
  const openedInvites = guestRows.filter((guest) => guest.inviteOpenCount > 0).length;
  const answeredInvites = guestRows.filter(
    (guest) => guest.inviteLastResponseStatus !== null,
  ).length;

  const premiumGuests = guestList.map((guest) => ({
    id: guest.id,
    fullName: guest.full_name,
    phone: guest.phone,
    partySize: seatsNeeded(
      { partySize: guest.party_size, seatLocked: guest.seat_locked ?? false },
      replyByGuest.get(guest.id),
    ),
    tableId: guest.table_id ?? null,
    tableName: guest.table_name,
    seatNumber: guest.seat_number,
    seatingGroup: guest.seating_group ?? null,
    familySide: guest.family_side,
    mealPreference: guest.meal_preference ?? null,
    accessibilityNeeds: guest.accessibility_needs ?? null,
    priority: guest.seating_priority ?? 0,
    seatLocked: guest.seat_locked ?? false,
    attendanceStatus: replyByGuest.get(guest.id)?.attendance_status ?? null,
  }));
  const seatingTables: ProSeatingTable[] = (
    (tableResult.data ?? []) as unknown as SeatingTableRow[]
  ).map((table) => ({
    id: table.id,
    name: table.name,
    shape: table.shape,
    capacity: table.capacity,
    zone: table.zone,
    notes: table.notes,
    sortOrder: table.sort_order,
  }));
  const snapshots = (snapshotResult.data ?? []) as SeatingSnapshot[];
  const sendCenterGuests = guestRows.map((guest) => ({
    id: guest.id,
    fullName: guest.fullName,
    phone: guest.phone,
    attendanceStatus: replyByGuest.get(guest.id)?.attendance_status ?? null,
    inviteLinkIssuedAt: guest.inviteLinkIssuedAt,
    inviteFirstOpenedAt: guest.inviteFirstOpenedAt,
    inviteLastOpenedAt: guest.inviteLastOpenedAt,
    inviteOpenCount: guest.inviteOpenCount,
    inviteLastResponseAt: guest.inviteLastResponseAt,
    inviteLastResponseStatus: guest.inviteLastResponseStatus,
  }));

  return (
    <main id="main" className="flex-1 py-8 sm:py-12">
      <Container width="wide">
        <BackLink href={`/dashboard/events/${id}`}>חזרה לאירוע</BackLink>

        <PageHeader
          className="mt-4"
          eyebrow="מוזמנים וכלים"
          title={event.title}
          lede="מוסיפים מוזמנים, שולחים לכל אחד קישור אישי, ורואים מי פתח ומי ענה."
          actions={
            <Link
              href={`/e/${event.public_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClass({ variant: 'outline' })}
            >
              <Icon name="eye" />
              צפייה בהזמנה <span className="sr-only">({UI_MESSAGES.a11y.externalLink})</span>
            </Link>
          }
        />

        <section
          aria-label="סיכום רשימת המוזמנים"
          className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          <StatCard
            label="רשומות"
            value={guestRows.length}
            hint="אנשי קשר פעילים"
            icon={<Icon name="contacts" />}
          />
          <StatCard
            label="סה״כ אנשים"
            value={totalPeople}
            hint="לפי הכמות בכל רשומה"
            icon={<Icon name="users" />}
          />
          <StatCard
            label="פתחו הזמנה"
            value={openedInvites}
            hint="קישור אישי שנפתח"
            icon={<Icon name="eye" />}
            progress={guestRows.length === 0 ? null : (openedInvites / guestRows.length) * 100}
          />
          <StatCard
            label="כבר ענו"
            value={answeredInvites}
            hint="מגיעים, לא מגיעים או אולי"
            icon={<Icon name="check-circle" />}
            progress={guestRows.length === 0 ? null : (answeredInvites / guestRows.length) * 100}
          />
        </section>

        <div className="mt-6 space-y-4 sm:mt-8 sm:space-y-6">
          <GuestQuickNav mode="owner" guestCount={guestRows.length} />
          <GuestManagementPanel
            mode="owner"
            eventId={event.id}
            guests={guestRows}
            saved={saved}
            error={error}
            refusedGuestId={guest}
            count={count}
            skipped={skipped}
          />
          {!event.is_active && (
            <Alert tone="warning" title="ההזמנה עדיין בטיוטה">
              קישורים שיישלחו עכשיו לא ייפתחו אצל המוזמנים.{' '}
              <Link href={`/dashboard/events/${id}/edit`} className="font-semibold underline">
                לפרסום ההזמנה
              </Link>
            </Alert>
          )}
          {automaticSending ? (
            <AutomaticWhatsAppSendPanel
              eventId={event.id}
              eventTitle={event.title}
              guests={sendCenterGuests}
              enabled
            />
          ) : (
            <WhatsAppSendCenter
              eventId={event.id}
              eventTitle={event.title}
              guests={sendCenterGuests}
              premium={toolsEnabled}
              initialKind={send === 'reminder' ? 'reminder' : 'invitation'}
            />
          )}
          <PremiumToolsPanel
            eventId={event.id}
            guests={premiumGuests}
            branding={{
              primaryColor: event.brand_primary_color,
              accentColor: event.brand_accent_color,
              logoUrl: event.brand_logo_url,
              invitationStyle: event.invitation_style,
            }}
            isPro={isPro}
            attendeeLimit={attendeeLimit}
            seatingTables={seatingTables}
            snapshots={snapshots}
            locked={!toolsEnabled}
          />
        </div>
      </Container>
    </main>
  );
}

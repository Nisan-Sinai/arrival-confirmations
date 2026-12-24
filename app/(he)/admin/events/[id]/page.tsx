import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { SupabaseClient } from '@supabase/supabase-js';

import { requirePlatformOwner } from '@/app/_lib/platformAdmin';
import { adminTransferCustomerEventAction } from '@/app/actions/manageAdminCustomerEvent';
import { Button, buttonClass } from '@/components/ui/button';
import { Field, Select } from '@/components/ui/field';
import { Alert, Badge, EmptyState } from '@/components/ui/feedback';
import { Icon } from '@/components/ui/icons';
import { Container } from '@/components/ui/layout';
import { BackLink, MetaItem, PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat';
import { UI_MESSAGES } from '@/config/messages';
import { DisclosureSection } from '@/features/admin/DisclosureSection';
import { GuestManagementPanel } from '@/features/admin/GuestManagementPanel';
import { GuestQuickNav } from '@/features/admin/GuestQuickNav';
import { PersonalInviteSendList } from '@/features/admin/PersonalInviteSendList';
import { formatEventDate, formatEventWeekday } from '@/lib/eventDate';
import { fetchAllRows } from '@/lib/server/allRows';
import { createPrivilegedClient } from '@/lib/server/supabase';
import { linkRepliesToGuests } from '@/services/rsvpStats';

export const metadata: Metadata = {
  title: 'ניהול אירוע לקוח',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

interface AdminCustomerEventPageProps {
  readonly params: Promise<{ id: string }>;
  readonly searchParams: Promise<{
    saved?: string;
    error?: string;
    guest?: string;
    count?: string;
    skipped?: string;
  }>;
}

function attendanceLabel(status: string): string {
  if (status === 'attending') return 'מגיע/ה';
  if (status === 'not_attending') return 'לא מגיע/ה';
  return 'אולי';
}

function attendanceTone(status: string): 'success' | 'danger' | 'warning' {
  if (status === 'attending') return 'success';
  if (status === 'not_attending') return 'danger';
  return 'warning';
}

/** The parts of a party that are there; "0 babies" on every line hid the ones with some. */
function headCount(reply: {
  readonly adults_count: number;
  readonly children_count: number;
  readonly babies_count: number;
}): string {
  const parts = [
    [reply.adults_count, 'מבוגר אחד', 'מבוגרים'],
    [reply.children_count, 'ילד אחד', 'ילדים'],
    [reply.babies_count, 'תינוק אחד', 'תינוקות'],
  ] as const;
  return parts
    .filter(([count]) => count > 0)
    .map(([count, one, many]) => (count === 1 ? one : `${count} ${many}`))
    .join(', ');
}

export default async function AdminCustomerEventPage({
  params,
  searchParams,
}: AdminCustomerEventPageProps) {
  await requirePlatformOwner();
  const { id } = await params;
  const { saved = '', error = '', guest = '', count = '', skipped = '' } = await searchParams;
  const privileged = createPrivilegedClient() as unknown as SupabaseClient;

  const { data: event, error: eventError } = await privileged
    .from('events')
    .select(
      'id, owner_user_id, public_id, title, event_type, event_date, ceremony_time, reception_time, venue_name, address, contact_phone, is_active, expected_guests, created_at',
    )
    .eq('id', id)
    .maybeSingle();
  if (eventError || event === null) notFound();

  const [guests, rsvpRows, { data: usersData, error: usersError }] = await Promise.all([
    fetchAllRows('guests', (from, to) =>
      privileged
        .from('guests')
        .select(
          'id, full_name, phone, phone_normalized, email, party_size, table_name, seat_number, notes, checked_in_at, invite_link_issued_at, invite_first_opened_at, invite_last_opened_at, invite_open_count',
        )
        .eq('event_id', id)
        .eq('is_active', true)
        .order('full_name')
        .order('id')
        .range(from, to),
    ),
    fetchAllRows('replies', (from, to) =>
      privileged
        .from('rsvps')
        .select(
          'id, guest_id, full_name, phone, phone_normalized, attendance_status, adults_count, children_count, babies_count, dietary_requirements, notes, submitted_at, updated_at',
        )
        .eq('event_id', id)
        .order('submitted_at', { ascending: false })
        .order('id')
        .range(from, to),
    ),
    privileged.auth.admin.listUsers({ page: 1, perPage: 1_000 }),
  ]);
  if (usersError) throw new Error('Admin event data failed to load');

  const registeredUsers = (usersData.users ?? [])
    .filter(
      (user) =>
        typeof user.email === 'string' &&
        typeof user.email_confirmed_at === 'string' &&
        user.id !== event.owner_user_id,
    )
    .sort((left, right) => (left.email ?? '').localeCompare(right.email ?? ''));

  const ownerEmail =
    event.owner_user_id === null
      ? 'ללא בעלים'
      : (usersData.users.find((user) => user.id === event.owner_user_id)?.email ??
        event.owner_user_id);

  const replyByGuest = new Map(
    linkRepliesToGuests(rsvpRows, guests).map((reply) => [reply.guest_id, reply]),
  );
  const guestRows = guests.map((guest) => ({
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
  const attendingReplies = rsvpRows.filter(
    (response) => response.attendance_status === 'attending',
  ).length;
  const expectedAttendees = rsvpRows.reduce((total, response) => {
    if (response.attendance_status !== 'attending') return total;
    return total + response.adults_count + response.children_count + response.babies_count;
  }, 0);

  return (
    <main id="main" className="flex-1 py-8 sm:py-12">
      <Container width="wide">
        <BackLink href="/admin/events">חזרה לכל הלקוחות והאירועים</BackLink>

        <PageHeader
          className="mt-4"
          badges={
            <>
              <Badge tone="gold">מצב מנהל־על</Badge>
              <Badge tone={event.is_active ? 'success' : 'warning'} dot>
                {event.is_active ? 'הזמנה מפורסמת' : 'טיוטה'}
              </Badge>
            </>
          }
          title={event.title}
          meta={
            <>
              <MetaItem icon={<Icon name="user" />}>
                <span dir="ltr">{ownerEmail}</span>
              </MetaItem>
              <MetaItem icon={<Icon name="calendar" />}>
                יום {formatEventWeekday(event.event_date)}, {formatEventDate(event.event_date)}
              </MetaItem>
              <MetaItem icon={<Icon name="map-pin" />}>
                {event.venue_name} · {event.address}
              </MetaItem>
            </>
          }
          actions={
            <>
              <Link
                href={`/admin/events/${event.id}/edit`}
                className={buttonClass({ variant: 'outline' })}
              >
                <Icon name="edit" />
                עריכת ההזמנה
              </Link>
              <Link
                href={`/admin/events/${event.id}/preview`}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass({ variant: 'outline' })}
              >
                <Icon name="eye" />
                תצוגה מקדימה <span className="sr-only">({UI_MESSAGES.a11y.externalLink})</span>
              </Link>
              <Link
                href={`/admin/plans?q=${event.id}`}
                className={buttonClass({ variant: 'ghost' })}
              >
                <Icon name="credit-card" />
                מסלול ותשלום
              </Link>
            </>
          }
        />

        <section aria-labelledby="admin-event-summary" className="mt-8">
          <h2 id="admin-event-summary" className="sr-only">
            סיכום האירוע
          </h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="מוזמנים פעילים"
              value={guestRows.length}
              icon={<Icon name="contacts" />}
            />
            <StatCard label="תשובות שהתקבלו" value={rsvpRows.length} icon={<Icon name="mail" />} />
            <StatCard label="תשובות מגיעים" value={attendingReplies} tone="success" />
            <StatCard
              label="סה״כ צפויים להגיע"
              value={expectedAttendees}
              emphasis
              icon={<Icon name="users" />}
            />
          </div>
        </section>

        <section aria-labelledby="admin-guests" className="mt-6 space-y-4 sm:mt-8 sm:space-y-6">
          <h2 id="admin-guests" className="sr-only">
            ניהול מוזמנים
          </h2>
          <GuestQuickNav mode="admin" guestCount={guestRows.length} />
          {/* Build and import the guest list first, then send — so the management
              panel (add, import, the list itself) sits above the personal WhatsApp
              send, not under it. */}
          <GuestManagementPanel
            mode="admin"
            eventId={event.id}
            guests={guestRows}
            saved={saved}
            error={error}
            refusedGuestId={guest}
            count={count}
            skipped={skipped}
          />
          <PersonalInviteSendList guests={guestRows} />
        </section>

        <section
          id="admin-rsvps"
          tabIndex={-1}
          aria-labelledby="admin-rsvps-title"
          className="mt-10 scroll-mt-32"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-eyebrow text-accent-strong font-semibold">אישורי הגעה</p>
              <h2
                id="admin-rsvps-title"
                className="text-primary mt-1 text-xl font-bold sm:text-2xl"
              >
                תשובות האורחים
              </h2>
            </div>
            <p className="text-muted-foreground text-sm">{rsvpRows.length} תשובות</p>
          </div>

          {rsvpRows.length === 0 ? (
            <EmptyState
              className="mt-5"
              title="עדיין לא התקבלו תשובות"
              description="כאשר אורחים יאשרו הגעה, התשובות יופיעו כאן גם למנהל המערכת."
            />
          ) : (
            <ul className="mt-4 grid gap-2 lg:grid-cols-2">
              {rsvpRows.map((response) => (
                <li
                  key={response.id}
                  className="border-border bg-card rounded-xl border p-3 sm:px-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-primary leading-snug font-semibold break-words">
                        {response.full_name}
                      </p>
                      <p className="text-muted-foreground mt-0.5 flex flex-wrap gap-x-2 text-xs leading-relaxed">
                        <span dir="ltr">{response.phone}</span>
                        {response.attendance_status !== 'not_attending' && (
                          <span>{headCount(response)}</span>
                        )}
                      </p>
                    </div>
                    <Badge
                      tone={attendanceTone(response.attendance_status)}
                      dot
                      className="shrink-0"
                    >
                      {attendanceLabel(response.attendance_status)}
                    </Badge>
                  </div>
                  {(response.dietary_requirements !== null || response.notes !== null) && (
                    <p className="text-muted-foreground mt-1.5 text-sm break-words">
                      {[response.dietary_requirements, response.notes].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Done once in an event's life, so it waits at the end, closed. */}
        <DisclosureSection
          id="admin-event-owner"
          icon="user"
          title="העברת האירוע ללקוח רשום"
          hint="האירוע יעבור לדשבורד של הלקוח"
          defaultOpen={saved === 'owner-transferred' || error.startsWith('owner-')}
          className="mt-10"
        >
          <p className="text-muted-foreground text-sm leading-relaxed">
            אפשר לבחור לקוח שנרשם ואימת את כתובת האימייל שלו. לאחר ההעברה הוא ינהל את האירוע כרגיל.
          </p>
          <form
            action={adminTransferCustomerEventAction}
            className="mt-4 flex w-full max-w-xl flex-col gap-3 sm:flex-row sm:items-end"
          >
            <input type="hidden" name="eventId" value={event.id} />
            <Field label="לקוח חדש" required className="min-w-0 flex-1">
              <Select name="targetUserId" defaultValue="">
                <option value="" disabled>
                  בחר משתמש לפי אימייל
                </option>
                {registeredUsers.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.email}
                  </option>
                ))}
              </Select>
            </Field>
            <Button type="submit" disabled={registeredUsers.length === 0}>
              העבר אירוע ללקוח
            </Button>
          </form>

          {registeredUsers.length === 0 && (
            <Alert tone="info" className="mt-5">
              אין כרגע משתמש רשום ומאומת אחר שאפשר להעביר אליו את האירוע.
            </Alert>
          )}
          {saved === 'owner-transferred' && (
            <Alert tone="success" className="mt-5">
              האירוע הועבר בהצלחה ללקוח החדש.
            </Alert>
          )}
          {error === 'owner-required' && (
            <Alert tone="error" className="mt-5">
              יש לבחור לקוח לפני העברת האירוע.
            </Alert>
          )}
          {error === 'owner-same' && (
            <Alert tone="error" className="mt-5">
              המשתמש שבחרת כבר מוגדר כבעל האירוע.
            </Alert>
          )}
          {error === 'owner-user' && (
            <Alert tone="error" className="mt-5">
              לא ניתן להעביר את האירוע למשתמש הזה. ודא שהחשבון קיים והאימייל מאומת.
            </Alert>
          )}
          {error === 'owner-transfer' && (
            <Alert tone="error" className="mt-5">
              העברת האירוע נכשלה. רענן את הדף ונסה שוב.
            </Alert>
          )}
        </DisclosureSection>
      </Container>
    </main>
  );
}

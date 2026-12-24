import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getEventLicenses, trialEventLicense } from '@/app/_lib/eventLicenses';
import { getPlanLabel, isMonetizedEvent, type PlanCode } from '@/app/_lib/plans';
import { buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge, EmptyState } from '@/components/ui/feedback';
import { Icon } from '@/components/ui/icons';
import { Container } from '@/components/ui/layout';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat';
import { UI_MESSAGES } from '@/config/messages';
import { getEventTypePreset } from '@/config/eventTypes';
import { Sprig } from '@/features/flowers/Flowers';
import { EventSprig } from '@/features/invite/EventSprig';
import { DateTile } from '@/features/admin/DateTile';
import { EventManagementActions } from '@/features/admin/EventManagementActions';
import {
  daysUntilEvent,
  describeTimeUntilEvent,
  formatEventDate,
  formatEventWeekday,
} from '@/lib/eventDate';
import { resolveRequestOrigin } from '@/lib/server/origin';
import { createUserClient } from '@/lib/server/supabase';
import { supportWhatsAppUrl } from '@/lib/supportContact';

export const metadata: Metadata = {
  title: 'האירועים שלי',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

function licenseTone(status: string): 'success' | 'warning' | 'danger' | 'gold' | 'neutral' {
  if (status === 'active' || status === 'legacy') return 'success';
  if (status === 'trial') return 'gold';
  if (status === 'pending_payment') return 'warning';
  if (status === 'cancelled' || status === 'refunded') return 'danger';
  return 'neutral';
}

/** An event from before the paid plans has nothing to say about a plan but that it is free. */
function licenseLabel(plan: PlanCode, status: string): string {
  if (plan === 'legacy') return 'ללא חיוב';
  return `${getPlanLabel(plan)} · ${licenseStatusLabel(status)}`;
}

function licenseStatusLabel(status: string): string {
  if (status === 'active') return 'פעיל';
  if (status === 'trial') return 'בדיקה';
  if (status === 'pending_payment') return 'ממתין לתשלום';
  if (status === 'cancelled') return 'בוטל';
  if (status === 'refunded') return 'הוחזר';
  return 'פעיל ללא חיוב';
}

export default async function DashboardPage() {
  const supabase = await createUserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user === null) redirect('/login');

  const { data: events } = await supabase
    .from('events')
    .select(
      'id, public_id, title, event_type, event_date, venue_name, is_active, created_at, brand_primary_color, brand_accent_color',
    )
    .order('event_date', { ascending: true });

  const rows = events ?? [];
  const licenses = await getEventLicenses(rows.map((event) => event.id));
  for (const event of rows) {
    const current = licenses.get(event.id);
    if (current?.changedAt === null && isMonetizedEvent(event.created_at)) {
      licenses.set(event.id, trialEventLicense(event.id));
    }
  }

  const origin = await resolveRequestOrigin();
  const whatsappUrl = supportWhatsAppUrl(
    'שלום ניסן, אני רוצה להפעיל מסלול לאירוע שיצרתי במערכת אישורי הגעה.',
  );

  const published = rows.filter((event) => event.is_active).length;
  // The query is oldest first, so an account with a past event opened on it. What a host
  // comes back for is the event ahead of them; the ones behind follow in a quieter list,
  // the most recent first. An event with no date yet is still ahead.
  const isPast = (event: (typeof rows)[number]) => (daysUntilEvent(event.event_date) ?? 0) < 0;
  const upcoming = rows.filter((event) => !isPast(event));
  const past = rows.filter(isPast).reverse();
  const next = upcoming.find((event) => daysUntilEvent(event.event_date) !== null);

  return (
    <main id="main" className="flex-1 py-8 sm:py-12">
      <Container width="app">
        <PageHeader
          eyebrow="לוח הבקרה"
          title="האירועים שלי"
          lede="בוחרים אירוע כדי לראות מי ענה, לערוך את ההזמנה או לשלוח אותה."
          actions={
            rows.length > 0 ? (
              // The bar above carries the same button on a phone, pinned and in reach.
              <Link
                href="/dashboard/events/new"
                className={buttonClass({ className: 'max-sm:hidden' })}
              >
                <Icon name="plus" strokeWidth={2.2} />
                אירוע חדש
              </Link>
            ) : undefined
          }
        />

        {/* With a single event the card below already says all three of these. */}
        {rows.length > 1 && (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:grid-cols-3">
            <StatCard label="אירועים" value={rows.length} icon={<Icon name="calendar" />} />
            <StatCard
              label="מפורסמים"
              value={published}
              hint={
                published === rows.length
                  ? 'כל ההזמנות פתוחות לאורחים'
                  : `${rows.length - published} בטיוטה`
              }
              icon={<Icon name="eye" />}
            />
            <StatCard
              className="col-span-2 max-sm:order-first sm:col-span-1"
              label="האירוע הקרוב"
              value={next === undefined ? '—' : describeTimeUntilEvent(next.event_date)}
              hint={next === undefined ? 'אין אירועים עתידיים' : next.title}
              icon={<Icon name="clock" />}
            />
          </div>
        )}

        {rows.length === 0 ? (
          <EmptyState
            className="mt-10"
            picture={<Sprig bouquet="house" eager sizes="8rem" className="mb-5 w-30" />}
            title="עדיין אין לכם אירועים"
            description="צרו את האירוע הראשון, עצבו אותו ובדקו עד 10 אישורי הגעה ללא תשלום."
            action={
              <Link href="/dashboard/events/new" className={buttonClass({ size: 'lg' })}>
                <Icon name="plus" strokeWidth={2.2} />
                יצירת האירוע הראשון
              </Link>
            }
          />
        ) : (
          <ul className="mt-6 grid grid-cols-1 gap-4 sm:mt-8 lg:grid-cols-2">
            {upcoming.map((event) => {
              const license = licenses.get(event.id);
              const plan = license?.plan ?? 'legacy';
              const status = license?.status ?? 'legacy';
              const needsActivation = status === 'trial' || status === 'pending_payment';

              return (
                <li key={event.id} className="min-w-0">
                  <Card
                    interactive
                    padding="none"
                    className="flex h-full min-w-0 flex-col overflow-clip"
                  >
                    {/* A band across the card where there is room, and a tile beside the title
                        on a phone, where a band would push the actions off the screen. */}
                    <EventSprig
                      wide
                      className="max-sm:hidden"
                      eventType={event.event_type}
                      primaryColor={event.brand_primary_color}
                      accentColor={event.brand_accent_color}
                    />
                    <div className="flex flex-1 flex-col p-5 sm:p-6">
                      <div className="flex items-start gap-4">
                        <EventSprig
                          className="sm:hidden"
                          eventType={event.event_type}
                          primaryColor={event.brand_primary_color}
                          accentColor={event.brand_accent_color}
                        />
                        <DateTile isoDate={event.event_date} className="max-sm:hidden" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone={event.is_active ? 'success' : 'warning'} dot>
                              {event.is_active ? 'מפורסם' : 'טיוטה'}
                            </Badge>
                            <Badge tone={licenseTone(status)}>{licenseLabel(plan, status)}</Badge>
                          </div>
                          <h2 className="text-primary mt-2 text-xl leading-snug font-medium">
                            <Link
                              href={`/dashboard/events/${event.id}`}
                              className="rounded-sm underline-offset-4 hover:underline"
                            >
                              {event.title}
                            </Link>
                          </h2>
                          <p className="text-muted-foreground mt-1 text-sm">
                            {getEventTypePreset(event.event_type).label}
                          </p>
                        </div>
                      </div>

                      <dl className="text-muted-foreground mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
                        <div className="flex items-center gap-1.5">
                          <dt className="sr-only">מתי</dt>
                          <Icon name="calendar" className="text-accent-strong size-4" />
                          <dd>
                            יום {formatEventWeekday(event.event_date)},{' '}
                            {formatEventDate(event.event_date)}
                          </dd>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <dt className="sr-only">איפה</dt>
                          <Icon name="map-pin" className="text-accent-strong size-4" />
                          <dd>{event.venue_name}</dd>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <dt className="sr-only">מתי ביחס להיום</dt>
                          <Icon name="clock" className="text-accent-strong size-4" />
                          <dd className="text-primary font-semibold">
                            {describeTimeUntilEvent(event.event_date)}
                          </dd>
                        </div>
                      </dl>

                      {needsActivation && (
                        <div className="border-accent-strong/25 bg-warning-soft/70 mt-4 flex flex-col gap-3 rounded-xl border p-3.5 text-sm sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <p className="text-accent-foreground font-semibold">
                              {status === 'trial' ? 'האירוע במצב בדיקה' : 'ממתין להפעלת מסלול'}
                            </p>
                            <p className="text-muted-foreground mt-0.5 text-xs leading-relaxed">
                              בדיקה חינמית מוגבלת ל-10 אישורי הגעה. להפעלה מלאה בחרו מסלול וצרו קשר.
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-wrap gap-2">
                            <Link
                              href="/pricing"
                              className={buttonClass({ variant: 'outline', size: 'sm' })}
                            >
                              מסלולים
                            </Link>
                            <a
                              href={whatsappUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={buttonClass({ variant: 'gold', size: 'sm' })}
                            >
                              <Icon name="whatsapp" />
                              הפעלה
                              <span className="sr-only">({UI_MESSAGES.a11y.externalLink})</span>
                            </a>
                          </div>
                        </div>
                      )}

                      <div className="mt-auto">
                        <EventManagementActions
                          eventId={event.id}
                          eventTitle={event.title}
                          publicId={event.public_id}
                          origin={origin}
                        />
                      </div>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}

        {past.length > 0 && (
          <section aria-labelledby="past-events" className="mt-10">
            <h2 id="past-events" className="text-primary text-xl font-medium">
              אירועים שעברו
            </h2>
            <ul className="mt-4 grid grid-cols-1 gap-2 lg:grid-cols-2">
              {past.map((event) => (
                <li
                  key={event.id}
                  className="border-border bg-card/70 flex items-center justify-between gap-3 rounded-2xl border p-3 sm:px-5"
                >
                  <div className="min-w-0">
                    <h3 className="text-primary leading-snug font-medium">
                      <Link
                        href={`/dashboard/events/${event.id}`}
                        className="rounded-sm underline-offset-4 hover:underline"
                      >
                        {event.title}
                      </Link>
                    </h3>
                    <p className="text-muted-foreground mt-0.5 text-sm">
                      {formatEventDate(event.event_date)} · {event.venue_name}
                    </p>
                  </div>
                  <Link
                    href={`/dashboard/events/${event.id}`}
                    className={buttonClass({
                      variant: 'outline',
                      size: 'sm',
                      className: 'shrink-0',
                    })}
                  >
                    פתיחה <span className="sr-only">של {event.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Container>
    </main>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';

import { updateEventLicenseAction } from '@/app/actions/manageLicense';
import { getEventLicenses, trialEventLicense } from '@/app/_lib/eventLicenses';
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  PLAN_CATALOG,
  formatPlanPrice,
  getPlanDefinition,
  getPlanLabel,
  isMonetizedEvent,
  type LicenseStatus,
} from '@/app/_lib/plans';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/field';
import { Alert, Badge, EmptyState } from '@/components/ui/feedback';
import { Icon } from '@/components/ui/icons';
import { Container } from '@/components/ui/layout';
import { PageHeader } from '@/components/ui/page-header';
import { SearchInput } from '@/components/ui/search-input';
import { formatEventDate } from '@/lib/eventDate';
import { createPrivilegedClient } from '@/lib/server/supabase';

export const metadata: Metadata = {
  title: 'ניהול מסלולים ותשלומים',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

function statusLabel(status: string): string {
  if (status === 'trial') return 'בדיקה';
  if (status === 'pending_payment') return 'ממתין לתשלום';
  if (status === 'active') return 'פעיל';
  if (status === 'cancelled') return 'בוטל';
  if (status === 'refunded') return 'הוחזר';
  return 'אירוע קיים';
}

function statusTone(status: string): 'neutral' | 'success' | 'warning' | 'danger' | 'gold' {
  if (status === 'active' || status === 'legacy') return 'success';
  if (status === 'trial') return 'gold';
  if (status === 'pending_payment') return 'warning';
  if (status === 'cancelled' || status === 'refunded') return 'danger';
  return 'neutral';
}

interface AdminPlansPageProps {
  readonly searchParams: Promise<{ q?: string; updated?: string }>;
}

export default async function AdminPlansPage({ searchParams }: AdminPlansPageProps) {
  const { q = '', updated = '' } = await searchParams;
  const query = q.trim().toLowerCase();
  const privileged = createPrivilegedClient();

  const [{ data: events, error }, { data: usersData }] = await Promise.all([
    privileged
      .from('events')
      .select(
        'id, owner_user_id, title, event_date, contact_phone, public_id, is_active, created_at',
      )
      .order('created_at', { ascending: false }),
    privileged.auth.admin.listUsers({ page: 1, perPage: 1_000 }),
  ]);

  if (error) throw new Error(`admin event list failed: ${error.code}`);

  const ownerEmails = new Map(
    (usersData?.users ?? []).map((user) => [user.id, user.email ?? 'ללא אימייל'] as const),
  );
  const eventRows = events ?? [];
  const licenses = await getEventLicenses(eventRows.map((event) => event.id));
  for (const event of eventRows) {
    const current = licenses.get(event.id);
    if (current?.changedAt === null && isMonetizedEvent(event.created_at)) {
      licenses.set(event.id, trialEventLicense(event.id));
    }
  }

  const updatedEvent = updated === '' ? undefined : eventRows.find((event) => event.id === updated);
  const updatedLicense = updatedEvent === undefined ? undefined : licenses.get(updatedEvent.id);

  const matching = eventRows.filter((event) => {
    if (query === '') return true;
    const ownerEmail =
      event.owner_user_id === null ? '' : (ownerEmails.get(event.owner_user_id) ?? '');
    return [event.id, event.public_id, event.title, event.contact_phone ?? '', ownerEmail]
      .join(' ')
      .toLowerCase()
      .includes(query);
  });
  // A payment that has arrived and waits to be recorded is what this page is opened for.
  const awaiting = (event: (typeof matching)[number]) =>
    licenses.get(event.id)?.status === 'pending_payment';
  const filtered = [...matching.filter(awaiting), ...matching.filter((event) => !awaiting(event))];
  const awaitingCount = eventRows.filter(awaiting).length;

  return (
    <main id="main" className="flex-1 py-8 sm:py-12">
      <Container width="wide">
        <PageHeader
          eyebrow="ניהול ידני"
          title="מסלולים ותשלומים"
          lede="אחרי שהתקבל תשלום, פותחים את האירוע, בוחרים מסלול ושומרים. כל שינוי נרשם ביומן שלא ניתן למחיקה."
        />

        <form role="search" className="mt-8 flex max-w-2xl gap-2">
          <SearchInput
            label="חיפוש אירוע"
            name="q"
            defaultValue={q}
            placeholder="שם אירוע, אימייל, טלפון או מזהה"
            className="flex-1"
          />
          <Button type="submit" variant="outline">
            חיפוש
          </Button>
        </form>

        <p className="text-muted-foreground mt-3 flex flex-wrap items-center gap-x-3 text-sm">
          {query === ''
            ? `${eventRows.length} אירועים במערכת`
            : `${filtered.length} מתוך ${eventRows.length} אירועים מתאימים לחיפוש`}
          {awaitingCount > 0 && (
            <span className="text-accent-strong font-semibold">
              {awaitingCount === 1 ? 'אחד ממתין לתשלום' : `${awaitingCount} ממתינים לתשלום`}
            </span>
          )}
          {query !== '' && (
            <Link
              href="/admin/plans"
              className="text-primary rounded-sm font-semibold underline underline-offset-4"
            >
              ניקוי החיפוש
            </Link>
          )}
        </p>

        {updatedEvent !== undefined && updatedLicense !== undefined && (
          <Alert tone="success" className="mt-6" title="המסלול נשמר והמסכים עודכנו בהצלחה.">
            {updatedEvent.title}: {getPlanLabel(updatedLicense.plan)} ·{' '}
            {statusLabel(updatedLicense.status)} · {formatPlanPrice(updatedLicense.priceAgorot)}
          </Alert>
        )}

        {filtered.length === 0 ? (
          <EmptyState
            className="mt-10"
            title="לא נמצאו אירועים"
            description="נסו לחפש לפי שם האירוע, כתובת האימייל, הטלפון או המזהה."
          />
        ) : (
          <ul className="mt-5 space-y-3">
            {filtered.map((event) => {
              const license = licenses.get(event.id);
              const currentPlan = license?.plan ?? 'legacy';
              const currentStatus = license?.status ?? 'legacy';
              const formPlan = currentPlan === 'legacy' ? 'basic' : currentPlan;
              const defaultPrice =
                license?.priceAgorot ?? getPlanDefinition(formPlan)?.priceAgorot ?? 0;
              const ownerEmail =
                event.owner_user_id === null
                  ? 'ללא בעלים'
                  : (ownerEmails.get(event.owner_user_id) ?? event.owner_user_id);

              return (
                <li key={event.id}>
                  <Card padding="none" className="p-4 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
                      <div className="min-w-0">
                        <h2 className="text-primary text-lg leading-snug font-medium">
                          <Link
                            href={`/admin/events/${event.id}`}
                            className="rounded-sm underline-offset-4 hover:underline"
                          >
                            {event.title}
                          </Link>
                        </h2>
                        <p className="text-muted-foreground mt-1 flex flex-wrap gap-x-2 text-sm">
                          <span dir="ltr">{ownerEmail}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatEventDate(event.event_date)}</span>
                          <span aria-hidden="true">·</span>
                          <span dir={event.contact_phone === null ? undefined : 'ltr'}>
                            {event.contact_phone ?? 'ללא טלפון'}
                          </span>
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {currentPlan === 'legacy' ? (
                          <Badge tone="success">ללא חיוב</Badge>
                        ) : (
                          <>
                            <Badge
                              tone={
                                currentPlan === 'premium' || currentPlan === 'pro'
                                  ? 'gold'
                                  : 'neutral'
                              }
                            >
                              {getPlanLabel(currentPlan)} ·{' '}
                              {formatPlanPrice(license?.priceAgorot ?? 0)}
                            </Badge>
                            <Badge tone={statusTone(currentStatus)}>
                              {statusLabel(currentStatus)}
                            </Badge>
                          </>
                        )}
                        {!event.is_active && <Badge tone="warning">הזמנה בטיוטה</Badge>}
                      </div>
                    </div>

                    {/* Seven fields for every event in the system made this page a wall of
                        forms. The one being worked on is open: the only search result, or a
                        payment that is waiting. */}
                    <details
                      open={filtered.length === 1 || awaiting(event) || undefined}
                      className="group border-border mt-4 border-t pt-3"
                    >
                      <summary className="text-primary flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-ring) [&::-webkit-details-marker]:hidden">
                        <Icon
                          name="chevron-down"
                          strokeWidth={2}
                          className="size-4 transition-transform duration-(--duration-base) group-open:rotate-180"
                        />
                        עדכון מסלול ותשלום
                        <span className="sr-only">של {event.title}</span>
                      </summary>
                      <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                        מעבר ממצב בדיקה למסלול בתשלום מפעיל אותו אוטומטית במחיר המחירון, אלא אם הוזן
                        סכום אחר.
                      </p>

                      {/* Keyed by what is saved, so that a change is what the form shows next.
                          Its selects otherwise return to the plan and status they were first
                          drawn with, and the next save quietly put those back. */}
                      <form
                        key={[
                          formPlan,
                          currentStatus,
                          defaultPrice,
                          license?.paymentMethod,
                          license?.paymentReference,
                        ].join('|')}
                        action={updateEventLicenseAction}
                        className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 lg:grid-cols-6 lg:gap-x-4"
                      >
                        <input type="hidden" name="eventId" value={event.id} />
                        <input type="hidden" name="currentPlan" value={formPlan} />
                        <input
                          type="hidden"
                          name="currentPriceAgorot"
                          value={String(defaultPrice)}
                        />
                        <input type="hidden" name="q" value={q} />

                        <Field label="מסלול" className="col-span-2">
                          <Select name="plan" defaultValue={formPlan}>
                            {PLAN_CATALOG.map((plan) => (
                              <option key={plan.code} value={plan.code}>
                                {plan.name} — {formatPlanPrice(plan.priceAgorot)}
                              </option>
                            ))}
                          </Select>
                        </Field>

                        <Field label="סטטוס">
                          <Select
                            name="status"
                            defaultValue={currentStatus === 'legacy' ? 'active' : currentStatus}
                          >
                            {(
                              [
                                'trial',
                                'pending_payment',
                                'active',
                                'cancelled',
                                'refunded',
                              ] as LicenseStatus[]
                            ).map((status) => (
                              <option key={status} value={status}>
                                {statusLabel(status)}
                              </option>
                            ))}
                          </Select>
                        </Field>

                        <Field label="סכום בשקלים">
                          <Input
                            name="price"
                            type="number"
                            min="0"
                            max="10000"
                            step="0.01"
                            defaultValue={defaultPrice / 100}
                          />
                        </Field>

                        <Field label="אמצעי תשלום">
                          <Select
                            name="paymentMethod"
                            defaultValue={license?.paymentMethod ?? 'phone'}
                          >
                            {PAYMENT_METHODS.map((method) => (
                              <option key={method} value={method}>
                                {PAYMENT_METHOD_LABELS[method]}
                              </option>
                            ))}
                          </Select>
                        </Field>

                        <Field label="אסמכתה">
                          <Input
                            name="paymentReference"
                            defaultValue={license?.paymentReference ?? ''}
                          />
                        </Field>

                        <Field label="הערה" className="col-span-2 lg:col-span-4">
                          <Input name="notes" defaultValue={license?.notes ?? ''} />
                        </Field>

                        <div className="col-span-2 flex items-end lg:justify-end">
                          <Button type="submit" className="max-sm:w-full">
                            <Icon name="check" strokeWidth={2.2} />
                            שמירה והפעלת המסלול
                          </Button>
                        </div>
                      </form>

                      <p className="text-muted-foreground mt-4 text-xs leading-relaxed">
                        {license?.changedAt === null || license?.changedAt === undefined
                          ? 'עוד לא עודכן ידנית'
                          : `עודכן לאחרונה ב־${new Intl.DateTimeFormat('he-IL', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                              timeZone: 'Asia/Jerusalem',
                            }).format(new Date(license.changedAt))}`}{' '}
                        · מזהה אירוע{' '}
                        <span className="font-mono break-all" dir="ltr">
                          {event.id}
                        </span>
                      </p>
                    </details>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </Container>
    </main>
  );
}

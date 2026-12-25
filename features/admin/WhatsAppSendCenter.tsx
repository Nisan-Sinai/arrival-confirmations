'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import { Button, buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { Alert } from '@/components/ui/feedback';
import { Icon } from '@/components/ui/icons';
import {
  InviteSendRow,
  SEND_LIST_PAGE,
  type InviteSendGuest,
} from '@/features/admin/InviteSendRow';
import {
  EVENT_DRAFT_REFUSED,
  PERSONAL_INVITE_NOTE_MAX,
  buildPersonalInviteSendPath,
  buildPremiumWhatsAppMessage,
  buildWhatsAppSendUrl,
  filterPremiumCampaignGuests,
  normalizeWhatsAppPhone,
  type PremiumAttendanceStatus,
  type PremiumCampaignScope,
  type PremiumMessageKind,
} from '@/lib/premiumWhatsApp';

/**
 * One WhatsApp sending surface, for both plans.
 *
 * There used to be two: a free "one-by-one" list with per-guest tracking, and a Premium
 * "send centre" with templates and filtering. Once the centre was fixed to send the same
 * personal links, the two did the same core job — send a tracked personal link — and a
 * host looking at both, on one page, could not tell them apart. So they are one surface
 * now: everyone gets the list with each guest's status and a send button; Premium unlocks
 * the control bar above it — message templates, an audience filter, and bulk progress —
 * that operates on the same list. There is no second card to compare against.
 */

export interface SendCenterGuest extends InviteSendGuest {
  /** From the RSVP table, for the audience filter. */
  readonly attendanceStatus: PremiumAttendanceStatus;
}

const PROGRESS_CHANGE_EVENT = 'whatsapp-send-progress-change';
const EMPTY_PROGRESS = '[]';

function subscribeToProgress(onStoreChange: () => void): () => void {
  window.addEventListener('storage', onStoreChange);
  window.addEventListener(PROGRESS_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener('storage', onStoreChange);
    window.removeEventListener(PROGRESS_CHANGE_EVENT, onStoreChange);
  };
}

function readProgressSnapshot(storageKey: string): string {
  try {
    return window.localStorage.getItem(storageKey) ?? EMPTY_PROGRESS;
  } catch {
    return EMPTY_PROGRESS;
  }
}

function parseStoredProgress(snapshot: string): string[] {
  try {
    const parsed: unknown = JSON.parse(snapshot);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function announceProgressChange(): void {
  window.dispatchEvent(new Event(PROGRESS_CHANGE_EVENT));
}

export function WhatsAppSendCenter({
  eventId,
  eventTitle,
  guests,
  premium,
  initialKind = 'invitation',
}: {
  eventId: string;
  eventTitle: string;
  guests: readonly SendCenterGuest[];
  /** What the page was opened for: the event page links here with the reminder chosen. */
  initialKind?: 'invitation' | 'reminder';
  /** Premium/Pro unlock templates, filtering and bulk progress. */
  premium: boolean;
}) {
  const [kind, setKind] = useState<PremiumMessageKind>(initialKind);
  const [scope, setScope] = useState<PremiumCampaignScope>('unanswered');
  const [note, setNote] = useState('');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(SEND_LIST_PAGE);
  const [openingGuestId, setOpeningGuestId] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [bulkGuestIds, setBulkGuestIds] = useState<readonly string[]>([]);
  const [bulkIndex, setBulkIndex] = useState(-1);

  // The page streams in behind its skeleton, so a `#` link has nothing to land on when the
  // browser looks for it and the host is left at the top of the guest list.
  useEffect(() => {
    if (initialKind === 'reminder') {
      document.getElementById('whatsapp-send-center')?.scrollIntoView();
    }
  }, [initialKind]);

  const selectKind = (next: PremiumMessageKind) => {
    setKind(next);
    setScope(next === 'update' || next === 'thanks' ? 'attending' : 'unanswered');
    setVisibleCount(SEND_LIST_PAGE);
    setBulkGuestIds([]);
    setBulkIndex(-1);
  };

  const storageKey = `whatsapp-send-progress:${eventId}:${kind}`;
  const getProgressSnapshot = useCallback(() => readProgressSnapshot(storageKey), [storageKey]);
  const progressSnapshot = useSyncExternalStore(
    subscribeToProgress,
    getProgressSnapshot,
    () => EMPTY_PROGRESS,
  );
  const sentGuestIdList = useMemo(() => parseStoredProgress(progressSnapshot), [progressSnapshot]);
  const sentGuestIds = useMemo(() => new Set(sentGuestIdList), [sentGuestIdList]);

  // Only the Premium controls filter; the free list is every guest, one at a time.
  const shownGuests = premium
    ? filterPremiumCampaignGuests(guests, scope, sentGuestIds, query)
    : guests;
  const answeredCount = guests.filter((guest) => guest.attendanceStatus !== null).length;
  const unansweredCount = guests.length - answeredCount;

  const markSent = (guestId: string) => {
    if (!premium || sentGuestIds.has(guestId)) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify([...sentGuestIdList, guestId]));
      announceProgressChange();
    } catch {
      // The send still opens WhatsApp when browser storage is unavailable.
    }
  };

  const resetProgress = () => {
    try {
      window.localStorage.removeItem(storageKey);
      announceProgressChange();
    } catch {
      // Storage is an enhancement, not a requirement for sending.
    }
  };

  // A thank-you has no link, so it opens WhatsApp straight from the client and issues no
  // token. Every other message routes through the personal-invite issuer, which mints a
  // per-guest token so the reply lands on their row. The free plan always sends the plain
  // invitation the one-by-one list always sent — no `kind`, so the route keeps its wording.
  const sendHref = (guest: SendCenterGuest): string | null => {
    if (normalizeWhatsAppPhone(guest.phone) === null) return null;
    if (!premium) return `/share/guest/${guest.id}`;
    if (kind === 'thanks') {
      return buildWhatsAppSendUrl(
        guest.phone,
        buildPremiumWhatsAppMessage({ kind, guestName: guest.fullName, eventTitle, inviteUrl: '' }),
      );
    }
    return buildPersonalInviteSendPath({ guestId: guest.id, kind, note });
  };

  const openWhatsApp = async (guest: SendCenterGuest): Promise<boolean> => {
    const href = sendHref(guest);
    if (href === null) return false;

    const isMobile = /Android|iPhone|iPad|iPod/i.test(window.navigator.userAgent);
    // On a phone the app opens over this page and this page waits underneath. On a computer
    // WhatsApp is a web page and took this one's place, and the host came back to a list
    // that had forgotten how far they were. It gets a tab of its own there, opened here
    // because a browser allows that only while it is still handling the click.
    const tab = isMobile ? null : window.open('', '_blank');

    setOpeningGuestId(guest.id);
    setSendError(null);
    try {
      let whatsappUrl = href;
      if (href.startsWith('/share/guest/')) {
        const separator = href.includes('?') ? '&' : '?';
        const response = await fetch(`${href}${separator}format=json`, {
          headers: { Accept: 'application/json' },
        });
        if (response.status === 409) throw new Error('event_unpublished');
        if (!response.ok) throw new Error('invite_link_failed');
        const payload = (await response.json()) as { whatsappUrl?: unknown };
        if (typeof payload.whatsappUrl !== 'string') throw new Error('invalid_whatsapp_url');
        whatsappUrl = payload.whatsappUrl;
      }

      const destination = isMobile
        ? whatsappUrl.replace(/^https:\/\/api\.whatsapp\.com\/send\?/, 'whatsapp://send?')
        : whatsappUrl;
      if (tab === null) window.location.assign(destination);
      else {
        tab.opener = null;
        tab.location.replace(destination);
      }
      markSent(guest.id);
      return true;
    } catch (error) {
      tab?.close();
      setSendError(
        error instanceof Error && error.message === 'event_unpublished'
          ? EVENT_DRAFT_REFUSED
          : 'לא הצלחנו לפתוח את WhatsApp. נסו שוב.',
      );
      return false;
    } finally {
      setOpeningGuestId(null);
    }
  };

  // Whoever this message already went to is not in the queue. A host who left halfway and
  // came back would otherwise start again from the first guest, and every new personal link
  // cancels the one that guest already has.
  const queuedGuests = shownGuests.filter(
    (guest) => normalizeWhatsAppPhone(guest.phone) !== null && !sentGuestIds.has(guest.id),
  );

  const startBulkSend = async () => {
    const firstGuest = queuedGuests[0];
    if (firstGuest === undefined) return;
    setBulkGuestIds(queuedGuests.map((guest) => guest.id));
    setBulkIndex(-1);
    if (await openWhatsApp(firstGuest)) setBulkIndex(0);
  };

  const openNextBulkGuest = async () => {
    // Past anyone taken off the list since the queue was built.
    const nextIndex = bulkGuestIds.findIndex(
      (id, index) => index > bulkIndex && guests.some((guest) => guest.id === id),
    );
    const nextGuest = guests.find((guest) => guest.id === bulkGuestIds[nextIndex]);
    if (nextGuest === undefined) {
      setBulkIndex(bulkGuestIds.length - 1);
      return;
    }
    if (await openWhatsApp(nextGuest)) setBulkIndex(nextIndex);
  };

  const bulkInProgress = bulkGuestIds.length > 0 && bulkIndex < bulkGuestIds.length - 1;
  const bulkCompleted = bulkGuestIds.length > 0 && bulkIndex === bulkGuestIds.length - 1;

  return (
    <Card
      id="whatsapp-send-center"
      tabIndex={-1}
      padding="none"
      className="scroll-mt-32 p-4 sm:p-7"
    >
      <div className="flex items-start gap-3 sm:gap-4">
        <span
          aria-hidden="true"
          className="bg-accent-soft/70 text-accent-strong flex size-10 shrink-0 items-center justify-center rounded-xl sm:size-11"
        >
          <Icon name="whatsapp" className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="text-eyebrow text-accent-strong font-semibold">
            {premium ? 'שליחה ומעקב · WhatsApp' : 'קישורים אישיים · אחד-אחד'}
          </p>
          <h2 className="text-primary mt-1 text-xl font-bold sm:text-2xl">
            שליחה אישית ב־WhatsApp
          </h2>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
            לכל מוזמן קישור משלו. ההודעה נפתחת ב-WhatsApp שלכם כשהיא מוכנה, ואתם לוחצים שם על שליחה
            — בלי חיבור ובלי עלות.
          </p>
        </div>
      </div>

      {premium ? (
        <>
          {/* One strip instead of four tiles: the page already opens with the same head
              counts, and here they are context for the filter under them. */}
          <dl className="border-border divide-border mt-5 grid grid-cols-4 divide-x rounded-xl border py-3 text-center">
            {[
              ['מוזמנים', guests.length],
              ['ענו', answeredCount],
              ['טרם ענו', unansweredCount],
              ['סומנו כנשלחו', sentGuestIds.size],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse justify-end gap-0.5 px-1">
                <dt className="text-muted-foreground text-xs leading-tight">{label}</dt>
                <dd className="text-primary text-lg leading-tight font-bold tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
            <Field label="סוג ההודעה">
              <Select
                value={kind}
                disabled={openingGuestId !== null}
                onChange={(event) => selectKind(event.target.value as PremiumMessageKind)}
              >
                <option value="invitation">הזמנה אישית</option>
                <option value="reminder">תזכורת אישית</option>
                <option value="update">עדכון על שינוי באירוע</option>
                <option value="thanks">תודה אחרי האירוע</option>
              </Select>
            </Field>
            <Field label="קבוצת מוזמנים">
              <Select
                value={scope}
                onChange={(event) => {
                  setScope(event.target.value as PremiumCampaignScope);
                  setVisibleCount(SEND_LIST_PAGE);
                }}
              >
                <option value="unanswered">מי שטרם ענה</option>
                <option value="not_sent">מי שטרם סומן</option>
                <option value="attending">מגיעים או שוקלים</option>
                <option value="all">כל המוזמנים</option>
              </Select>
            </Field>
            <Field label="חיפוש" className="max-md:col-span-2">
              <Input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setVisibleCount(SEND_LIST_PAGE);
                }}
                placeholder="שם או מספר טלפון"
              />
            </Field>
          </div>

          {kind === 'update' && (
            <div className="mt-4">
              <Field
                label="מה השתנה?"
                hint="המשפט הזה נכנס להודעה עצמה, לפני הקישור. לדוגמה: האולם עבר לרחוב הרצל 4."
              >
                <Textarea
                  value={note}
                  maxLength={PERSONAL_INVITE_NOTE_MAX}
                  onChange={(event) => setNote(event.target.value)}
                  rows={2}
                  placeholder="האולם עבר לרחוב הרצל 4"
                />
              </Field>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground text-sm">
              מוצגים {shownGuests.length} מוזמנים · ההתקדמות נשמרת בנפרד לכל סוג הודעה.
            </p>
            {sentGuestIds.size > 0 && (
              <Button type="button" variant="ghost" size="sm" onClick={resetProgress}>
                איפוס סימוני השליחה
              </Button>
            )}
          </div>

          <div className="border-accent/30 bg-accent-soft/25 mt-4 rounded-xl border p-4">
            <p className="text-primary font-semibold">שליחה אחד אחרי השני</p>
            <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
              עוברים על המוזמנים שבסינון, בלי מי שכבר סומן כנשלח. אחרי כל שליחה חוזרים לכאן ופותחים
              את הבא בתור.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              {bulkInProgress ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={openingGuestId !== null}
                  onClick={() => void openNextBulkGuest()}
                >
                  {openingGuestId !== null
                    ? 'פותח WhatsApp…'
                    : `פתיחת המוזמן הבא (${bulkIndex + 2} מתוך ${bulkGuestIds.length})`}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={queuedGuests.length === 0 || openingGuestId !== null}
                  onClick={() => void startBulkSend()}
                >
                  {openingGuestId !== null
                    ? 'פותח WhatsApp…'
                    : `התחלת שליחה לכולם (${queuedGuests.length})`}
                </Button>
              )}
              {bulkCompleted && (
                <span className="text-accent-strong text-sm font-medium">
                  כל המוזמנים בתור נפתחו
                </span>
              )}
            </div>
          </div>
        </>
      ) : (
        // The free plan sends one at a time. The bulk workflow is the upsell, shown here as
        // one line rather than a second competing card.
        <div className="border-accent/30 bg-accent-soft/30 mt-5 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground text-sm leading-relaxed">
            <span className="text-accent-strong font-semibold">Premium:</span> שליחה בכמות עם תבניות
            (תזכורת, עדכון, תודה), סינון של מי שעדיין לא ענה, וזיכרון של מי כבר קיבל.
          </p>
          <Link
            href="/pricing"
            className={buttonClass({ variant: 'outline', size: 'sm', className: 'shrink-0' })}
          >
            שדרוג ל-Premium
          </Link>
        </div>
      )}

      {sendError !== null && (
        <Alert tone="error" className="mt-4">
          {sendError}
        </Alert>
      )}

      {guests.length === 0 ? (
        <p className="text-muted-foreground mt-6">הוסיפו מוזמנים כדי לשלוח קישורים אישיים.</p>
      ) : shownGuests.length === 0 ? (
        <Alert tone="success" className="mt-6">
          אין כרגע מוזמנים שמתאימים לסינון. ייתכן שכל המוזמנים כבר ענו או סומנו כנשלחו.
        </Alert>
      ) : (
        <>
          <ul className="mt-5 grid gap-2 lg:grid-cols-2">
            {shownGuests.slice(0, visibleCount).map((guest) => {
              const href = sendHref(guest);
              const opening = openingGuestId === guest.id;

              return (
                <InviteSendRow
                  key={guest.id}
                  guest={guest}
                  marked={premium && sentGuestIds.has(guest.id)}
                  action={
                    href === null ? (
                      <span className="text-destructive block max-w-24 text-sm leading-snug">
                        מספר הטלפון אינו תקין
                      </span>
                    ) : (
                      <a
                        href={href}
                        aria-disabled={opening}
                        onClick={(event) => {
                          event.preventDefault();
                          if (openingGuestId === null) void openWhatsApp(guest);
                        }}
                        className={buttonClass({ variant: 'secondary', size: 'sm' })}
                      >
                        <Icon name="whatsapp" />
                        {opening
                          ? 'פותח…'
                          : guest.inviteLinkIssuedAt === null
                            ? 'שליחה'
                            : 'שליחה מחדש'}
                        <span className="sr-only"> עבור {guest.fullName}, פתיחה ב־WhatsApp</span>
                      </a>
                    )
                  }
                />
              );
            })}
          </ul>
          {shownGuests.length > visibleCount && (
            <Button
              variant="outline"
              className="mt-3 w-full sm:w-auto"
              onClick={() => setVisibleCount((count) => count + SEND_LIST_PAGE)}
            >
              הצגת עוד מוזמנים ({shownGuests.length - visibleCount} נוספים)
            </Button>
          )}
        </>
      )}
    </Card>
  );
}

import type { ReactNode } from 'react';

import { formatStoredPhoneForDisplay } from '@/lib/phone';
import { cn } from '@/lib/utils';

type ResponseStatus = 'attending' | 'not_attending' | 'maybe';

export interface InviteSendGuest {
  readonly id: string;
  readonly fullName: string;
  readonly phone: string;
  readonly inviteLinkIssuedAt: string | null;
  readonly inviteFirstOpenedAt: string | null;
  readonly inviteLastOpenedAt: string | null;
  readonly inviteOpenCount: number;
  readonly inviteLastResponseAt: string | null;
  readonly inviteLastResponseStatus: ResponseStatus | null;
}

/** How many guests a send list draws before "show more". */
export const SEND_LIST_PAGE = 20;

function formatTrackingDate(value: string | null): string | null {
  if (value === null) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('he-IL', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Jerusalem',
  }).format(date);
}

const RESPONSE: Record<ResponseStatus, { label: string; tone: string }> = {
  attending: { label: 'מגיע/ה', tone: 'text-success' },
  not_attending: { label: 'לא מגיע/ה', tone: 'text-destructive' },
  maybe: { label: 'אולי', tone: 'text-accent-strong' },
};

/** The link → open → answer story of one guest, as the furthest step it has reached. */
function trackingOf(guest: InviteSendGuest): {
  label: string;
  tone: string;
  detail: string | null;
} {
  const lastOpenedAt = formatTrackingDate(guest.inviteLastOpenedAt);
  const opens =
    guest.inviteOpenCount === 0
      ? null
      : guest.inviteOpenCount === 1
        ? 'נפתחה פעם אחת'
        : `נפתחה ${guest.inviteOpenCount} פעמים`;

  if (guest.inviteLastResponseStatus !== null) {
    const answeredAt = formatTrackingDate(guest.inviteLastResponseAt);
    const detail = [answeredAt === null ? null : `תשובה ב־${answeredAt}`, opens].filter(Boolean);
    return {
      ...RESPONSE[guest.inviteLastResponseStatus],
      detail: detail.length === 0 ? null : detail.join(' · '),
    };
  }
  if (opens !== null) {
    return {
      label: 'ההזמנה נפתחה, עוד אין תשובה',
      tone: 'text-accent-strong',
      detail: lastOpenedAt === null ? opens : `${opens} · לאחרונה ב־${lastOpenedAt}`,
    };
  }
  if (guest.inviteLinkIssuedAt !== null) {
    const issuedAt = formatTrackingDate(guest.inviteLinkIssuedAt);
    return {
      label: 'קישור נוצר — טרם נפתח',
      tone: 'text-accent-strong',
      detail: issuedAt === null ? null : `נוצר ב־${issuedAt}`,
    };
  }
  return { label: 'טרם נוצר קישור', tone: 'text-muted-foreground', detail: null };
}

/**
 * One guest in a send list: who, where their invitation stands, and the one button.
 *
 * It was a card of its own with a full-width button, about 200px for each guest, so a
 * list of three hundred was a hundred phone screens. The same facts fit in a row.
 */
export function InviteSendRow({
  guest,
  marked = false,
  action,
}: {
  readonly guest: InviteSendGuest;
  /** The host already opened this guest's message in the current round. */
  readonly marked?: boolean;
  readonly action: ReactNode;
}) {
  const tracking = trackingOf(guest);

  return (
    <li className="border-border bg-card hover:border-border-strong flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors duration-(--duration-fast) sm:px-4">
      <div className="min-w-0">
        <p className="text-primary leading-snug font-semibold break-words">
          {guest.fullName}
          {marked && (
            <span className="bg-accent-soft text-accent-strong ms-2 inline-block rounded-full px-2 py-0.5 align-middle text-xs font-medium">
              סומן כנשלח
            </span>
          )}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs leading-relaxed">
          <span className="text-muted-foreground" dir="ltr">
            {formatStoredPhoneForDisplay(guest.phone)}
          </span>
          <span className={cn('font-semibold', tracking.tone)}>{tracking.label}</span>
        </p>
        {tracking.detail !== null && (
          <p className="text-muted-foreground text-xs leading-relaxed">{tracking.detail}</p>
        )}
      </div>
      <div className="shrink-0">{action}</div>
    </li>
  );
}

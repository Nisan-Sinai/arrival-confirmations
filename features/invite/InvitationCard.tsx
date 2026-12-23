import { TZDate } from '@date-fns/tz';
import { HDate } from '@hebcal/core';
import type { ReactNode } from 'react';

import { buttonClass } from '@/components/ui/button';
import { Icon } from '@/components/ui/icons';
import { EVENT_TIMEZONE } from '@/config/event.config';
import { calendarTitle, getEventTypePreset, invitationHeading } from '@/config/eventTypes';
import { UI_MESSAGES } from '@/config/messages';
import { AddToCalendar } from '@/features/invite/AddToCalendar';
import { Countdown } from '@/features/invite/Countdown';
import { Emblem } from '@/features/invite/Emblem';
import { ornamentThemeFor } from '@/features/invite/ornamentTheme';
import { eventZoneInstant } from '@/lib/eventDate';
import { cn } from '@/lib/utils';
import type { PublicEvent } from '@/repositories/eventRepository';

/**
 * What an invitation says (§5): the blessing, the occasion and the name, when and where,
 * and the way to answer. The papercut arch it stands in is `InvitationStage`.
 *
 * Everything decorative is inline SVG. An invitation opened on cellular data should not
 * wait on artwork, §12 rules out layout shift, and §4.2 rules out external requests on any
 * page that can carry an invitation URL.
 */

const HEBREW_WEEKDAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'] as const;

/**
 * §5: dates render in Asia/Jerusalem unconditionally, never in the viewer's zone.
 * A relative reading the invitation from abroad must not be told 04:00.
 */
function formatGregorian(isoDate: string): { weekday: string; date: string } {
  const zoned = new TZDate(eventZoneInstant(isoDate), EVENT_TIMEZONE);
  const weekday = HEBREW_WEEKDAYS[zoned.getDay()] ?? '';
  const date = new Intl.DateTimeFormat('he-IL', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    timeZone: EVENT_TIMEZONE,
  }).format(zoned);
  return { weekday: `ביום ${weekday}`, date };
}

function formatHebrewDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new HDate(new Date(year!, month! - 1, day!)).renderGematriya(true);
}

const formatTime = (time: string | null): string | null =>
  time === null ? null : time.slice(0, 5);

export function InvitationCard({
  event,
  showRsvpAction = true,
}: {
  event: PublicEvent;
  showRsvpAction?: boolean;
}) {
  const preset = getEventTypePreset(event.event_type);
  // An unlisted occasion has no name of its own to stand between "you are invited to the
  // event of" and the person. There the sentence runs straight into the name, and the
  // heading goes above it.
  const headingFirst = preset.value === 'other';
  const heading = (
    <h1 className="text-primary mt-3 text-2xl sm:mt-4 sm:text-3xl">{invitationHeading(preset)}</h1>
  );
  const { weekday, date } = formatGregorian(event.event_date!);
  const ceremonyTime = formatTime(event.ceremony_time);
  const receptionTime = formatTime(event.reception_time);
  // Resolved here, not in the browser: the countdown must run against Asia/Jerusalem
  // regardless of where the guest's phone thinks it is.
  const countdownTargetMs = eventZoneInstant(event.event_date!, event.ceremony_time ?? '12:00:00');

  return (
    <article className="relative mx-auto w-full max-w-2xl text-center">
      <p className="text-primary/80 text-sm">ב״ה</p>
      <div className="mt-2 sm:mt-3">
        <Emblem theme={ornamentThemeFor(event.event_type)} />
      </div>

      {headingFirst && heading}
      <p className="text-foreground mt-4 text-base leading-relaxed sm:mt-5 sm:text-lg">
        {preset.blessingLine}
        <br />
        {preset.invitationLine}
      </p>

      {/*
        The name is the largest thing on the page and the occasion sits above it. The
        occasion stays the `h1`: it is what the page is, and it is the same on every
        invitation of its kind.
      */}
      {!headingFirst && heading}
      <p className="mt-1 font-[family-name:var(--font-display)] text-[clamp(2.75rem,1.6rem+5.6vw,5.5rem)] leading-[1.1] text-balance text-(--paper-2)">
        {event.honoree_display_name}
      </p>

      {/* When and where, in the order a guest asks: which day, what time, which place. On
          a phone the day and the time share a row, which is what lets the answer button
          land on the first screen with the name still this large. */}
      <div className="mt-7 grid grid-cols-2 items-start gap-x-4 gap-y-6 sm:mt-10 sm:grid-cols-[1fr_auto_1fr] sm:gap-10">
        <Fact lead={weekday} className={cn(ceremonyTime === null && 'max-sm:col-span-2')}>
          {formatHebrewDate(event.event_date!)}
          <br />
          {date}
        </Fact>
        {ceremonyTime !== null ? (
          <Fact lead={ceremonyTime} large>
            {preset.ceremonyTimeLabel}
            {receptionTime !== null && (
              <>
                <br />
                קבלת פנים {receptionTime}
              </>
            )}
          </Fact>
        ) : (
          <span className="max-sm:hidden" />
        )}
        <Fact lead={event.venue_name} className="max-sm:col-span-2">
          {event.address}
        </Fact>
      </div>

      {/* On a phone the invitation is taller than the screen, so the answer is asked for
          here, within the first one, rather than at the foot. */}
      {showRsvpAction && (
        <div className="mt-7 sm:mt-10">
          <a
            href="#rsvp"
            data-rsvp-cta
            className={buttonClass({ size: 'lg', className: 'shadow-lifted' })}
          >
            {UI_MESSAGES.rsvp.submit}
            <Icon name="chevron-down" strokeWidth={2.2} />
          </a>
        </div>
      )}

      <div className="mt-10 sm:mt-12">
        <Countdown targetMs={countdownTargetMs} />
      </div>

      {event.description !== null && (
        <p className="text-foreground mx-auto mt-10 max-w-lg text-base leading-relaxed whitespace-pre-line sm:text-lg">
          {event.description}
        </p>
      )}

      <p className="text-foreground mt-8 text-base">בברכה,</p>
      <p className="text-primary mt-1 font-[family-name:var(--font-display)] text-2xl sm:text-3xl">
        {event.hosts_names}
      </p>

      <div className="mt-9 flex flex-wrap justify-center gap-3">
        {event.waze_url !== null && (
          <a
            className={buttonClass({ variant: 'outline', size: 'sm' })}
            href={event.waze_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            ניווט ב-Waze <span className="sr-only"> ({UI_MESSAGES.a11y.externalLink})</span>
          </a>
        )}
        {event.google_maps_url !== null && (
          <a
            className={buttonClass({ variant: 'outline', size: 'sm' })}
            href={event.google_maps_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Google Maps <span className="sr-only"> ({UI_MESSAGES.a11y.externalLink})</span>
          </a>
        )}
        {/* A guest who confirms three months out has nowhere to put the date except their
            own memory. */}
        <AddToCalendar
          uid={event.public_id!}
          title={calendarTitle(preset, event)}
          date={event.event_date!}
          time={event.ceremony_time}
          venueName={event.venue_name!}
          address={event.address!}
        />
      </div>

      {event.contact_phone !== null && (
        <p className="text-foreground mt-7 text-sm">
          לשאלות:{' '}
          <a
            className="text-primary font-semibold underline underline-offset-2"
            href={`tel:${event.contact_phone.replace(/[^\d+]/g, '')}`}
            dir="ltr"
          >
            {event.contact_phone}
          </a>
        </p>
      )}
    </article>
  );
}

function Fact({
  lead,
  large = false,
  className,
  children,
}: {
  lead: ReactNode;
  large?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <p
        className={cn(
          'text-primary font-[family-name:var(--font-display)] leading-tight',
          'text-[clamp(1.25rem,6vw,1.5rem)] sm:text-3xl',
          large && 'sm:-mt-1.5 sm:text-5xl',
        )}
      >
        {lead}
      </p>
      <p className="text-foreground mt-1.5 leading-relaxed">{children}</p>
    </div>
  );
}

/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from 'react';

import { CornerFlowers, FlowerStrip, Sprig, type Bouquet } from '@/features/flowers/Flowers';
import { InvitationCard } from '@/features/invite/InvitationCard';
import type { EventBranding } from '@/lib/premiumEventTools';
import type { PublicEvent } from '@/repositories/eventRepository';
import { cn } from '@/lib/utils';

/**
 * The invitation: a white sheet with flowers gathered at its corners.
 *
 * The host's three styles are three amounts of flowers. `classic` has them in opposite
 * corners, `modern` in one, and `minimal` is a single bunch laid above the words.
 *
 * The flowers sit beside the text and never under it, and nothing waits for them: the
 * words are in the first frame and the paint runs in around them.
 */
export function InvitationStage({
  event,
  branding,
  bouquet,
  label,
  showRsvpAction = true,
}: {
  event: PublicEvent;
  branding: EventBranding;
  bouquet: Bouquet;
  /** Names the region for assistive technology. */
  label: string;
  showRsvpAction?: boolean;
}) {
  const style = branding.invitationStyle;

  return (
    <section
      aria-label={label}
      className="bg-background @container relative isolate w-full overflow-clip"
    >
      {style !== 'minimal' && (
        <CornerFlowers
          bouquet={bouquet}
          eager
          className="-z-1 w-[min(66cqi,38rem)] @3xl:w-[min(44cqi,38rem)]"
          sizes="(min-width: 768px) 38rem, 66vw"
        />
      )}
      {style === 'classic' && (
        <CornerFlowers
          bouquet={bouquet}
          corner="bottom-left"
          className="-z-1 w-[min(46cqi,30rem)] @3xl:w-[min(36cqi,30rem)]"
          sizes="(min-width: 768px) 30rem, 46vw"
        />
      )}

      <div
        className={cn(
          'mx-auto w-full max-w-3xl px-6 pb-24 sm:px-12 @3xl:pb-28',
          style === 'minimal' ? 'pt-8 @3xl:pt-14' : 'pt-[52cqi] @3xl:pt-28',
        )}
      >
        {style === 'minimal' && (
          <Sprig
            bouquet={bouquet}
            eager
            sizes="8rem"
            className="paint-in mx-auto mb-3 w-28 [--paint-from:50%_100%] sm:w-32"
          />
        )}
        {branding.logoUrl !== null && (
          <img
            src={branding.logoUrl}
            alt="לוגו האירוע"
            width={96}
            height={96}
            className="mx-auto mb-4 size-24 rounded-2xl object-contain"
          />
        )}
        <InvitationCard event={event} showRsvpAction={showRsvpAction} />
      </div>
    </section>
  );
}

/**
 * Where the guest answers: a card on a tint of the invitation's own colour, so the sheet
 * above it ends in an edge. The tint is gone by the time the last flowers grow out of the
 * footer, because they are painted for white paper.
 */
export function RsvpBand({ bouquet, children }: { bouquet: Bouquet; children: ReactNode }) {
  return (
    <div className="from-surface-soft to-background relative isolate w-full overflow-clip bg-linear-to-b from-40% to-80%">
      <div
        id="rsvp"
        className="mx-auto flex w-full max-w-xl scroll-mt-4 flex-col gap-7 px-3 pt-8 sm:pt-16"
      >
        {children}
      </div>
      <FlowerStrip bouquet={bouquet} className="mt-10 sm:mt-14" />
    </div>
  );
}

/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from 'react';

import { InvitationCard } from '@/features/invite/InvitationCard';
import { ArchScene } from '@/features/paper/ArchScene';
import {
  BroadBranch,
  LaceEdge,
  Mirrored,
  OliveBranch,
  Pomegranate,
  Rosette,
} from '@/features/paper/Papercut';
import type { EventBranding } from '@/lib/premiumEventTools';
import type { PublicEvent } from '@/repositories/eventRepository';

/**
 * The invitation, standing in the light of a papercut arch.
 *
 * The host's three styles are three amounts of paper: `classic` is the full papercut,
 * `modern` is the bare arch, and `minimal` is a single sheet.
 */
export function InvitationStage({
  event,
  branding,
  label,
  showRsvpAction = true,
}: {
  event: PublicEvent;
  branding: EventBranding;
  /** Names the region for assistive technology. */
  label: string;
  showRsvpAction?: boolean;
}) {
  const style = branding.invitationStyle;

  return (
    <section aria-label={label} className="relative isolate w-full overflow-clip">
      <ArchScene
        sheets={style === 'minimal' ? 'single' : style === 'modern' ? 'bare' : 'foliage'}
      />
      <div className="mx-auto w-full max-w-3xl px-10 pt-34 pb-28 sm:px-16 sm:pt-44 sm:pb-36">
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
      <LaceEdge className="text-surface-ink absolute inset-x-0 -bottom-px rotate-180" />
    </section>
  );
}

/**
 * The outer sheet carried on under the arch, with the answer on it.
 *
 * The form is a full white card on the darkest colour of the page, because it is the
 * product's one job: whatever the invitation above looks like, this is where the light is.
 */
export function RsvpBand({ children }: { children: ReactNode }) {
  return (
    <div className="bg-surface-ink relative isolate w-full overflow-clip">
      <div aria-hidden="true" className="absolute inset-0 -z-1 text-(--paper-2) max-lg:hidden">
        <Mirrored>
          <Rosette className="top-24 left-[9%] w-9 text-(--paper-4)" />
          <Rosette className="top-72 left-[20%] w-6 text-(--paper-3)" />
          <Rosette className="top-[34rem] left-[6%] w-6 text-(--paper-3)" />
          <OliveBranch className="-bottom-10 left-[15%] w-44 text-(--paper-3)" />
          <BroadBranch className="-bottom-12 -left-6 w-72" />
          <Pomegranate className="bottom-52 left-[13%] w-24 rotate-12 text-(--paper-3)" />
        </Mirrored>
      </div>
      <div
        id="rsvp"
        className="mx-auto flex w-full max-w-xl scroll-mt-4 flex-col gap-6 px-3 pt-6 pb-14 sm:pt-10 sm:pb-24"
      >
        {children}
      </div>
    </div>
  );
}

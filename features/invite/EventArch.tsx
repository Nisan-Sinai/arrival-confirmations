import type { CSSProperties } from 'react';

import { EMBLEM_DRAWING } from '@/features/invite/Emblem';
import { ornamentThemeFor } from '@/features/invite/ornamentTheme';
import { invitationPalette, paletteVariables } from '@/features/invite/palette';
import {
  BroadBranch,
  Mirrored,
  OliveBranch,
  PaperArch,
  PaperSheet,
  Rosette,
} from '@/features/paper/Papercut';
import { cn } from '@/lib/utils';

/**
 * An event's invitation in miniature: its arch, in its colours, with its emblem.
 *
 * The console shows this wherever it names an event, so a host with a brit and a wedding
 * knows which card is which before reading either title. Decoration only: the title, the
 * date and the kind of event are always written beside it.
 */
export function EventArch({
  eventType,
  primaryColor,
  accentColor,
  wide = false,
  className,
}: {
  eventType: string;
  primaryColor: string;
  accentColor: string;
  /** A band across the head of a card, rather than a small upright tile. */
  wide?: boolean;
  className?: string;
}) {
  const palette = invitationPalette(eventType, { primaryColor, accentColor });
  const { Drawing, ratio } = EMBLEM_DRAWING[ornamentThemeFor(eventType)];
  const height = wide ? 4.25 : 2.5;

  return (
    <div
      aria-hidden="true"
      style={paletteVariables(palette) as CSSProperties}
      className={cn(
        'relative isolate flex items-end justify-center overflow-clip print:hidden',
        wide ? 'h-36 pb-4' : 'h-26 w-22 shrink-0 rounded-2xl pb-4',
        className,
      )}
    >
      <PaperArch className={wide ? 'paper-arch-band' : 'paper-arch-mini'}>
        <PaperSheet depth={5} />
        <PaperSheet depth={4} />
        <PaperSheet depth={3}>
          {wide && (
            <Mirrored>
              <OliveBranch className="-bottom-5 left-[calc(var(--edge)-1.75rem)] w-20" />
            </Mirrored>
          )}
        </PaperSheet>
        <PaperSheet depth={2} />
        <PaperSheet depth={1}>
          {wide && (
            <Mirrored>
              <BroadBranch className="-bottom-6 -left-3 w-28 text-(--paper-2)!" />
              <Rosette className="top-5 left-[14%] w-5 text-(--paper-4)!" />
            </Mirrored>
          )}
        </PaperSheet>
      </PaperArch>
      <Drawing
        className="text-(--paper-3)"
        style={{ height: `${height}rem`, width: `${height * ratio}rem` }}
      />
    </div>
  );
}

import { FlowerStrip, Sprig } from '@/features/flowers/Flowers';
import { invitationLook } from '@/features/invite/palette';
import { cn } from '@/lib/utils';

/**
 * An event's own flowers, wherever the console names it, so a host with a brit and a
 * wedding knows which card is which before reading either title. Decoration only: the
 * title, the date and the kind of event are always written beside it.
 */
export function EventSprig({
  eventType,
  primaryColor,
  accentColor,
  wide = false,
  className,
}: {
  eventType: string;
  primaryColor: string;
  accentColor: string;
  /** A row of flowers across the head of a card, rather than a small upright bunch. */
  wide?: boolean;
  className?: string;
}) {
  const { bouquet } = invitationLook(eventType, { primaryColor, accentColor });

  if (wide) {
    return (
      <div className={cn('bg-background overflow-clip pt-3', className)}>
        <FlowerStrip bouquet={bouquet} className="aspect-1400/358 h-auto min-h-32 sm:h-auto" />
      </div>
    );
  }
  return (
    <Sprig
      bouquet={bouquet}
      sizes="6rem"
      className={cn('w-22 shrink-0 sm:w-24 print:hidden', className)}
    />
  );
}

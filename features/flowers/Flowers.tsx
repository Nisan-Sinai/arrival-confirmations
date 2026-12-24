/* eslint-disable @next/next/no-img-element */
import { preload } from 'react-dom';

import type { EventType } from '@/config/eventTypes';
import { cn } from '@/lib/utils';

/**
 * The site's flowers.
 *
 * Watercolours of the country's wildflowers, original to this site and painted by
 * `scripts/flowers`. Four pictures of each bunch cover every use:
 *
 *   - `CornerFlowers`  gathered in a corner of the paper and trailing along both edges
 *   - `Sprig`          a small bunch held in the hand
 *   - `FlowerStrip`    a row growing up from the bottom edge
 *   - `Meadow`         the home page's two plantings, one behind and one in front
 *
 * Plain `<img>` with two widths each, not `next/image`: they are already the right size and
 * format, and an invitation should not wait on an image service, or be billed for one, to
 * show the same picture to every guest.
 *
 * All of them are decoration. What an invitation is for is always written beside them.
 */

/** One for each kind of event, the house's own, and two for hosts who chose their colours. */
export type Bouquet = EventType | 'house' | 'wine' | 'green';

interface FlowerProps {
  readonly bouquet: Bouquet;
  readonly className?: string;
  /** In the first screen: fetched with the page instead of when scrolled to. */
  readonly eager?: boolean;
}

const loading = (eager: boolean) => (eager ? 'eager' : 'lazy');

export function CornerFlowers({
  bouquet,
  className,
  eager = false,
  corner = 'top-right',
  sizes = '(min-width: 1024px) 34rem, 70vw',
}: FlowerProps & {
  /** Physical, not logical: the light on a painting does not change with the language. */
  readonly corner?: 'top-right' | 'top-left' | 'bottom-left' | 'bottom-right';
  readonly sizes?: string;
}) {
  return (
    <span
      aria-hidden="true"
      data-bouquet={bouquet}
      className={cn(
        'pointer-events-none absolute block aspect-square select-none print:hidden',
        corner === 'top-right' && 'top-0 right-0',
        corner === 'top-left' && 'top-0 left-0 -scale-x-100',
        corner === 'bottom-left' && 'bottom-0 left-0 rotate-180',
        corner === 'bottom-right' && 'right-0 bottom-0 -scale-y-100',
        className,
      )}
    >
      <img
        src={`/flowers/corner-${bouquet}-860.webp`}
        srcSet={`/flowers/corner-${bouquet}-480.webp 480w, /flowers/corner-${bouquet}-860.webp 860w`}
        sizes={sizes}
        width={860}
        height={860}
        alt=""
        decoding="async"
        loading={loading(eager)}
        className={cn('size-full max-w-none', eager && 'paint-in')}
      />
    </span>
  );
}

export function Sprig({
  bouquet,
  className,
  eager = false,
  sizes = '10rem',
}: FlowerProps & { readonly sizes?: string }) {
  return (
    <img
      src={`/flowers/sprig-${bouquet}-480.webp`}
      srcSet={`/flowers/sprig-${bouquet}-240.webp 240w, /flowers/sprig-${bouquet}-480.webp 480w`}
      sizes={sizes}
      width={480}
      height={640}
      alt=""
      aria-hidden="true"
      data-bouquet={bouquet}
      decoding="async"
      loading={loading(eager)}
      className={cn('pointer-events-none aspect-3/4 h-auto select-none', className)}
    />
  );
}

/**
 * A row of flowers standing on whatever comes next. On a phone the picture keeps its scale
 * and is cut at the sides, so there are a few whole plants and not a hedge in miniature.
 */
export function FlowerStrip({ bouquet, className, eager = false }: FlowerProps) {
  return (
    <img
      src={`/flowers/strip-${bouquet}-1400.webp`}
      width={1400}
      height={358}
      alt=""
      aria-hidden="true"
      decoding="async"
      loading={loading(eager)}
      className={cn(
        'pointer-events-none block h-44 w-full object-cover object-bottom select-none sm:h-64 lg:aspect-1400/358 lg:h-auto print:hidden',
        className,
      )}
    />
  );
}

/**
 * One planting of the meadow, with a drawing of its own for a phone. The back one is a
 * valley: it climbs at the sides, beside the words, and leaves the middle clear.
 */
export function Meadow({
  layer,
  className,
  eager = false,
}: {
  readonly layer: 'back' | 'front';
  readonly className?: string;
  readonly eager?: boolean;
}) {
  const wide = layer === 'back' ? 1049 : 440;
  const first = eager && layer === 'back';
  if (first) {
    // The largest thing in a phone's first screen. Announced in the `<head>`, it starts
    // with the fonts instead of behind every script on the page.
    preload(`/flowers/meadow-${layer}-narrow-900.webp`, {
      as: 'image',
      type: 'image/webp',
      media: '(max-width: 767px)',
      fetchPriority: 'high',
    });
  }
  return (
    <picture className="contents">
      <source
        media="(max-width: 767px)"
        srcSet={`/flowers/meadow-${layer}-narrow-900.webp`}
        width={900}
        height={layer === 'back' ? 949 : 344}
      />
      <img
        src={`/flowers/meadow-${layer}-2200.webp`}
        width={2200}
        height={wide}
        alt=""
        aria-hidden="true"
        decoding="async"
        loading={loading(eager)}
        fetchPriority={first ? 'high' : undefined}
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-0 w-full max-w-none object-cover object-bottom select-none print:hidden',
          className,
        )}
      />
    </picture>
  );
}

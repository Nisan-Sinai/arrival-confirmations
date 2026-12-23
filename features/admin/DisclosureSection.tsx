'use client';

import { useState, type MouseEvent, type ReactNode } from 'react';

import { Card } from '@/components/ui/card';
import { Icon, type IconName } from '@/components/ui/icons';
import { cn } from '@/lib/utils';

/** Marks the disclosure that belongs to a section, as opposed to one inside its content. */
const SECTION_DISCLOSURE = 'details[data-section-disclosure]';

/**
 * Opens the section a jump link points at, before the browser scrolls to it.
 *
 * A link that lands on a closed row has not taken anyone to the form it promised. Set on
 * the element rather than through React because the link and the section live in
 * different components, and `<details>` already owns this state.
 */
export function revealSection(event: MouseEvent<HTMLAnchorElement>): HTMLElement | null {
  const section = document.getElementById(event.currentTarget.hash.slice(1));
  const disclosure = section?.querySelector<HTMLDetailsElement>(SECTION_DISCLOSURE);
  if (disclosure) disclosure.open = true;
  return section;
}

/**
 * A tool that waits behind one row until it is needed.
 *
 * Every tool on the guest page used to stand open, one under the other, so a host with
 * fourteen guests scrolled past two forms to reach their own list. The row says what the
 * tool is for; the form appears on request. It is a native `<details>`, so it works
 * before the page hydrates and the browser's find-in-page can still look inside.
 *
 * The heading sits beside the summary, not in it: assistive technology exposes a summary
 * as a button and drops any heading inside, which would take the tool out of heading
 * navigation.
 */
export function DisclosureSection({
  id,
  icon,
  title,
  hint,
  defaultOpen = false,
  buildOnOpen = false,
  className,
  children,
}: {
  readonly id: string;
  readonly icon: IconName;
  readonly title: string;
  readonly hint: string;
  readonly defaultOpen?: boolean;
  /**
   * Leaves the content out of the page until the row is first opened. For a tool with a
   * line for each guest: folded away it is out of sight, but the browser still keeps every
   * line of it, and on a list of eight hundred that slows each tap on the page.
   */
  readonly buildOnOpen?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  // Once built it stays, so closing the row does not throw away what was typed in it.
  const [built, setBuilt] = useState(defaultOpen || !buildOnOpen);

  return (
    <section
      id={id}
      tabIndex={-1}
      aria-labelledby={`${id}-title`}
      className={cn('min-w-0 scroll-mt-32', className)}
    >
      <h2 id={`${id}-title`} className="sr-only">
        {title}
      </h2>
      <Card padding="none">
        <details
          data-section-disclosure=""
          open={defaultOpen || undefined}
          // A row opened before the page hydrated has already fired its `toggle`.
          ref={(details) => {
            if (details?.open) setBuilt(true);
          }}
          onToggle={(event) => {
            if (event.currentTarget.open) setBuilt(true);
          }}
          className="group"
        >
          <summary
            className={cn(
              'flex cursor-pointer list-none items-center gap-3 rounded-2xl p-4 sm:gap-4 sm:p-5 [&::-webkit-details-marker]:hidden',
              'hover:bg-secondary/30 transition-colors duration-(--duration-fast)',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-ring)',
            )}
          >
            <span
              aria-hidden="true"
              className="bg-accent-soft/70 text-accent-strong flex size-10 shrink-0 items-center justify-center rounded-xl sm:size-11"
            >
              <Icon name={icon} className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="text-primary block leading-snug font-bold sm:text-lg">{title}</span>
              <span className="text-muted-foreground mt-0.5 block text-sm leading-snug">
                {hint}
              </span>
            </span>
            <Icon
              name="chevron-down"
              strokeWidth={2}
              className="text-muted-foreground size-5 shrink-0 transition-transform duration-(--duration-base) group-open:rotate-180"
            />
          </summary>
          <div className="border-border border-t p-4 pt-5 sm:p-6">{built && children}</div>
        </details>
      </Card>
    </section>
  );
}

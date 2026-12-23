'use client';

import { useId, useState } from 'react';

import { Icon } from '@/components/ui/icons';
import { cn } from '@/lib/utils';

const PREVIEW_COUNT = 4;
const COLLAPSE_THRESHOLD = 5;

export function PlanFeatures({
  planName,
  features,
  highlighted = false,
  showMoreLabel,
  showFewerLabel,
}: {
  planName: string;
  features: readonly string[];
  highlighted?: boolean;
  /** Template containing `{count}` for the number of features hidden on phones. */
  showMoreLabel: string;
  showFewerLabel: string;
}) {
  // Phones only; from `sm` up every feature is visible and the toggle is hidden.
  const [open, setOpen] = useState(false);
  const listId = useId();

  // Hiding a single extra line behind a toggle is worse than showing it.
  const collapsible = features.length > COLLAPSE_THRESHOLD;
  const hiddenCount = features.length - PREVIEW_COUNT;
  const buttonLabel = open ? showFewerLabel : showMoreLabel.replace('{count}', String(hiddenCount));

  return (
    <div className="mt-6 flex-1">
      <ul id={listId} className="text-muted-foreground space-y-3 text-sm">
        {features.map((feature, index) => (
          <li
            key={feature}
            className={cn(
              'flex gap-2.5',
              collapsible && !open && index >= PREVIEW_COUNT && 'max-sm:hidden',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full',
                highlighted
                  ? 'bg-accent-strong text-primary-foreground'
                  : 'bg-accent-soft text-accent-strong',
              )}
            >
              <Icon name="check" strokeWidth={2.4} className="size-3" />
            </span>
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      {collapsible && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((current) => !current)}
          className="text-primary hover:bg-secondary/60 mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors duration-(--duration-fast) ease-(--ease-out) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-ring) sm:hidden"
        >
          <span>{buttonLabel}</span>
          <span className="sr-only"> — {planName}</span>
          <Icon
            name="chevron-down"
            className={cn(
              'size-4 transition-transform duration-(--duration-fast) ease-(--ease-out)',
              open && 'rotate-180',
            )}
          />
        </button>
      )}
    </div>
  );
}

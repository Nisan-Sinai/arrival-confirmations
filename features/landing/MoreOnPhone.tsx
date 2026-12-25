'use client';

import { useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icons';
import { cn } from '@/lib/utils';

/**
 * Part of a grid that a phone keeps behind a button; from `sm` up it is simply there.
 *
 * The items stay in the page either way, so a search engine reads all of them, and
 * `contents` leaves them direct cells of the grid they were written into.
 */
export function MoreOnPhone({
  moreLabel,
  fewerLabel,
  children,
}: {
  moreLabel: string;
  fewerLabel: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className={cn('contents', !open && 'max-sm:hidden')}>{children}</div>
      <Button
        variant="ghost"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="justify-self-center sm:hidden"
      >
        {open ? fewerLabel : moreLabel}
        <Icon
          name="chevron-down"
          className={cn(
            'size-4 transition-transform duration-(--duration-fast)',
            open && 'rotate-180',
          )}
        />
      </Button>
    </>
  );
}

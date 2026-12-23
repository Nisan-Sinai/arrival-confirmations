'use client';

import type { MouseEvent } from 'react';

import { Icon, type IconName } from '@/components/ui/icons';
import { revealSection } from '@/features/admin/DisclosureSection';
import { cn } from '@/lib/utils';

function jumpToSection(event: MouseEvent<HTMLAnchorElement>) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
    return;
  const { hash } = event.currentTarget;
  const section = revealSection(event);
  // A nearby fragment keeps native smooth scrolling. A jump across hundreds of rows
  // goes directly to the section so it cannot be interrupted midway through the list.
  if (!section || Math.abs(section.getBoundingClientRect().top) <= window.innerHeight * 2) return;

  event.preventDefault();
  if (window.location.hash !== hash) window.history.pushState(null, '', hash);
  section.scrollIntoView({ block: 'start', behavior: 'instant' });
  section.focus({ preventScroll: true });
}

/**
 * The sticky quick-jump bar above the guest-management sections.
 *
 * It lives at the page level, not inside {@link GuestManagementPanel}, on purpose: a
 * `position: sticky` element is bound by its own parent's box, and the bar links to
 * the WhatsApp section, which is a sibling panel *below* the management one. Nested inside
 * the panel, the bar vanished the moment the reader scrolled past it into the send
 * section. Rendered as the first child of the wrapper that holds every section it points
 * at, it stays pinned across all of them.
 */
export function GuestQuickNav({
  mode,
  guestCount,
}: {
  readonly mode: 'admin' | 'owner';
  readonly guestCount: number;
}) {
  // Every chip is an equal jump link, styled the same. An earlier version filled the first
  // one as if it were a selected tab, so "הוספה" always looked like the current
  // section when it was only ever an anchor.
  const quickLink = (href: string, label: string, icon: IconName) => (
    <a
      href={href}
      onClick={jumpToSection}
      className={cn(
        'text-primary hover:bg-card inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-1 text-xs font-semibold whitespace-nowrap min-[360px]:px-2 sm:px-3.5 sm:text-sm',
        'transition-[background-color,color] duration-(--duration-fast)',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--color-ring)',
      )}
    >
      <Icon name={icon} className="size-4 max-sm:hidden" />
      {label}
    </a>
  );

  return (
    // One short word each, in the order the sections appear, so the whole bar is a single
    // row on a phone: it is pinned over the list, and every extra row hides a guest. A
    // narrower screen still wraps rather than scrolling links out of sight. The solid
    // background (no backdrop blur) keeps it cheap to repaint while the list scrolls.
    <nav
      aria-label="פעולות מהירות לניהול המוזמנים"
      className="border-border bg-secondary shadow-paper sticky top-[4.5rem] z-10 rounded-2xl border p-1.5"
    >
      <div className="flex flex-wrap justify-between gap-0.5 sm:justify-start sm:gap-1">
        {quickLink('#manual-add', 'הוספה', 'user-plus')}
        {quickLink('#phone-import', 'ייבוא', 'upload')}
        {quickLink('#guest-list', `הרשימה (${guestCount})`, 'users')}
        {quickLink('#whatsapp-send-center', 'WhatsApp', 'whatsapp')}
        {mode === 'owner'
          ? quickLink('#advanced-tools', 'כלים', 'sparkles')
          : quickLink('#admin-rsvps', 'תשובות', 'mail')}
      </div>
    </nav>
  );
}

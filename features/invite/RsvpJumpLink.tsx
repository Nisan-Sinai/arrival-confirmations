'use client';

import { useEffect, useState } from 'react';

import { buttonClass } from '@/components/ui/button';
import { Icon } from '@/components/ui/icons';

/**
 * "Reply" within reach of a thumb, for as long as there is something to reply to.
 *
 * On a phone the invitation is two screens tall and its own button is at the bottom of it,
 * so a guest who opens the link sees a beautiful card and no sign that an answer is
 * wanted. This link floats between the two corner buttons until the form, or the card's
 * own button, is on screen, and then gets out of the way.
 *
 * It appears only from the client, and that is safe: it is a shortcut to an anchor the
 * card already links to, so a guest without JavaScript loses nothing.
 */
export function RsvpJumpLink() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const form = document.getElementById('rsvp');
    if (form === null || typeof IntersectionObserver === 'undefined') return;

    const onScreen = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) onScreen.add(entry.target);
        else onScreen.delete(entry.target);
      }
      const formIsBelow = form.getBoundingClientRect().top > 0;
      const answered = form.querySelector('[data-rsvp-answered]') !== null;
      setVisible(onScreen.size === 0 && formIsBelow && !answered);
    });

    observer.observe(form);
    const cardButton = document.querySelector('[data-rsvp-cta]');
    if (cardButton !== null) observer.observe(cardButton);
    return () => observer.disconnect();
  }, []);

  if (!visible) return null;

  return (
    // The side padding is the width of the two floating corner buttons. Only the link
    // itself takes taps, so the strip beside it never swallows one meant for the card.
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-[var(--z-sticky)] flex justify-center px-20 lg:hidden print:hidden">
      <a
        href="#rsvp"
        className={buttonClass({ className: 'enter shadow-lifted pointer-events-auto' })}
      >
        לאישור הגעה
        <Icon name="chevron-down" strokeWidth={2} />
      </a>
    </div>
  );
}

import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RsvpJumpLink } from '@/features/invite/RsvpJumpLink';

/**
 * The floating "reply" shortcut on a phone.
 *
 * It has one way to be useful and three ways to be in the way: over the form, beside the
 * card's own button, and after the guest has already answered.
 */
let notify: (entries: { target: Element; isIntersecting: boolean }[]) => void;

beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: typeof notify) {
        notify = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => vi.unstubAllGlobals());

function renderPage({ answered = false, formTop = 1800 } = {}) {
  render(
    <>
      <a href="#rsvp" data-rsvp-cta>
        card button
      </a>
      <div id="rsvp">{answered && <span data-rsvp-answered />}</div>
      <RsvpJumpLink />
    </>,
  );
  const form = document.getElementById('rsvp')!;
  vi.spyOn(form, 'getBoundingClientRect').mockReturnValue({ top: formTop } as DOMRect);
  return { form, cardButton: screen.getByText('card button') };
}

const link = () => screen.queryByRole('link', { name: 'לאישור הגעה' });

describe('RsvpJumpLink', () => {
  it('leads to the form while neither it nor the card button is on screen', () => {
    const { form, cardButton } = renderPage();
    expect(link()).not.toBeInTheDocument();

    act(() =>
      notify([
        { target: form, isIntersecting: false },
        { target: cardButton, isIntersecting: false },
      ]),
    );

    expect(link()).toHaveAttribute('href', '#rsvp');
  });

  it('steps aside for the card button, and comes back after it', () => {
    const { cardButton } = renderPage();

    act(() => notify([{ target: cardButton, isIntersecting: true }]));
    expect(link()).not.toBeInTheDocument();

    act(() => notify([{ target: cardButton, isIntersecting: false }]));
    expect(link()).toBeInTheDocument();
  });

  it('stays away once the guest has scrolled past the form', () => {
    const { form } = renderPage({ formTop: -900 });

    act(() => notify([{ target: form, isIntersecting: false }]));

    expect(link()).not.toBeInTheDocument();
  });

  it('does not ask again after an answer', () => {
    const { form } = renderPage({ answered: true });

    act(() => notify([{ target: form, isIntersecting: false }]));

    expect(link()).not.toBeInTheDocument();
  });
});

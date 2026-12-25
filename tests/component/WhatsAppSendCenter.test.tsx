import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WhatsAppSendCenter, type SendCenterGuest } from '@/features/admin/WhatsAppSendCenter';

function guest(overrides: Partial<SendCenterGuest> = {}): SendCenterGuest {
  return {
    id: 'g1',
    fullName: 'דוד כהן',
    phone: '050-1234567',
    attendanceStatus: null,
    inviteLinkIssuedAt: null,
    inviteFirstOpenedAt: null,
    inviteLastOpenedAt: null,
    inviteOpenCount: 0,
    inviteLastResponseAt: null,
    inviteLastResponseStatus: null,
    ...overrides,
  };
}

function sendLink() {
  return screen.getByRole('link', { name: /^שליחה/ });
}

beforeEach(() => {
  try {
    window.localStorage.clear();
  } catch {
    // jsdom always provides storage; the guard mirrors the component's own.
  }
});

afterEach(() => vi.unstubAllGlobals());

describe('WhatsAppSendCenter', () => {
  it('sends the plain personal link one-by-one on the free plan, with no controls', () => {
    render(
      <WhatsAppSendCenter eventId="e1" eventTitle="הברית" guests={[guest()]} premium={false} />,
    );

    // The free plan never routes through a template — the route keeps its own wording.
    expect(sendLink()).toHaveAttribute('href', '/share/guest/g1');
    // Keep the hand-off in the current tab. Opening the issuing route in a new tab leaves
    // an about:blank tab behind on iOS and in WhatsApp's embedded browser.
    expect(sendLink()).not.toHaveAttribute('target');
    // No message-type / audience controls on the free plan; the bulk workflow is the upsell.
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.getByRole('link', { name: 'שדרוג ל-Premium' })).toBeInTheDocument();
  });

  it('routes an invitation through the personal-link issuer on Premium', () => {
    render(<WhatsAppSendCenter eventId="e1" eventTitle="הברית" guests={[guest()]} premium />);

    expect(sendLink()).toHaveAttribute('href', '/share/guest/g1?kind=invitation');
    // Premium reveals the controls.
    expect(screen.getAllByRole('combobox').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'התחלת שליחה לכולם (1)' })).toBeInTheDocument();
  });

  it('opens on the reminder, for those who have not answered, when linked to for that', () => {
    // jsdom has no layout, so it has no scrollIntoView either.
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = scrolled;
    render(
      <WhatsAppSendCenter
        eventId="e1"
        eventTitle="הברית"
        guests={[guest(), guest({ id: 'g2', fullName: 'שרה כהן', attendanceStatus: 'attending' })]}
        premium
        initialKind="reminder"
      />,
    );

    expect(sendLink()).toHaveAttribute('href', '/share/guest/g1?kind=reminder');
    expect(screen.getByRole('button', { name: 'התחלת שליחה לכולם (1)' })).toBeInTheDocument();
    expect(scrolled).toHaveBeenCalledOnce();
  });

  it('builds the bulk-send queue from the currently filtered unsent guests', async () => {
    window.localStorage.setItem('whatsapp-send-progress:e1:invitation', JSON.stringify(['g1']));
    render(
      <WhatsAppSendCenter
        eventId="e1"
        eventTitle="הברית"
        guests={[guest(), guest({ id: 'g2', fullName: 'שרה כהן', phone: '050-7654321' })]}
        premium
      />,
    );

    const selects = screen.getAllByRole('combobox');
    const scopeSelect = selects[1];
    if (scopeSelect === undefined) throw new Error('the audience select is missing');
    await userEvent.selectOptions(scopeSelect, 'not_sent');

    expect(screen.getByRole('button', { name: 'התחלת שליחה לכולם (1)' })).toBeInTheDocument();
    expect(screen.getByText('שרה כהן')).toBeInTheDocument();
    expect(screen.queryByText('דוד כהן')).toBeNull();
  });

  it('retries the same guest when the bulk sender fails to prepare a personal link', async () => {
    const request = vi.fn(async (_url: string) => new Response(null, { status: 503 }));
    vi.stubGlobal('fetch', request);
    render(
      <WhatsAppSendCenter
        eventId="e1"
        eventTitle="הברית"
        guests={[guest(), guest({ id: 'g2', fullName: 'שרה כהן' })]}
        premium
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'התחלת שליחה לכולם (2)' }));
    const retry = await screen.findByRole('button', { name: 'פתיחת המוזמן הבא (1 מתוך 2)' });
    await userEvent.click(retry);
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    expect(request.mock.calls.map((args) => args[0])).toEqual([
      '/share/guest/g1?kind=invitation&format=json',
      '/share/guest/g1?kind=invitation&format=json',
    ]);
    expect(screen.queryByText('כל המוזמנים בתור נפתחו')).not.toBeInTheDocument();
  });

  it('sends a thank-you straight to WhatsApp with no token', async () => {
    render(
      <WhatsAppSendCenter
        eventId="e1"
        eventTitle="הברית"
        guests={[guest({ attendanceStatus: 'attending' })]}
        premium
      />,
    );

    const [kindSelect] = screen.getAllByRole('combobox');
    if (kindSelect === undefined) throw new Error('the message-kind select is missing');
    await userEvent.selectOptions(kindSelect, 'thanks');

    const href = sendLink().getAttribute('href') ?? '';
    expect(href).toContain('https://api.whatsapp.com/send');
    expect(href).not.toContain('/share/guest/');
  });

  it('shows each guest their tracking status on both plans', () => {
    render(
      <WhatsAppSendCenter
        eventId="e1"
        eventTitle="הברית"
        guests={[guest({ inviteLinkIssuedAt: '2026-09-03T09:05:00.000Z' })]}
        premium={false}
      />,
    );

    const row = screen.getByRole('listitem');
    expect(within(row).getByText('קישור נוצר — טרם נפתח')).toBeInTheDocument();
  });

  it('draws a long list a page at a time, while the send queue still holds everyone', async () => {
    const many = Array.from({ length: 45 }, (_, index) =>
      guest({ id: `g${index}`, fullName: `מוזמן ${index}` }),
    );
    render(<WhatsAppSendCenter eventId="e1" eventTitle="הברית" guests={many} premium />);

    expect(screen.getAllByRole('listitem')).toHaveLength(20);
    expect(screen.getByRole('button', { name: 'התחלת שליחה לכולם (45)' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'הצגת עוד מוזמנים (25 נוספים)' }));
    await userEvent.click(screen.getByRole('button', { name: 'הצגת עוד מוזמנים (5 נוספים)' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(45);
    expect(screen.queryByRole('button', { name: /הצגת עוד/ })).toBeNull();
  });

  it('shows how far each invitation has come, in one line', () => {
    render(
      <WhatsAppSendCenter
        eventId="e1"
        eventTitle="הברית"
        guests={[
          guest({ id: 'a', fullName: 'אחת', inviteOpenCount: 1 }),
          guest({
            id: 'b',
            fullName: 'שתיים',
            inviteOpenCount: 3,
            inviteLastResponseStatus: 'not_attending',
            inviteLastResponseAt: 'not a date',
          }),
          guest({ id: 'c', fullName: 'שלוש' }),
        ]}
        premium={false}
      />,
    );

    const [opened, answered, untouched] = screen.getAllByRole('listitem');
    expect(opened).toHaveTextContent('ההזמנה נפתחה, עוד אין תשובה');
    expect(opened).toHaveTextContent('נפתחה פעם אחת');
    expect(answered).toHaveTextContent('לא מגיע/ה');
    // A date the server could not make sense of is left out, never printed as broken.
    expect(answered).toHaveTextContent('נפתחה 3 פעמים');
    expect(answered).not.toHaveTextContent('Invalid');
    expect(untouched).toHaveTextContent('טרם נוצר קישור');
  });

  it('refuses an unreachable number rather than building a broken send', () => {
    render(
      <WhatsAppSendCenter
        eventId="e1"
        eventTitle="הברית"
        guests={[guest({ phone: '123' })]}
        premium
      />,
    );

    expect(screen.queryByRole('link', { name: /^שליחה/ })).toBeNull();
    expect(screen.getByText('מספר הטלפון אינו תקין')).toBeInTheDocument();
  });

  describe('one after another, on a computer', () => {
    const list = [guest(), guest({ id: 'g2', fullName: 'שרה כהן', phone: '050-7654321' })];
    const tab = { opener: {} as unknown, location: { replace: vi.fn() }, close: vi.fn() };

    beforeEach(() => {
      vi.clearAllMocks();
      vi.stubGlobal(
        'open',
        vi.fn(() => tab),
      );
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => Response.json({ whatsappUrl: 'https://api.whatsapp.com/send?phone=1' })),
      );
    });

    it('opens WhatsApp beside the list, and goes on from there after a reload', async () => {
      const page = <WhatsAppSendCenter eventId="e1" eventTitle="הברית" guests={list} premium />;
      const { unmount } = render(page);
      await userEvent.click(screen.getByRole('button', { name: 'התחלת שליחה לכולם (2)' }));

      await screen.findByRole('button', { name: 'פתיחת המוזמן הבא (2 מתוך 2)' });
      expect(tab.location.replace).toHaveBeenCalledWith('https://api.whatsapp.com/send?phone=1');
      expect(tab.opener).toBeNull();

      unmount();
      render(page);
      await userEvent.click(screen.getByRole('button', { name: 'התחלת שליחה לכולם (1)' }));
      expect(fetch).toHaveBeenLastCalledWith(
        '/share/guest/g2?kind=invitation&format=json',
        expect.anything(),
      );
    });

    it('passes over a guest who was taken off the list meanwhile', async () => {
      const { rerender } = render(
        <WhatsAppSendCenter eventId="e1" eventTitle="הברית" guests={list} premium />,
      );
      await userEvent.click(screen.getByRole('button', { name: 'התחלת שליחה לכולם (2)' }));
      rerender(
        <WhatsAppSendCenter eventId="e1" eventTitle="הברית" guests={list.slice(0, 1)} premium />,
      );
      await userEvent.click(screen.getByRole('button', { name: /פתיחת המוזמן הבא/ }));

      expect(await screen.findByText('כל המוזמנים בתור נפתחו')).toBeInTheDocument();
      expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('says why nothing was sent for a draft, and leaves no empty tab behind', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => Response.json({ error: 'event_unpublished' }, { status: 409 })),
      );
      render(<WhatsAppSendCenter eventId="e1" eventTitle="הברית" guests={list} premium />);
      await userEvent.click(screen.getByRole('button', { name: 'התחלת שליחה לכולם (2)' }));

      expect(await screen.findByRole('alert')).toHaveTextContent('ההזמנה עדיין בטיוטה');
      expect(tab.close).toHaveBeenCalled();
    });
  });
});

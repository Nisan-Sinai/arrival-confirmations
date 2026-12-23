import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { DisclosureSection } from '@/features/admin/DisclosureSection';
import { GuestQuickNav } from '@/features/admin/GuestQuickNav';

function targets(): (string | null)[] {
  return screen.getAllByRole('link').map((link) => link.getAttribute('href'));
}

describe('GuestQuickNav', () => {
  it('links to every section of the host page, in the order the sections appear', () => {
    render(<GuestQuickNav mode="owner" guestCount={809} />);

    expect(
      screen.getByRole('navigation', { name: 'פעולות מהירות לניהול המוזמנים' }),
    ).toBeInTheDocument();
    expect(targets()).toEqual([
      '#manual-add',
      '#phone-import',
      '#guest-list',
      '#whatsapp-send-center',
      '#advanced-tools',
    ]);
    // The count rides in the list link so it stays visible while scrolling.
    expect(screen.getByRole('link', { name: 'הרשימה (809)' })).toHaveAttribute(
      'href',
      '#guest-list',
    );
  });

  it('offers the platform admin the replies instead of the paid tools', () => {
    render(<GuestQuickNav mode="admin" guestCount={3} />);

    expect(targets()).toContain('#admin-rsvps');
    expect(targets()).not.toContain('#advanced-tools');
  });

  it('opens a closed section before jumping to it, and leaves rows inside a section alone', async () => {
    render(
      <>
        <GuestQuickNav mode="owner" guestCount={1} />
        <DisclosureSection id="manual-add" icon="user-plus" title="מוזמן חדש" hint="שם וטלפון">
          <p>הטופס</p>
        </DisclosureSection>
        <section id="guest-list">
          <details>
            <summary>דוד כהן</summary>
          </details>
        </section>
      </>,
    );
    const [form, row] = [...document.querySelectorAll('details')];
    expect(form).not.toHaveAttribute('open');

    await userEvent.click(screen.getByRole('link', { name: 'הוספה' }));
    expect(form).toHaveAttribute('open');

    // The list itself holds one disclosure per guest; a jump to it must not open the first.
    await userEvent.click(screen.getByRole('link', { name: /הרשימה/ }));
    expect(row).not.toHaveAttribute('open');
  });
});

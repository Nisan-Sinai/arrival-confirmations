import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PlanButtons, ReplyQuotaAlert } from '@/features/admin/PlanActivation';

const target = {
  eventTitle: 'החתונה של נועה',
  publicId: 'AbCdEf123456',
  accountEmail: 'dana@example.com',
};
const messages = () =>
  screen
    .getAllByRole('link')
    .map((link) => new URL(link.getAttribute('href')!).searchParams.get('text')!);

describe('asking for a plan', () => {
  it('writes the plan, the event and the account into the message', () => {
    render(<PlanButtons license={{ plan: 'trial', status: 'trial' }} {...target} />);

    expect(messages()).toHaveLength(3);
    expect(messages()[0]).toBe(
      'שלום ניסן, אני רוצה להפעיל מסלול במערכת אישורי הגעה.\nמסלול: Basic\nאירוע: החתונה של נועה\nמזהה האירוע: AbCdEf123456\nהחשבון שלי: dana@example.com',
    );
  });

  it('offers only what holds more than the plan that is on', () => {
    render(<PlanButtons license={{ plan: 'premium', status: 'active' }} {...target} />);
    expect(messages()).toHaveLength(1);
    expect(messages()[0]).toContain('מסלול: Pro');
  });

  it('keeps to the plan that was chosen while it waits for its payment', () => {
    render(<PlanButtons license={{ plan: 'basic', status: 'pending_payment' }} {...target} />);
    expect(messages()).toHaveLength(1);
    expect(messages()[0]).toContain('מסלול: Basic');
  });

  it('leaves the account out when it has no address', () => {
    render(
      <PlanButtons
        license={{ plan: 'premium', status: 'active' }}
        {...target}
        accountEmail={undefined}
      />,
    );
    expect(messages()[0]).not.toContain('החשבון שלי');
  });
});

describe('the warning about replies', () => {
  const show = (
    state: 'open' | 'near' | 'full' | 'closed',
    plan: 'trial' | 'basic' | 'pro' = 'basic',
  ) =>
    render(
      <ReplyQuotaAlert
        quota={{ used: 280, limit: 300, state }}
        license={{ plan, status: state === 'closed' ? 'cancelled' : 'active' }}
        {...target}
      />,
    );

  it('says nothing while there is room', () => {
    expect(show('open').container).toBeEmptyDOMElement();
  });

  it('says how much is left, and that guests are being turned away', () => {
    show('near').unmount();
    show('full');
    expect(screen.getByText('המכסה מלאה, ואורחים חדשים לא יכולים לענות')).toBeInTheDocument();
    expect(screen.getByText(/התקבלו 280 מתוך 300/)).toBeInTheDocument();
  });

  it('says that nobody can reply while the plan is off', () => {
    show('closed');
    expect(screen.getByText('האירוע לא מקבל תשובות חדשות')).toBeInTheDocument();
    expect(messages()).toHaveLength(3);
  });

  it('has a way forward on the largest plan too', () => {
    show('full', 'pro');
    expect(messages()).toHaveLength(1);
    expect(messages()[0]).toContain('יותר תשובות');
  });
});

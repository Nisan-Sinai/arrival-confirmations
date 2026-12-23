import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { getPlanCatalog } from '@/app/_lib/plans';
import { PlanFeatures } from '@/features/pricing/PlanFeatures';
import { PricingCards } from '@/features/pricing/PricingCards';
import { locales } from '@/lib/i18n';

describe('PricingCards', () => {
  it('renders every feature in the DOM in both locales', () => {
    for (const locale of locales) {
      const { unmount } = render(<PricingCards locale={locale} />);

      for (const plan of getPlanCatalog(locale)) {
        for (const feature of plan.features) {
          expect(screen.getByText(feature)).toBeInTheDocument();
        }
      }

      unmount();
    }
  });

  it('shows the remaining feature count and plan name on long lists in both locales', () => {
    const { unmount } = render(<PricingCards locale="he" />);

    expect(screen.getByRole('button', { name: /עוד 6 דברים שכלולים.*Premium/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.getByRole('button', { name: /עוד 7 דברים שכלולים.*Pro/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.queryByRole('button', { name: /Basic/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /בדיקה חינמית/ })).not.toBeInTheDocument();

    unmount();

    render(<PricingCards locale="en" />);

    expect(screen.getByRole('button', { name: /6 more included.*Premium/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.getByRole('button', { name: /7 more included.*Pro/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.queryByRole('button', { name: /Basic/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Free trial/ })).not.toBeInTheDocument();
  });

  it('toggles aria-expanded and max-sm:hidden on features after the first four', async () => {
    const user = userEvent.setup();
    render(<PricingCards locale="en" />);

    const button = screen.getByRole('button', { name: /6 more included.*Premium/ });
    const listId = button.getAttribute('aria-controls');
    expect(listId).toBeTruthy();

    const list = document.getElementById(listId!);
    expect(list).not.toBeNull();

    const items = Array.from(list!.querySelectorAll('li'));
    expect(items).toHaveLength(10);

    for (const item of items.slice(0, 4)) {
      expect(item).not.toHaveClass('max-sm:hidden');
    }
    for (const item of items.slice(4)) {
      expect(item).toHaveClass('max-sm:hidden');
    }

    await user.click(button);

    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(button).toHaveAccessibleName(/Show fewer.*Premium/);
    for (const item of items) {
      expect(item).not.toHaveClass('max-sm:hidden');
    }

    await user.click(button);

    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveAccessibleName(/6 more included.*Premium/);
    for (const item of items.slice(4)) {
      expect(item).toHaveClass('max-sm:hidden');
    }
  });

  it('renders no button when a plan has five or fewer features', () => {
    render(
      <PlanFeatures
        planName="Basic"
        features={['One', 'Two', 'Three', 'Four', 'Five']}
        showMoreLabel="{count} more included"
        showFewerLabel="Show fewer"
      />,
    );

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    for (const item of screen.getAllByRole('listitem')) {
      expect(item).not.toHaveClass('max-sm:hidden');
    }
  });
});

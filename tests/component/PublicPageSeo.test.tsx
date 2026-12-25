import { formatPlanPrice, getPlanCatalog } from '@/app/_lib/plans';
import { appConfig } from '@/config/event.config';
import { buildLandingMetadata } from '@/features/landing/LandingPage';
import { buildTermsMetadata, TermsPageBody } from '@/features/legal/TermsPageBody';
import { buildPrivacyMetadata } from '@/features/legal/PrivacyPageBody';
import { buildGuideMetadata } from '@/features/guide/GuidePage';
import { socialImage } from '@/lib/social-image';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { buildPricingMetadata, PricingPageBody } from '@/features/pricing/PricingPageBody';
import {
  AccessibilityPageBody,
  buildAccessibilityMetadata,
} from '@/features/legal/AccessibilityPageBody';

vi.mock('next/navigation', () => ({ usePathname: () => '/pricing' }));

for (const locale of ['he', 'en'] as const) {
  const prefix = locale === 'he' ? '' : '/en';
  describe(`public page identity (${locale})`, () => {
    it('keeps page and social canonicals on the same public route', () => {
      for (const [path, metadata] of [
        ['/pricing', buildPricingMetadata(locale)],
        ['/privacy', buildPrivacyMetadata(locale)],
        ['/terms', buildTermsMetadata(locale)],
        ['/guide', buildGuideMetadata(locale)],
        ['/accessibility', buildAccessibilityMetadata(locale)],
      ] as const) {
        expect(metadata.alternates?.canonical).toBe(`${prefix}${path}`);
        expect(new URL(String(metadata.openGraph?.url)).pathname).toBe(`${prefix}${path}`);
        expect(metadata.openGraph?.description).toBe(metadata.description);
        expect(metadata.openGraph).toMatchObject({
          locale: locale === 'he' ? 'he_IL' : 'en_GB',
          siteName: locale === 'he' ? 'אישורי הגעה' : 'Arrival Confirmations',
        });
        expect(metadata.twitter?.description).toBe(metadata.description);
        expect(metadata.openGraph?.images).toEqual([socialImage(locale)]);
        expect(metadata.twitter?.images).toEqual([socialImage(locale)]);
      }
    });

    it('states the refund rule, the seller and the prices the pricing page shows', () => {
      render(<TermsPageBody locale={locale} />);

      const page = screen.getByRole('main');
      expect(page).toHaveTextContent(locale === 'he' ? 'בתוך 14 יום' : 'within 14 days');
      expect(page).toHaveTextContent(
        locale === 'he' ? 'מופעל על ידי ניסן סיני.' : 'run by Nisan Sinai.',
      );
      expect(page).toHaveTextContent(locale === 'he' ? 'המחיר הסופי' : 'the final price');
      expect(within(page).getByRole('link', { name: appConfig.supportEmail })).toBeInTheDocument();
      expect(within(page).getByRole('link', { name: appConfig.supportPhone })).toBeInTheDocument();
      for (const plan of getPlanCatalog(locale).filter(({ code }) => code !== 'trial')) {
        expect(page.textContent).toContain(formatPlanPrice(plan.priceAgorot));
        expect(page.textContent).toContain(plan.attendeeLimit.toLocaleString('en-US'));
      }
      expect(page.textContent).not.toMatch(/[{}]/);
    });

    it('sets localized images on the landing page too', () => {
      const metadata = buildLandingMetadata(locale);
      expect(metadata.openGraph?.images).toEqual([socialImage(locale)]);
      expect(metadata.twitter?.images).toEqual([socialImage(locale)]);
    });

    it('renders a useful comparison and a contextual link to accessibility', () => {
      render(<PricingPageBody locale={locale} />);
      expect(screen.getByRole('table')).toHaveAccessibleName(
        locale === 'he' ? 'איזה מסלול מתאים לאירוע שלכם?' : 'Which plan fits your event?',
      );
      // One per plan. Not counted by row: on a phone each plan has a second line.
      expect(screen.getAllByRole('rowheader')).toHaveLength(4);
      expect(screen.getAllByRole('columnheader')).toHaveLength(4);
      expect(screen.getByRole('table')).toHaveTextContent('2,500');
      expect(
        screen.getByRole('link', {
          name:
            locale === 'he'
              ? 'מדריך כלי הנגישות והתאמות השימוש במערכת'
              : 'Guide to the accessibility tools and supported ways to use the platform',
        }),
      ).toHaveAttribute('href', `${prefix}/accessibility`);
    });

    it('explains the existing accessibility controls and provides a home breadcrumb', () => {
      render(<AccessibilityPageBody locale={locale} />);
      expect(
        screen.getByRole('heading', {
          name:
            locale === 'he'
              ? 'שימוש בכלי הנגישות במערכת אישורי ההגעה'
              : 'Using the accessibility tools in Arrival Confirmations',
        }),
      ).toBeInTheDocument();
      expect(
        screen
          .getByRole('navigation', { name: locale === 'he' ? 'נתיב ניווט' : 'Breadcrumb' })
          .querySelector('a'),
      ).toHaveAttribute('href', prefix || '/');
      expect(screen.getByText(/Shift\+Tab/)).toBeInTheDocument();
    });
  });
}

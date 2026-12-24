import { socialImage } from '@/lib/social-image';
import { GuideLinks } from '@/features/guide/GuidePage';
import type { Metadata } from 'next';

import { buttonClass } from '@/components/ui/button';
import { Icon } from '@/components/ui/icons';
import { Container } from '@/components/ui/layout';
import { getDictionary } from '@/config/dictionary';
import { AuthFragmentNotice } from '@/features/auth/AuthFragmentNotice';
import { Comparison } from '@/features/landing/Comparison';
import { FeatureBento } from '@/features/landing/FeatureBento';
import { Closing } from '@/features/landing/Closing';
import { Hero } from '@/features/landing/Hero';
import { Occasions } from '@/features/landing/Occasions';
import { InteractiveRsvpDemo } from '@/features/landing/InteractiveRsvpDemo';
import { RsvpFlowSteps } from '@/features/landing/RsvpFlowSteps';
import { SiteHeader } from '@/features/layout/SiteHeader';
import { PricingCards } from '@/features/pricing/PricingCards';
import { languageAlternates, localePath, openGraphLocale, type Locale } from '@/lib/i18n';
import { structuredData } from '@/lib/structuredData';
import { supportWhatsAppUrl } from '@/lib/supportContact';

/**
 * Copy that belongs to this page alone: the prompt beside the questions and the heading over
 * the guides.
 */
const COPY: Record<
  Locale,
  {
    readonly faqLead: string;
    readonly faqContact: string;
    readonly guidesHeading: string;
  }
> = {
  he: {
    faqLead: 'התשובות לשאלות שבעלי שמחה שואלים לפני שהם שולחים את ההזמנה הראשונה.',
    faqContact: 'שאלה אחרת? כתבו לנו',
    guidesHeading: 'מדריכים לקריאה נוספת',
  },
  en: {
    faqLead: 'The answers hosts look for before they send their first invitation.',
    faqContact: 'Something else? Message us',
    guidesHeading: 'Guides for further reading',
  },
};

/**
 * The marketing home page, shared by both locales (§12).
 *
 * The Hebrew page at the root and the English page under `/en` are the same tree; only
 * the dictionary and the document direction differ. Keeping one component is what stops
 * a change to the funnel landing on one language and not the other.
 */

/** Page metadata for one locale, pairing the two languages with `hreflang`. */
export function buildLandingMetadata(locale: Locale): Metadata {
  const { landing, site } = getDictionary(locale);
  const path = localePath(locale, '/');

  return {
    title: { absolute: landing.meta.title },
    description: landing.meta.description,
    alternates: {
      canonical: path,
      languages: languageAlternates('/'),
    },
    openGraph: {
      images: [socialImage(locale)],
      type: 'website',
      locale: openGraphLocale(locale),
      siteName: site.name,
      title: landing.meta.ogTitle,
      description: landing.meta.ogDescription,
      url: path,
    },
    twitter: {
      images: [socialImage(locale)],
      card: 'summary_large_image',
      title: landing.meta.ogTitle,
      description: landing.meta.ogDescription,
    },
  };
}

export function LandingPage({ locale }: { locale: Locale }) {
  const { landing } = getDictionary(locale);
  const { plans, faq } = landing;
  const dictionary = getDictionary(locale);
  const copy = COPY[locale];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData(locale)).replace(/</g, '\\u003c'),
        }}
      />
      <SiteHeader locale={locale} showLanguageSwitch />
      <main id="main" className="flex flex-1 flex-col">
        <div className="px-5 pt-5 empty:hidden">
          <AuthFragmentNotice locale={locale} />
        </div>

        <Hero locale={locale} />

        <Occasions locale={locale} />

        <InteractiveRsvpDemo locale={locale} />

        <RsvpFlowSteps locale={locale} />

        <FeatureBento locale={locale} />

        <Comparison locale={locale} />

        <section id="pricing" className="scroll-mt-20 py-20 sm:py-28">
          <Container width="wide">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-h1 text-primary">{plans.title}</h2>
              <p className="text-muted-foreground mt-4 text-lg leading-relaxed">{plans.lead}</p>
            </div>
            <div className="mt-11">
              <PricingCards locale={locale} />
            </div>
          </Container>
        </section>

        <section id="faq" className="bg-surface-soft scroll-mt-20 py-20 sm:py-28">
          <Container width="wide">
            {/*
              Two columns once there is room: the heading and the way to ask something
              else stay beside the list while it scrolls, instead of nine questions
              running down a narrow strip in the middle of a wide screen.
            */}
            <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
              <div className="lg:sticky lg:top-28 lg:self-start">
                <h2 className="text-h1 text-primary">{faq.title}</h2>
                <p className="text-muted-foreground mt-4 max-w-md leading-relaxed">
                  {copy.faqLead}
                </p>
                <a
                  href={supportWhatsAppUrl(
                    dictionary.pricing.whatsappIntro.replace('{plan}', 'Basic'),
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClass({ variant: 'outline', className: 'mt-6' })}
                >
                  <Icon name="whatsapp" />
                  {copy.faqContact}
                  <span className="sr-only"> ({dictionary.a11y.externalLink})</span>
                </a>
              </div>

              <div>
                <div className="divide-border-strong/70 border-border-strong/70 divide-y border-y">
                  {faq.items.map((item) => (
                    <details key={item.question} className="faq-item">
                      <summary className="text-primary flex cursor-pointer items-center justify-between gap-4 rounded-lg py-4 text-lg font-semibold sm:py-5 sm:text-xl">
                        {item.question}
                        <span
                          aria-hidden="true"
                          className="faq-chevron flex size-9 shrink-0 items-center justify-center rounded-full transition-transform duration-(--duration-base) ease-(--ease-out)"
                        >
                          <Icon name="chevron-down" strokeWidth={2} className="size-4" />
                        </span>
                      </summary>
                      <p className="faq-body text-muted-foreground max-w-2xl pb-6 text-lg leading-relaxed">
                        {item.answer}
                      </p>
                    </details>
                  ))}
                </div>

                <h3 className="text-primary mt-12 text-2xl">{copy.guidesHeading}</h3>
                <GuideLinks locale={locale} />
              </div>
            </div>
          </Container>
        </section>

        <Closing locale={locale} />
      </main>
    </>
  );
}

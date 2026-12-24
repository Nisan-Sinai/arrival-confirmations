import { socialImage } from '@/lib/social-image';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment } from 'react';

import { getDictionary } from '@/config/dictionary';

import { formatPlanPrice, getPlanCatalog } from '@/app/_lib/plans';
import { buttonClass } from '@/components/ui/button';
import { Container, Section, SectionHeader } from '@/components/ui/layout';
import { SiteHeader } from '@/features/layout/SiteHeader';
import { PricingCards } from '@/features/pricing/PricingCards';
import { languageAlternates, localePath, openGraphLocale, type Locale } from '@/lib/i18n';
import { absoluteUrl } from '@/lib/seo';
import { cn } from '@/lib/utils';

/**
 * The pricing page, shared by both locales (§12).
 *
 * The activation steps and headings carry their own bilingual copy here rather than in
 * the global dictionary: they belong to this page alone, and keeping them beside the
 * markup is what lets the Hebrew read exactly as it did before the split — the e2e
 * suite pins several of these strings.
 */

type PricingContent = {
  readonly meta: { readonly title: string; readonly description: string };
  readonly eyebrow: string;
  readonly title: string;
  readonly lead: string;
  readonly howTitle: string;
  readonly steps: readonly { readonly title: string; readonly body: string }[];
  readonly startCta: string;
  readonly homeCta: string;
  readonly comparisonTitle: string;
  readonly comparisonLead: string;
  readonly columns: readonly [string, string, string, string];
  readonly suitability: readonly string[];
  readonly preparationTitle: string;
  readonly preparation: readonly string[];
  readonly accessLink: string;
};

const CONTENT: Record<Locale, PricingContent> = {
  he: {
    meta: {
      title: 'מחירים לאישורי הגעה לאירועים',
      description: 'מסלול Basic ב-99 ₪, Premium ב-199 ₪ או Pro ב-349 ₪, בתשלום חד-פעמי לאירוע.',
    },
    eyebrow: 'מחיר פשוט וברור',
    title: 'תשלום חד-פעמי לכל אירוע',
    lead: 'מתחילים בבדיקה חינמית. רק כשמחליטים לפרסם ולקבל אישורי הגעה אמיתיים בוחרים מסלול ומשלמים בטלפון, ב-Bit או בהעברה.',
    howTitle: 'איך ההפעלה עובדת?',
    steps: [
      { title: '1. יוצרים אירוע', body: 'מעצבים ובודקים עד 10 אישורי הגעה ללא תשלום.' },
      { title: '2. משלמים ישירות', body: 'יוצרים קשר בטלפון או ב-WhatsApp ומסדירים תשלום.' },
      {
        title: '3. המסלול נפתח',
        body: 'מנהל המערכת מפעיל את Basic, Premium או Pro והאירוע ממשיך מיד.',
      },
    ],
    startCta: 'התחלת בדיקה חינמית',
    homeCta: 'חזרה לדף הבית',
    comparisonTitle: 'איזה מסלול מתאים לאירוע שלכם?',
    comparisonLead:
      'ההחלטה מתחילה בכמות המוזמנים ובאופן העבודה. אירוע עם הזנה ידנית של הרשימה שונה מאירוע שמצריך ייבוא קובץ, מיתוג וסידור שולחנות. ההשוואה כאן עוזרת לבחור לפי הכלים שתשתמשו בהם בפועל.',
    columns: ['מסלול', 'מחיר לאירוע', 'מגבלת מוזמנים', 'מתי לבחור בו'],
    suitability: [
      'לבדיקת עיצוב ההזמנה ותהליך אישור ההגעה לפני בחירת מסלול בתשלום.',
      'לניהול רשימה שמוסיפים ידנית, עם שיתוף קישורים ואישורי הגעה בדשבורד.',
      'כאשר הרשימה מגיעה מקובץ Excel או CSV, ונדרשים מיתוג וכלים לניהול ההזמנות ומפת שולחנות בסיסית.',
      'כאשר סידור הישיבה הוא חלק מרכזי מההפקה: אזורים, קיבולת, קבוצות, נעילת מקומות ושמירת נקודות שחזור.',
    ],
    preparationTitle: 'מה כדאי לבדוק לפני הפעלת האירוע?',
    preparation: [
      'ספרו את המוזמנים ובחרו מסלול שהמגבלה שלו מתאימה לרשימה. מגבלת הבדיקה החינמית מיועדת לניסוי ולא לאירוע מלא.',
      'בדקו איך תזינו את הרשימה: הוספה ידנית או ייבוא. אם נדרש ייבוא עם שולחן, מושב או מנה, השוו את יכולות Premium ו־Pro.',
      'פתחו את ההזמנה בטלפון, בדקו את פרטי המקום ואת הקישורים, ונסו אישור הגעה לפני הפצה לכל הרשימה.',
      'החליטו אם מספיקה מפת שולחנות בסיסית או שנדרשים כלי ההושבה המתקדמים של Pro. המחיר הוא להפעלת אירוע, ואינו מנוי חודשי.',
    ],
    accessLink: 'מדריך כלי הנגישות והתאמות השימוש במערכת',
  },
  en: {
    meta: {
      title: 'Pricing for event RSVPs',
      description:
        'Compare Basic, Premium and Pro RSVP plans for one event, with a free trial and a single activation payment from ₪99.',
    },
    eyebrow: 'Simple, clear pricing',
    title: 'Paid once, per event',
    lead: 'Start with a free trial run. Only when you decide to publish and collect real replies do you choose a plan and pay by phone, Bit or transfer.',
    howTitle: 'How activation works',
    steps: [
      { title: '1. Create an event', body: 'Design it and collect up to 10 trial replies, free.' },
      {
        title: '2. Pay directly',
        body: 'Get in touch by phone or WhatsApp and settle the payment.',
      },
      {
        title: '3. The plan opens',
        body: 'We activate Basic, Premium or Pro and the event continues right away.',
      },
    ],
    startCta: 'Start a free trial',
    homeCta: 'Back to home',
    comparisonTitle: 'Which plan fits your event?',
    comparisonLead:
      'Start with your guest count and the way you will manage the event. A manually entered list needs different tools from a spreadsheet import with branding and seating arrangements. Compare the workflow you will actually use, as well as the capacity.',
    columns: ['Plan', 'Price per event', 'Guest limit', 'When to choose it'],
    suitability: [
      'Try the invitation design and reply flow before choosing a paid plan.',
      'Manage a manually entered list, share links and follow replies in the dashboard.',
      'Import an Excel or CSV guest list, customise the branding and use a basic seating map.',
      'Make seating part of the production workflow with zones, capacity, groups, locked seats and restore points.',
    ],
    preparationTitle: 'What should you check before activation?',
    preparation: [
      'Count your guests and choose a plan with enough capacity. The free reply allowance is for testing, rather than running a complete event.',
      'Decide whether to enter guests manually or import them. For files with tables, seats or meal choices, compare the Premium and Pro tools.',
      'Open the invitation on a phone, check the venue details and links, and try a reply before sharing it with the whole list.',
      'Decide whether a basic seating map is enough or you need the advanced Pro seating tools. Activation is for an event, rather than a monthly subscription.',
    ],
    accessLink: 'Guide to the accessibility tools and supported ways to use the platform',
  },
};

export function buildPricingMetadata(locale: Locale): Metadata {
  const { meta } = CONTENT[locale];
  return {
    title: meta.title,
    description: meta.description,
    openGraph: {
      images: [socialImage(locale)],
      title: meta.title,
      description: meta.description,
      url: absoluteUrl(localePath(locale, '/pricing')),
      type: 'website',
      locale: openGraphLocale(locale),
      siteName: getDictionary(locale).site.name,
    },
    twitter: {
      images: [socialImage(locale)],
      card: 'summary_large_image',
      title: meta.title,
      description: meta.description,
    },
    alternates: {
      canonical: localePath(locale, '/pricing'),
      languages: languageAlternates('/pricing'),
    },
  };
}

export function PricingPageBody({ locale }: { locale: Locale }) {
  const content = CONTENT[locale];
  const catalog = getPlanCatalog(locale);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: content.meta.title,
    description: content.meta.description,
    url: absoluteUrl(localePath(locale, '/pricing')),
    inLanguage: locale === 'he' ? 'he-IL' : 'en-GB',
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
      <SiteHeader locale={locale} showLanguageSwitch />
      <main id="main" className="flex-1">
        <Section as="div" spacing="sm">
          <Container width="wide">
            <div className="mx-auto max-w-3xl text-center">
              <p className="text-eyebrow text-accent-strong font-semibold">{content.eyebrow}</p>
              {/* On load, not on scroll: this heading is the first thing above the fold,
                  and a scroll trigger on something already in view would either fire at
                  once or never fire at all. */}
              <h1 className="text-display text-primary mt-4">
                {/* A hyphenated word stays in one piece: at this size "חד-" at the end of
                    a line reads as a mistake. */}
                {content.title.split(/(\S+-\S+)/).map((part, index) =>
                  index % 2 === 1 ? (
                    <span key={part} className="whitespace-nowrap">
                      {part}
                    </span>
                  ) : (
                    part
                  ),
                )}
              </h1>
              <p className="text-lead text-muted-foreground mt-5 leading-relaxed">{content.lead}</p>
            </div>

            {/* No `.reveal` here: the grid inside staggers its own cards, and a reveal
                on the wrapper would fade the whole block in first and then fade each
                card in again inside it. */}
            <div className="mt-12 sm:mt-14">
              <PricingCards locale={locale} headingLevel="h2" />
            </div>

            {/*
              After the cards, not before them. This table used to open the page, so the
              first thing a reader met on the way to four prices was three paragraphs
              about choosing between them. The cards answer "how much"; this answers
              "which one", which is the second question.
            */}
            <section className="mt-16 sm:mt-20" aria-labelledby="plan-comparison-title">
              <h2 id="plan-comparison-title" className="text-h2 text-primary">
                {content.comparisonTitle}
              </h2>
              <p className="text-muted-foreground mt-4 max-w-3xl leading-relaxed">
                {content.comparisonLead}
              </p>
              <div className="border-border bg-card shadow-paper mt-7 overflow-x-auto rounded-2xl border">
                <table className="w-full text-start text-sm sm:text-base">
                  <caption className="sr-only">{content.comparisonTitle}</caption>
                  <thead className="bg-secondary/40 text-primary">
                    <tr>
                      {content.columns.map((column, index) => (
                        <th
                          key={column}
                          scope="col"
                          className={cn(
                            'px-5 py-4 text-start text-sm font-semibold',
                            index === content.columns.length - 1 && 'max-sm:hidden',
                          )}
                        >
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {/*
                      The last column is a sentence, and beside three others on a phone it was
                      cut off at the edge of the screen with nothing to say it was there. On a
                      phone it becomes a second line under the plan it describes.
                    */}
                    {catalog.map((plan, index) => (
                      <Fragment key={plan.code}>
                        <tr
                          className={
                            plan.highlighted
                              ? 'border-border bg-accent-soft/30 border-t'
                              : 'border-border border-t'
                          }
                        >
                          <th
                            id={`plan-${plan.code}`}
                            scope="row"
                            className="text-primary px-5 py-4 text-start font-semibold"
                          >
                            {plan.name}
                          </th>
                          <td className="text-primary px-5 py-4 font-[family-name:var(--font-display)] text-lg whitespace-nowrap tabular-nums">
                            {formatPlanPrice(plan.priceAgorot)}
                          </td>
                          <td className="px-5 py-4 tabular-nums">
                            {plan.attendeeLimit.toLocaleString(locale === 'he' ? 'he-IL' : 'en-GB')}
                          </td>
                          <td className="text-muted-foreground min-w-48 px-5 py-4 leading-relaxed max-sm:hidden">
                            {content.suitability[index]}
                          </td>
                        </tr>
                        <tr className={cn('sm:hidden', plan.highlighted && 'bg-accent-soft/30')}>
                          <td
                            colSpan={3}
                            headers={`plan-${plan.code}`}
                            className="text-muted-foreground px-5 pb-4 leading-relaxed"
                          >
                            {content.suitability[index]}
                          </td>
                        </tr>
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="mt-16 sm:mt-20" aria-labelledby="plan-preparation-title">
              <h2 id="plan-preparation-title" className="text-h2 text-primary">
                {content.preparationTitle}
              </h2>
              <ul className="mt-7 grid gap-4 md:grid-cols-2">
                {content.preparation.map((item, index) => (
                  <li
                    key={item}
                    className="border-border bg-card shadow-paper flex gap-4 rounded-2xl border p-5 leading-relaxed sm:p-6"
                  >
                    <span
                      aria-hidden="true"
                      className="border-accent-strong/30 bg-accent-soft/50 text-accent-strong flex size-9 shrink-0 items-center justify-center rounded-full border text-sm font-bold tabular-nums"
                    >
                      {index + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link
                href={localePath(locale, '/accessibility')}
                className="text-primary mt-6 inline-flex min-h-11 items-center gap-2 underline underline-offset-4"
              >
                {content.accessLink}
              </Link>
            </section>

            <section className="reveal border-border bg-card/70 shadow-paper mt-14 rounded-3xl border p-7 text-center sm:p-10">
              <SectionHeader title={content.howTitle} />
              <ol className="text-muted-foreground mx-auto mt-8 grid max-w-4xl gap-5 text-start sm:grid-cols-3">
                {content.steps.map((step, index) => (
                  <li
                    key={step.title}
                    className="border-border bg-background/70 relative rounded-2xl border p-5 pt-6"
                  >
                    <span
                      aria-hidden="true"
                      className="bg-primary text-primary-foreground absolute start-5 -top-3.5 flex size-7 items-center justify-center rounded-full font-[family-name:var(--font-display)] text-sm"
                    >
                      {index + 1}
                    </span>
                    <strong className="text-foreground block">{step.title}</strong>
                    <span className="mt-1 block text-sm leading-relaxed">{step.body}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link href={localePath(locale, '/signup')} className={buttonClass({ size: 'lg' })}>
                  {content.startCta}
                </Link>
                <Link
                  href={localePath(locale, '/')}
                  className={buttonClass({ variant: 'ghost', size: 'lg' })}
                >
                  {content.homeCta}
                </Link>
              </div>
            </section>
          </Container>
        </Section>
      </main>
    </>
  );
}

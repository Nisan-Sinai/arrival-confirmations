import Link from 'next/link';

import { buttonClass } from '@/components/ui/button';
import { Icon } from '@/components/ui/icons';
import { Container } from '@/components/ui/layout';
import { getDictionary } from '@/config/dictionary';
import { Meadow } from '@/features/flowers/Flowers';
import { localePath, type Locale } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const COPY: Record<
  Locale,
  {
    readonly demoCta: string;
    readonly names: string;
    readonly replies: readonly { readonly title: string; readonly meta: string }[];
  }
> = {
  he: {
    demoCta: 'צפו בהדגמה חיה',
    names: 'נועה ואיתי',
    replies: [
      { title: 'משפחת לוי אישרה הגעה', meta: '4 מגיעים · לפני דקה' },
      { title: 'סבתא רחל אישרה הגעה', meta: '2 מגיעים · לפני 5 דקות' },
    ],
  },
  en: {
    demoCta: 'Try the live demo',
    names: 'Noa & Itay',
    replies: [
      { title: 'The Levi family confirmed', meta: '4 attending · a minute ago' },
      { title: 'Grandma Rachel confirmed', meta: '2 attending · 5 minutes ago' },
    ],
  },
};

/** The stems run out into the paper at the foot, the way a wet brush leaves it. */
const RUNS_OUT = 'mask-b-from-76% mask-b-to-100%';

/**
 * The first screen: one sentence on white paper, and an invitation standing in a meadow.
 *
 * The meadow is two pictures with the invitation between them, so the flowers are behind it
 * and in front of it. The words above carry no entrance animation: they are the page's
 * Largest Contentful Paint, and only text painted with the first frame counts.
 */
export function Hero({ locale }: { locale: Locale }) {
  const { hero, invitationPreview: preview } = getDictionary(locale).landing;
  const copy = COPY[locale];
  const facts = [
    { k: preview.dateLabel, v: preview.dateValue },
    { k: preview.timeLabel, v: preview.timeValue },
    { k: preview.placeLabel, v: preview.placeValue },
  ];

  return (
    <section className="relative isolate overflow-clip">
      <Container width="wide" className="pt-6 text-center sm:pt-12">
        <p className="text-accent-strong text-sm font-semibold sm:text-lg">{hero.eyebrow}</p>
        {/* The English lines are longer, and each should stay on one line on a phone. */}
        <h1
          className={`text-display text-primary mt-2 sm:mt-3 ${locale === 'en' ? 'max-sm:text-[1.75rem]' : ''}`}
        >
          <span className="block">{hero.titleLead} </span>
          <span className="block">{hero.titleAccent}</span>
        </h1>
        <p className="text-foreground text-lead mx-auto mt-4 max-w-xl sm:mt-5">{hero.lead}</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-2 sm:mt-7 sm:gap-x-3">
          <Link
            href={localePath(locale, '/signup')}
            className={buttonClass({ size: 'lg', className: 'shadow-lifted px-6 sm:px-8' })}
          >
            {hero.ctaPrimary} <Icon name="arrow-forward" className="size-4" />
          </Link>
          <Link
            href="#demo"
            className={buttonClass({
              variant: 'ghost',
              size: 'lg',
              className: 'px-4 sm:px-8',
            })}
          >
            {copy.demoCta}
          </Link>
        </div>
        <ul className="text-muted-foreground mt-4 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[0.8125rem] sm:gap-x-5 sm:text-sm">
          {hero.facts.map((fact) => (
            <li key={fact} className="flex items-center gap-1 sm:gap-1.5">
              <Icon name="check" strokeWidth={2.4} className="text-primary size-3.5" />
              {fact}
            </li>
          ))}
        </ul>
      </Container>

      <div className="relative mt-8 flex h-[25rem] justify-center sm:mt-10 sm:h-[31rem] lg:h-[33rem]">
        <Meadow
          layer="back"
          eager
          className={cn('meadow-far -z-1 h-[25.5rem] sm:h-[max(34rem,47.7vw)]', RUNS_OUT)}
        />
        <div className="relative w-full max-w-[17rem] sm:max-w-[22rem]">
          <SampleInvitation
            names={copy.names}
            blessing={preview.blessing}
            intro={[preview.introFirstLine, preview.introSecondLine]}
            facts={facts}
          />
          {/*
            Replies arriving. Mock data like the card they sit beside, and hidden from
            assistive technology with it: a screen reader has no use for a fictional
            family's answer.
          */}
          {copy.replies.map((reply, index) => (
            <div
              key={reply.title}
              aria-hidden="true"
              className={cn(
                'hero-float bg-card shadow-lifted absolute z-10 flex items-center gap-2.5 rounded-full py-2 ps-2 pe-5 text-start',
                index === 0
                  ? '-start-8 top-[15rem] sm:-start-40 sm:top-16 lg:-start-52'
                  : '-end-40 top-40 hidden sm:flex lg:-end-56',
              )}
            >
              <span className="bg-success-soft text-success flex size-9 shrink-0 items-center justify-center rounded-full">
                <Icon name="check" strokeWidth={2.4} className="size-4" />
              </span>
              <span className="whitespace-nowrap">
                <span className="text-foreground block text-sm font-bold">{reply.title}</span>
                <span className="text-muted-foreground block text-xs">{reply.meta}</span>
              </span>
            </div>
          ))}
        </div>
        <Meadow
          layer="front"
          eager
          className={cn('meadow-near h-[9.5rem] sm:h-[13rem] lg:h-[max(16rem,20vw)]', RUNS_OUT)}
        />
      </div>
      <p className="text-muted-foreground mt-3 px-5 text-center text-sm">
        {preview.captionLead} {preview.captionAccent}
      </p>
    </section>
  );
}

function SampleInvitation({
  names,
  blessing,
  intro,
  facts,
}: {
  names: string;
  blessing: string;
  intro: readonly [string, string];
  facts: readonly { readonly k: string; readonly v: string }[];
}) {
  return (
    // Its shadow falls to the sides and not under its foot, which is lost in the grass.
    <div className="bg-card shadow-overlay h-[calc(100%-3.5rem)] rounded-lg px-5 pt-7 text-center [clip-path:inset(-6rem_-6rem_0)] sm:px-8 sm:pt-11">
      <p className="text-muted-foreground text-sm">{blessing}</p>
      <p className="text-foreground mt-3 text-sm leading-6 sm:mt-4 sm:text-base sm:leading-7">
        {intro[0]}
        <span className="block">{intro[1]}</span>
      </p>
      <p className="mt-2 font-[family-name:var(--font-display)] text-[2.75rem] leading-tight font-light tracking-[-0.02em] text-(--primary) sm:mt-5 sm:text-6xl">
        {names}
      </p>
      <div className="divide-border-strong mt-4 grid grid-cols-3 divide-x text-sm sm:mt-8">
        {facts.map((fact) => (
          <div key={fact.k} className="px-1">
            <span className="text-muted-foreground block text-xs">{fact.k}</span>
            <span className="text-foreground mt-0.5 block font-semibold">{fact.v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

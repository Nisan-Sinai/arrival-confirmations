import Link from 'next/link';

import { buttonClass } from '@/components/ui/button';
import { Icon } from '@/components/ui/icons';
import { Container } from '@/components/ui/layout';
import { getDictionary } from '@/config/dictionary';
import {
  Anemone,
  BroadBranch,
  Dove,
  Mirrored,
  OliveBranch,
  PaperArch,
  PaperSheet,
  Pomegranate,
  Rosette,
} from '@/features/paper/Papercut';
import { localePath, type Locale } from '@/lib/i18n';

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

/**
 * The first screen: an arch cut through five sheets of paper, the headline standing in
 * its light, and a sample invitation in the doorway below.
 *
 * The lead paragraph carries no entrance animation. It is the largest text in the first
 * screen and therefore the page's Largest Contentful Paint, and only text painted with
 * the first frame counts.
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
      <HeroArch />
      <Container width="wide" className="relative pt-36 pb-20 sm:pt-44 sm:pb-28">
        <div className="mx-auto max-w-[17.5rem] text-center min-[390px]:max-w-xs sm:max-w-lg lg:max-w-2xl">
          <p className="text-secondary-foreground text-base font-semibold sm:text-lg">
            {hero.eyebrow}
          </p>
          <h1
            aria-label={`${hero.titleLead} ${hero.titleAccent}`}
            className="text-surface-ink mt-3 text-[clamp(2.05rem,1.1rem+4vw,4.4rem)] leading-[1.1]"
          >
            <span className="block">{hero.titleLead}</span>
            <span className="block">{hero.titleAccent}</span>
          </h1>
          <p className="text-foreground mx-auto mt-5 max-w-xl text-base leading-7 sm:text-lg sm:leading-8">
            {hero.lead}
          </p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href={localePath(locale, '/signup')}
              className={buttonClass({ size: 'lg', className: 'shadow-lifted' })}
            >
              {hero.ctaPrimary} <Icon name="arrow-forward" className="size-4" />
            </Link>
            <Link
              href="#demo"
              className={buttonClass({
                variant: 'ghost',
                size: 'lg',
                className: 'text-surface-ink hover:bg-white/50',
              })}
            >
              {copy.demoCta}
            </Link>
          </div>
          <ul className="text-secondary-foreground mt-6 flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-sm font-semibold">
            {hero.facts.map((fact) => (
              <li key={fact} className="flex items-center gap-1.5">
                <Icon name="check" strokeWidth={2.4} className="size-4" />
                {fact}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto mt-14 w-full max-w-[17.5rem] sm:mt-16 sm:max-w-sm">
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
              className={
                'hero-float bg-card shadow-lifted absolute flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 ' +
                (index === 0
                  ? '-start-2 -bottom-9 sm:start-auto sm:-end-4 lg:-start-46 lg:end-auto lg:bottom-6'
                  : '-end-46 bottom-32 hidden lg:flex')
              }
            >
              <span className="bg-success-soft text-success flex size-9 shrink-0 items-center justify-center rounded-full">
                <Icon name="check" strokeWidth={2.4} className="size-4" />
              </span>
              <span>
                <span className="text-foreground block text-sm font-bold">{reply.title}</span>
                <span className="text-muted-foreground block text-xs">{reply.meta}</span>
              </span>
            </div>
          ))}
        </div>
        <p className="text-secondary-foreground mt-14 text-center text-sm font-semibold">
          {preview.captionLead} {preview.captionAccent}
        </p>
      </Container>
    </section>
  );
}

/**
 * The sheets and what is cut into them, back to front.
 *
 * `--edge` is where a sheet's opening begins, so a drawing placed from it stays attached
 * to its own sheet at any width. Everything is drawn once and mirrored: a papercut is
 * folded down the middle before it is cut.
 */
function HeroArch() {
  return (
    <PaperArch>
      <PaperSheet depth={5}>
        <Mirrored>
          <OliveBranch className="-bottom-8 left-[calc(var(--edge)-1.5rem)] w-[clamp(5rem,14vw,13rem)] -rotate-12" />
          <OliveBranch className="top-[62%] left-[calc(var(--edge)-2.5rem)] w-[clamp(4rem,9vw,9rem)] max-lg:hidden" />
        </Mirrored>
      </PaperSheet>
      <PaperSheet depth={4}>
        <Mirrored>
          <Dove className="top-[45rem] left-[calc(var(--side)+1.75rem)] w-[clamp(9rem,14vw,13rem)] -scale-x-100 max-lg:hidden" />
          <BroadBranch className="-bottom-10 left-[calc(var(--edge)-2rem)] w-[clamp(6rem,16vw,16rem)] -rotate-6" />
          <OliveBranch className="top-[34rem] left-[calc(var(--edge)-2.25rem)] w-[clamp(4rem,9vw,9rem)] max-sm:hidden" />
        </Mirrored>
      </PaperSheet>
      <PaperSheet depth={3}>
        <Mirrored>
          <Pomegranate className="bottom-[24%] left-[calc(var(--edge)-1.25rem)] w-[clamp(2.75rem,8vw,7.5rem)] rotate-12" />
          <BroadBranch className="-bottom-16 left-[calc(var(--edge)-3rem)] w-[clamp(6rem,17vw,17rem)] -rotate-12" />
        </Mirrored>
      </PaperSheet>
      <PaperSheet depth={2}>
        <Mirrored>
          <OliveBranch className="top-[26rem] left-[calc(var(--edge)-3rem)] w-[clamp(4rem,10vw,11rem)] max-sm:hidden" />
          <Anemone className="bottom-[14%] left-[calc(var(--edge)-1.5rem)] w-[clamp(3rem,9vw,9rem)]" />
        </Mirrored>
      </PaperSheet>
      <PaperSheet depth={1}>
        <Mirrored>
          {/* Cut *out* of the front sheet, so these show the colours of the ones behind. */}
          <BroadBranch className="-top-10 -left-6 w-[clamp(6.5rem,19vw,19rem)] rotate-90 text-(--paper-2)!" />
          <Pomegranate className="top-3 left-[17%] w-[clamp(1.6rem,4.4vw,4.4rem)] -rotate-[24deg] text-(--paper-3)! max-sm:hidden" />
          <Rosette className="top-[11rem] left-[1.5%] w-[clamp(1rem,2.6vw,2.6rem)] text-(--paper-4)! max-sm:hidden" />
          <Rosette className="top-4 left-[29%] w-[clamp(0.9rem,2vw,2rem)] text-(--paper-4)! max-sm:hidden" />
          <BroadBranch className="-bottom-12 -left-10 w-[clamp(6rem,19vw,20rem)]" />
        </Mirrored>
      </PaperSheet>
    </PaperArch>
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
    <div className="bg-card shadow-overlay relative overflow-clip rounded-t-[10rem] rounded-b-2xl px-5 pt-12 pb-20 text-center sm:rounded-t-[12rem] sm:px-8 sm:pt-14 sm:pb-24">
      <OliveBranch className="absolute -bottom-3 left-[14%] w-16 rotate-[38deg] text-(--paper-5) sm:w-20" />
      <OliveBranch className="absolute right-[14%] -bottom-3 w-16 -scale-x-100 -rotate-[38deg] text-(--paper-5) sm:w-20" />
      <div className="text-(--paper-3)" aria-hidden="true">
        <Pomegranate className="mx-auto w-14 sm:w-16" />
      </div>
      <p className="text-muted-foreground mt-3 text-sm">{blessing}</p>
      <p className="text-foreground mt-3 text-sm leading-6">
        {intro[0]}
        <span className="block">{intro[1]}</span>
      </p>
      <p className="text-primary mt-3 font-[family-name:var(--font-display)] text-4xl sm:text-5xl">
        {names}
      </p>
      <Rosette className="mx-auto my-5 size-6 text-(--paper-4)" />
      <div className="relative grid grid-cols-3 gap-2 text-sm">
        {facts.map((fact) => (
          <div key={fact.k}>
            <span className="text-muted-foreground block text-xs">{fact.k}</span>
            <span className="text-foreground block font-bold">{fact.v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

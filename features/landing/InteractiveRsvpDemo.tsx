'use client';

import { useState } from 'react';
import Link from 'next/link';

import { buttonClass } from '@/components/ui/button';
import { Icon } from '@/components/ui/icons';
import { Container } from '@/components/ui/layout';
import { PaperArch, PaperSheet, Pomegranate } from '@/features/paper/Papercut';
import { localePath, type Locale } from '@/lib/i18n';
import { cn } from '@/lib/utils';

type Answer = 'yes' | 'maybe' | 'no';

const COPY = {
  he: {
    title: 'מהצד של האורח. ומהצד שלכם.',
    intro:
      'לא צריך לנחש איך זה מרגיש. בחרו תשובה להזמנה וראו איך היא משנה מיד את תמונת המצב של האירוע.',
    welcome: 'מתרגשים לחגוג איתכם',
    names: 'נועה ואיתי',
    wedding: 'שמחים להזמינכם לחתונה שלנו',
    venue: 'אולמי הדר · 19:00',
    date: 'י״ד באלול',
    rsvpQuestion: 'האם תגיעו לחגוג איתנו?',
    yes: 'בשמחה, מגיעים!',
    maybe: 'עדיין לא בטוחים',
    no: 'לצערנו לא נוכל',
    guests: 'כמה מגיעים?',
    people: 'אורחים',
    answerSaved: 'התשובה שלכם התעדכנה בהדגמה',
    dashboard: 'בצד שלכם',
    dashboardTitle: 'תמונת מצב ברורה, במקום אחד',
    demoStats: 'נתונים להמחשה בלבד — אינם נתוני לקוחות',
    attending: 'מגיעים',
    considering: 'מתלבטים',
    declining: 'לא מגיעים',
    selected: 'התשובה שלכם',
    selectedYes: 'מגיעים',
    selectedMaybe: 'מתלבטים',
    selectedNo: 'לא מגיעים',
    cta: 'רוצים לנסות עם האירוע שלכם?',
    footnote: 'אפשר ליצור אירוע בדיקה בחינם, בלי כרטיס אשראי.',
  },
  en: {
    title: 'For your guests. And for you.',
    intro:
      'Try the invitation yourself. Choose a response and watch your event overview update immediately.',
    welcome: 'We can’t wait to celebrate with you',
    names: 'Noa & Itay',
    wedding: 'You’re invited to our wedding',
    venue: 'Hadar Hall · 19:00',
    date: '14 Elul',
    rsvpQuestion: 'Will you celebrate with us?',
    yes: 'Yes, we’ll be there!',
    maybe: 'Not sure yet',
    no: 'Sorry, we can’t',
    guests: 'How many of you?',
    people: 'guests',
    answerSaved: 'Your sample reply has been updated',
    dashboard: 'Your view',
    dashboardTitle: 'All your replies, one clear picture',
    demoStats: 'Illustrative numbers only — not real customer data',
    attending: 'Attending',
    considering: 'Undecided',
    declining: 'Not attending',
    selected: 'Your response',
    selectedYes: 'Attending',
    selectedMaybe: 'Undecided',
    selectedNo: 'Not attending',
    cta: 'Try it with your own event',
    footnote: 'Create a free trial event, no credit card needed.',
  },
} as const;

const RESPONSES: readonly { answer: Answer; icon: 'check-circle' | 'clock' | 'x' }[] = [
  { answer: 'yes', icon: 'check-circle' },
  { answer: 'maybe', icon: 'clock' },
  { answer: 'no', icon: 'x' },
];

export function InteractiveRsvpDemo({ locale }: { locale: Locale }) {
  const copy = COPY[locale];
  const [answer, setAnswer] = useState<Answer>('yes');
  const [guests, setGuests] = useState(2);

  // The 42/6/4 baseline is a clearly-labelled illustrative dataset. No database
  // queries, analytics, mutations or user information are involved in this demo.
  const totals = {
    yes: 42 + (answer === 'yes' ? guests : 0),
    maybe: 6 + (answer === 'maybe' ? 1 : 0),
    no: 4 + (answer === 'no' ? 1 : 0),
  };
  const replies = totals.yes + totals.maybe + totals.no;
  const selectedLabel =
    answer === 'yes' ? copy.selectedYes : answer === 'maybe' ? copy.selectedMaybe : copy.selectedNo;

  const stats = [
    { key: 'yes', label: copy.attending, value: totals.yes, color: 'bg-accent' },
    { key: 'maybe', label: copy.considering, value: totals.maybe, color: 'bg-(--paper-glow)/45' },
    { key: 'no', label: copy.declining, value: totals.no, color: 'bg-(--paper-3)' },
  ] as const;

  return (
    <section id="demo" aria-labelledby="demo-heading" className="py-16 sm:py-24">
      <Container width="wide">
        <div className="mx-auto mb-10 max-w-3xl text-center sm:mb-14">
          <h2 id="demo-heading" className="text-h1 text-primary">
            {copy.title}
          </h2>
          <p className="text-muted-foreground mx-auto mt-4 max-w-2xl text-lg leading-8">
            {copy.intro}
          </p>
        </div>

        <div className="grid items-stretch gap-6 lg:grid-cols-2 lg:gap-8">
          {/* The guest's side: the invitation, standing in a small arch of its own. */}
          <div className="relative isolate flex min-w-0 flex-col justify-between overflow-clip rounded-[2rem]">
            <PaperArch className="paper-arch-card">
              <PaperSheet depth={4} />
              <PaperSheet depth={3} />
              <PaperSheet depth={2} />
              <PaperSheet depth={1} />
            </PaperArch>
            <div className="px-10 pt-20 text-center sm:px-16 sm:pt-24">
              <Pomegranate className="mx-auto w-12 text-(--paper-3)" />
              <p className="text-secondary-foreground mt-4">{copy.welcome}</p>
              <h3 className="mt-1 text-4xl text-(--paper-3) sm:text-6xl">{copy.names}</h3>
              <p className="text-foreground mt-3">{copy.wedding}</p>
              <p className="text-primary mt-2 font-bold">
                {copy.date} · {copy.venue}
              </p>
            </div>
            <div className="bg-card shadow-lifted relative mx-3 mt-9 mb-3 rounded-3xl p-5 sm:mx-6 sm:mb-6 sm:p-6">
              <h4 className="text-primary text-center text-lg font-bold">{copy.rsvpQuestion}</h4>
              <div
                role="group"
                className="mt-4 grid gap-2 sm:grid-cols-3"
                aria-label={copy.rsvpQuestion}
              >
                {RESPONSES.map(({ answer: item, icon }) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={answer === item}
                    onClick={() => setAnswer(item)}
                    className={cn(
                      'flex min-h-12 items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-bold transition-colors',
                      answer === item
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border-strong bg-card text-primary hover:bg-secondary/60',
                    )}
                  >
                    <Icon name={icon} className="size-4" />
                    {copy[item]}
                  </button>
                ))}
              </div>
              {/* Kept in place when hidden, so the card does not change height under the
                  finger that just tapped. */}
              <div
                className={cn(
                  'mt-4 flex items-center justify-between',
                  answer !== 'yes' && 'invisible',
                )}
              >
                <span className="text-primary font-semibold">{copy.guests}</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    aria-label={locale === 'he' ? 'הפחתת מספר אורחים' : 'Decrease guests'}
                    disabled={guests <= 1}
                    onClick={() => setGuests((current) => Math.max(1, current - 1))}
                    className={stepClass}
                  >
                    <Icon name="minus" className="size-4" />
                  </button>
                  <span
                    className="text-primary min-w-6 text-center text-lg font-bold tabular-nums"
                    aria-live="polite"
                  >
                    {guests}
                  </span>
                  <button
                    type="button"
                    aria-label={locale === 'he' ? 'הגדלת מספר אורחים' : 'Increase guests'}
                    disabled={guests >= 10}
                    onClick={() => setGuests((current) => Math.min(10, current + 1))}
                    className={stepClass}
                  >
                    <Icon name="plus" className="size-4" />
                  </button>
                </div>
              </div>
              <p role="status" className="sr-only">
                {copy.answerSaved}
              </p>
            </div>
          </div>

          {/* The host's side: every reply is a dot, so a tap on the left is visible here. */}
          <div className="bg-surface-ink text-primary-foreground flex min-w-0 flex-col rounded-[2rem] p-6 sm:p-9">
            <p className="text-accent font-semibold">{copy.dashboard}</p>
            <h3 className="mt-1 text-2xl sm:text-3xl">{copy.dashboardTitle}</h3>
            <div className="mt-7 grid grid-cols-3 gap-3">
              {stats.map((stat) => (
                <div key={stat.key}>
                  <span className="block font-[family-name:var(--font-display)] text-5xl leading-none sm:text-6xl">
                    {stat.value}
                  </span>
                  <span className="mt-2.5 flex items-center gap-2 text-sm text-white/85 sm:text-base">
                    <span
                      aria-hidden="true"
                      className={cn('size-2.5 shrink-0 rounded-full', stat.color)}
                    />
                    {stat.label}
                  </span>
                </div>
              ))}
            </div>
            <div
              aria-hidden="true"
              className="mt-8 grid flex-1 grid-cols-10 content-center justify-items-center gap-y-2.5 sm:gap-y-3"
            >
              {Array.from({ length: replies }, (_, index) => {
                const group =
                  index < totals.yes
                    ? stats[0]
                    : index < totals.yes + totals.maybe
                      ? stats[1]
                      : stats[2];
                return (
                  <span
                    key={index}
                    className={cn(
                      'size-5 rounded-full transition-colors duration-300 sm:size-7',
                      group.color,
                    )}
                  />
                );
              })}
            </div>
            <div className="mt-8 flex items-center justify-between gap-4 border-t border-white/20 pt-5">
              <span className="text-white/85">{copy.selected}</span>
              <span className="text-accent text-lg font-bold" aria-live="polite">
                {selectedLabel}
                {answer === 'yes' ? ` · ${guests} ${copy.people}` : ''}
              </span>
            </div>
            <p className="mt-3 text-sm text-white/75">{copy.demoStats}</p>
          </div>
        </div>

        <div className="mt-10 text-center">
          <Link href={localePath(locale, '/signup')} className={buttonClass({ size: 'lg' })}>
            {copy.cta} <Icon name="arrow-forward" className="size-4" />
          </Link>
          <p className="text-muted-foreground mt-3 text-sm">{copy.footnote}</p>
        </div>
      </Container>
    </section>
  );
}

const stepClass =
  'border-border-strong text-primary hover:bg-secondary/60 flex size-11 items-center justify-center rounded-full border transition-colors disabled:opacity-40';

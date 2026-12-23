import Link from 'next/link';

import { buttonClass } from '@/components/ui/button';
import { Icon } from '@/components/ui/icons';
import { Container } from '@/components/ui/layout';
import { getDictionary } from '@/config/dictionary';
import {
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
import { supportWhatsAppUrl } from '@/lib/supportContact';

/**
 * The last thing on the page is the first thing it asked for, in the same arch seen from
 * the other side: the hero opened from the dark into light, and this opens from the page
 * into the evening of the event. The footer continues its darkest sheet.
 */
export function Closing({ locale }: { locale: Locale }) {
  const { landing, pricing, a11y } = getDictionary(locale);
  const { closing, hero } = landing;

  return (
    <section className="bg-surface-sand relative isolate overflow-clip [--background:var(--surface-sand)]">
      <PaperArch className="paper-arch-night">
        <PaperSheet depth={5} />
        <PaperSheet depth={4}>
          <Mirrored>
            <BroadBranch className="-bottom-10 left-[calc(var(--edge)-2rem)] w-[clamp(5rem,14vw,14rem)] -rotate-6" />
          </Mirrored>
        </PaperSheet>
        <PaperSheet depth={3}>
          <Mirrored>
            <Pomegranate className="bottom-[34%] left-[calc(var(--edge)-1.25rem)] w-[clamp(2.5rem,7vw,6.5rem)] rotate-12" />
            <OliveBranch className="-bottom-8 left-[calc(var(--edge)-2rem)] w-[clamp(5rem,13vw,13rem)] -rotate-12" />
          </Mirrored>
        </PaperSheet>
        <PaperSheet depth={2}>
          <Mirrored>
            <OliveBranch className="bottom-[30%] left-[calc(var(--edge)-2.5rem)] w-[clamp(3.5rem,8vw,8rem)] max-sm:hidden" />
          </Mirrored>
        </PaperSheet>
        <PaperSheet depth={1}>
          <Mirrored>
            <Dove className="top-[17rem] left-[calc(var(--side)+2rem)] w-[clamp(6rem,11vw,10rem)] -scale-x-100 text-(--paper-5)! max-xl:hidden" />
            <BroadBranch className="-bottom-14 -left-8 w-[clamp(5rem,17vw,17rem)] text-(--paper-1)!" />
          </Mirrored>
        </PaperSheet>
      </PaperArch>
      <Container width="wide" className="pt-44 pb-24 sm:pt-52 sm:pb-32">
        <div className="text-primary-foreground mx-auto max-w-[17.5rem] text-center min-[390px]:max-w-xs sm:max-w-xl">
          <Rosette className="text-accent mx-auto mb-5 size-8" />
          <h2 className="text-h1">{closing.title}</h2>
          <p className="mt-5 text-lg leading-8 text-white/90">{closing.body}</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href={localePath(locale, '/signup')}
              className={buttonClass({
                size: 'lg',
                className: 'bg-accent text-surface-ink hover:bg-(--paper-glow)',
              })}
            >
              {closing.cta} <Icon name="arrow-forward" className="size-4" />
            </Link>
            <a
              href={supportWhatsAppUrl(pricing.whatsappIntro.replace('{plan}', 'Basic'))}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClass({
                variant: 'ghost',
                size: 'lg',
                className: 'text-primary-foreground px-5 hover:bg-white/15',
              })}
            >
              <Icon name="whatsapp" />
              {closing.secondary}
              <span className="sr-only"> ({a11y.externalLink})</span>
            </a>
          </div>
          <ul className="mt-7 flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-sm font-semibold text-(--paper-glow)">
            {hero.facts.map((fact) => (
              <li key={fact} className="flex items-center gap-1.5">
                <Icon name="check" strokeWidth={2.4} className="size-4" />
                {fact}
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}

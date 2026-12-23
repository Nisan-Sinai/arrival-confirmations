import { Container } from '@/components/ui/layout';
import { getDictionary } from '@/config/dictionary';
import { FlowDemo } from '@/features/landing/FlowDemo';
import { WrittenHeading } from '@/features/landing/WrittenHeading';
import { LaceEdge } from '@/features/paper/Papercut';
import { defaultLocale, type Locale } from '@/lib/i18n';

/**
 * The three steps, now beside a phone that performs them.
 *
 * The steps were three numbered paragraphs, which is an accurate description of the
 * product and a poor demonstration of it. The drawing runs the same three steps on a
 * loop — the invitation arriving, the guest answering, the replies landing — so a
 * visitor who reads nothing still watches the thing work.
 *
 * The text is not decoration around the animation; it is the other way round. The SVG is
 * `aria-hidden` and carries no words, so the steps remain the only place the product is
 * explained, and they are as legible with motion off as with it on.
 */
export function RsvpFlowSteps({ locale = defaultLocale }: { locale?: Locale }) {
  const { flow } = getDictionary(locale);

  return (
    <section className="text-primary-foreground relative overflow-clip bg-(--paper-3) pb-20 sm:pb-28">
      <LaceEdge className="text-background" />
      <Container width="wide" className="pt-14 sm:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-20">
          <div>
            <p className="text-lg font-semibold text-(--paper-glow)">{flow.eyebrow}</p>
            <h2 className="text-h1 mt-2 max-w-xl">
              <WrittenHeading text={flow.title} trigger="scroll" />
            </h2>
            <ol className="reveal-stagger mt-10 grid gap-8 sm:mt-12">
              {flow.steps.map((step, index) => (
                <li key={step.title} className="reveal flex items-center gap-5 sm:gap-8">
                  <span
                    aria-hidden="true"
                    className="w-12 shrink-0 text-center font-[family-name:var(--font-display)] text-[4rem] leading-none text-(--accent) sm:w-16 sm:text-[5.5rem]"
                  >
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="text-xl sm:text-2xl">{step.title}</h3>
                    <p className="mt-1 leading-relaxed text-white/90 sm:text-lg">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="reveal flex justify-center">
            <FlowDemo
              playLabel={flow.demoPlay}
              caption={flow.demoCaption}
              closeLabel={flow.demoClose}
            />
          </div>
        </div>
      </Container>
    </section>
  );
}

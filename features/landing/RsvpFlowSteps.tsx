import { Container } from '@/components/ui/layout';
import { getDictionary } from '@/config/dictionary';
import { FlowDemo } from '@/features/landing/FlowDemo';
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
    <section className="py-20 sm:py-28">
      <Container width="wide">
        <div className="grid items-center gap-14 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-24">
          <div>
            <p className="text-accent-strong text-lg font-semibold">{flow.eyebrow}</p>
            <h2 className="text-h1 text-primary mt-2 max-w-xl">{flow.title}</h2>
            <ol className="divide-border-strong reveal-stagger mt-8 divide-y sm:mt-10">
              {flow.steps.map((step, index) => (
                <li
                  key={step.title}
                  className="reveal flex items-baseline gap-6 py-6 first:pt-0 last:pb-0 sm:gap-10 sm:py-8"
                >
                  <span
                    aria-hidden="true"
                    className="text-accent-strong w-9 shrink-0 text-center font-[family-name:var(--font-display)] text-5xl leading-none font-extralight sm:w-14 sm:text-7xl"
                  >
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="text-h3 text-primary">{step.title}</h3>
                    <p className="text-muted-foreground mt-1.5 leading-relaxed sm:text-lg">
                      {step.body}
                    </p>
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

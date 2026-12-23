import { ImageResponse } from 'next/og';
import { notFound } from 'next/navigation';

import { EMBLEM_DRAWING } from '@/features/invite/Emblem';
import { ornamentThemeFor } from '@/features/invite/ornamentTheme';
import { invitationPalette } from '@/features/invite/palette';
import { OG_DISPLAY_FONT, OgFrame } from '@/features/og/OgFrame';
import { OgText } from '@/features/og/OgText';
import {
  OG_IMAGE_CONTENT_TYPE,
  OG_IMAGE_SIZE,
  buildInvitationOgFields,
  loadOgFonts,
} from '@/lib/server/ogImage';
import { getEventBrandingByPublicId, getEventByPublicId } from '@/repositories/eventRepository';

/**
 * One invitation's share card (§12).
 *
 * This is the whole reason the OG work was worth doing. A host pastes the link into a
 * family WhatsApp group; what fifty relatives see is this image, and it has to say
 * *whose* simcha it is before anyone reads a word of the message above it. A single
 * product banner here would be worse than none — every invitation in the country
 * would preview identically.
 *
 * Sharing an invitation is not indexing one. The page carries `noindex` and this route
 * sits behind the same unguessable id, so nothing here widens the surface §4.2
 * protects: you cannot fetch this image without already holding the invitation.
 *
 * `revalidate` matches the page's, so an edited venue reaches the preview on the same
 * schedule it reaches the invitation, rather than on a second policy nobody remembers.
 */

export const alt = 'הזמנה לאירוע';
export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;
export const revalidate = 60;

interface OpengraphImageProps {
  readonly params: Promise<{ publicId: string }>;
}

const FACT_FONT_SIZE = 30;
const EMBLEM_HEIGHT = 112;

/**
 * One fact in the bottom row, with the dot that separates it from the fact before
 * it. `row-reverse` puts that dot on the fact's right — its *leading* edge in Hebrew.
 * Laid out as a plain row the dots drift to the left of their own text, which reads as
 * a stray separator dangling off the end of the line.
 */
function Fact({ children, first, dot }: { children: string; first: boolean; dot: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'row-reverse', alignItems: 'center', gap: 16 }}>
      {first ? null : (
        <div
          style={{
            display: 'flex',
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: dot,
          }}
        />
      )}
      <OgText fontSize={FACT_FONT_SIZE}>{children}</OgText>
    </div>
  );
}

export default async function InvitationOpengraphImage({ params }: OpengraphImageProps) {
  const { publicId } = await params;
  const [event, branding] = await Promise.all([
    getEventByPublicId(publicId),
    getEventBrandingByPublicId(publicId),
  ]);
  // Same answer as the page: an unknown id and an unpublished event are indistinguishable.
  if (event === null) notFound();

  const palette = invitationPalette(event.event_type, branding);
  const fields = buildInvitationOgFields(event);
  const emblem = EMBLEM_DRAWING[ornamentThemeFor(event.event_type)];
  // Built as a list so an event with no time, or no date at all, closes the row up
  // instead of rendering a stray separator.
  const facts = [fields.weekday, fields.date, fields.time].filter((value) => value !== '');

  return new ImageResponse(
    <OgFrame palette={palette}>
      <emblem.Drawing
        tints={[palette[4], palette[3]]}
        style={{ width: EMBLEM_HEIGHT * emblem.ratio, height: EMBLEM_HEIGHT, color: palette[2] }}
      />

      <OgText fontSize={31} style={{ marginTop: 14 }}>
        {fields.invitation}
      </OgText>

      <OgText
        fontSize={fields.honoreeSize}
        style={{
          marginTop: 4,
          fontFamily: OG_DISPLAY_FONT,
          lineHeight: 1.15,
          color: palette[1],
        }}
      >
        {fields.honoree}
      </OgText>

      {facts.length === 0 ? null : (
        <div
          style={{
            // The facts are separate boxes because of the dots between them, so the
            // row does its own right-to-left ordering: listed weekday, date, time and
            // laid out reversed. `OgText` handles the order *inside* each one.
            display: 'flex',
            flexDirection: 'row-reverse',
            alignItems: 'center',
            gap: 16,
            marginTop: 18,
            fontSize: FACT_FONT_SIZE,
            fontWeight: 700,
          }}
        >
          {facts.map((fact, index) => (
            <Fact key={fact} first={index === 0} dot={palette[3]}>
              {fact}
            </Fact>
          ))}
        </div>
      )}

      {fields.venue === '' ? null : (
        <OgText fontSize={28} style={{ marginTop: 6 }}>
          {fields.venue}
        </OgText>
      )}
    </OgFrame>,
    { ...size, fonts: await loadOgFonts() },
  );
}

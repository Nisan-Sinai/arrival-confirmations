import { BroadBranch, OliveBranch, Pomegranate, Rosette } from '@/features/paper/Papercut';
import type { PaperPalette } from '@/features/invite/palette';

/**
 * The papercut arch both share images are drawn inside (§12).
 *
 * This is not a React DOM component and cannot be reused as one. It is rendered by Satori,
 * which supports a deliberately small slice of CSS: flexbox only, no cascade, no class
 * names, no custom properties. The arch the site builds out of spread shadows is therefore
 * drawn here as paths, and the colours arrive as a palette instead of as tokens. The
 * drawings themselves are the same components the pages use.
 *
 * The design goal is one thing: the card in a WhatsApp thread and the page behind it are
 * recognisably the same object. A guest taps a blue arch with their nephew's name in it
 * and lands inside it.
 */

export const OG_DISPLAY_FONT = 'Suez One';

/** Distance of each opening from the sides and from the top, outermost first. */
const OPENINGS = [
  { side: 30, top: 14 },
  { side: 62, top: 32 },
  { side: 94, top: 50 },
  { side: 126, top: 68 },
  { side: 158, top: 86 },
] as const;

function openingPath({ side, top }: (typeof OPENINGS)[number]): string {
  const rise = 300;
  return `M${side} 640V${top + rise}A${600 - side} ${rise} 0 0 1 ${1200 - side} ${top + rise}V640Z`;
}

function Arch({ palette }: { palette: PaperPalette }) {
  return (
    <svg
      width="1200"
      height="630"
      viewBox="0 0 1200 630"
      style={{ position: 'absolute', top: 0, left: 0 }}
    >
      {OPENINGS.map((opening, index) => (
        <g key={opening.side}>
          <path d={openingPath(opening)} fill={palette[index + 1]} />
          {/* The shadow the sheet above throws just inside its own edge. */}
          {[18, 11, 5].map((width) => (
            <path
              key={width}
              d={openingPath({ side: opening.side, top: opening.top } as typeof opening)}
              fill="none"
              stroke={palette[0]}
              strokeOpacity="0.1"
              strokeWidth={width}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}

/** One side's foliage; the right is the left, reflected. */
function Foliage({ palette, side }: { palette: PaperPalette; side: 'left' | 'right' }) {
  const place = (offset: number, bottom: number, width: number, height: number, color: string) => ({
    position: 'absolute' as const,
    left: side === 'left' ? offset : 1200 - offset - width,
    bottom,
    width,
    height,
    color,
    ...(side === 'right' && { transform: 'scale(-1, 1)' }),
  });
  return (
    <>
      <OliveBranch style={place(130, -44, 176, 200, palette[4])} />
      <OliveBranch style={place(84, -40, 190, 215, palette[3])} />
      <Pomegranate style={place(66, 150, 84, 105, palette[2])} />
      <BroadBranch style={place(6, -52, 220, 226, palette[1])} />
      <Rosette style={place(34, 548, 40, 40, palette[3])} />
      <Rosette style={place(190, 584, 26, 26, palette[3])} />
    </>
  );
}

export function OgFrame({
  palette,
  children,
}: {
  palette: PaperPalette;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        display: 'flex',
        backgroundColor: palette[0],
        color: palette[0],
        fontFamily: 'Assistant',
      }}
    >
      <Arch palette={palette} />
      <Foliage palette={palette} side="left" />
      <Foliage palette={palette} side="right" />
      <div
        style={{
          display: 'flex',
          flex: 1,
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '104px 210px 24px',
          textAlign: 'center',
        }}
      >
        {children}
      </div>
    </div>
  );
}

import {
  Dove,
  PaperRings,
  Pomegranate,
  Rosette,
  Sheet,
  type PapercutProps,
} from '@/features/paper/Papercut';
import type { OrnamentTheme } from '@/features/invite/ornamentTheme';

/**
 * The papercut at the head of an invitation, one per kind of occasion.
 *
 * Drawn like the rest of the site's papercuts: one flat colour, with the detail made by
 * holes. Two colours at most, taken from the invitation's own palette, so the same bear is
 * blue on a brit and rose on a zeved habat.
 */
export function Emblem({ theme }: { theme: OrnamentTheme }) {
  return (
    <div
      aria-hidden="true"
      data-emblem={theme}
      className="flex items-end justify-center text-(--paper-3)"
    >
      {theme === 'wedding' && (
        <>
          <Dove className="w-16 -scale-x-100 text-(--paper-4) sm:w-28" />
          <PaperRings className="mx-1 mb-1 w-16 sm:w-20" />
          <Dove className="w-16 text-(--paper-4) sm:w-28" />
        </>
      )}
      {theme === 'nursery' && (
        <>
          <Rosette className="mb-9 w-6 text-(--paper-4)" />
          <TeddyBear className="mx-3 w-24 sm:w-28" />
          <Rosette className="mb-9 w-6 text-(--paper-4)" />
        </>
      )}
      {theme === 'mitzvah' && (
        <>
          <Rosette className="mb-8 w-6 text-(--paper-4)" />
          <TorahScroll className="mx-3 w-28 sm:w-32" />
          <Rosette className="mb-8 w-6 text-(--paper-4)" />
        </>
      )}
      {theme === 'festive' && <Balloons className="w-28 sm:w-32" />}
      {theme === 'henna' && (
        <>
          <Rosette className="mb-9 w-6 text-(--paper-4)" />
          <Hamsa className="mx-3 w-20 sm:w-24" />
          <Rosette className="mb-9 w-6 text-(--paper-4)" />
        </>
      )}
      {theme === 'floral' && <Pomegranate className="w-20 sm:w-24" />}
    </div>
  );
}

interface EmblemProps extends PapercutProps {
  /** The two quieter colours, for the one drawing that is not cut from a single sheet. */
  readonly tints?: readonly [string, string];
}

/**
 * The one drawing at the centre of each scene, for a surface with room for only that.
 *
 * The proportions come with it because the share images need them: that renderer stretches
 * an SVG to the box it is given instead of fitting it.
 */
export const EMBLEM_DRAWING: Readonly<
  Record<
    OrnamentTheme,
    { readonly Drawing: (props: EmblemProps) => React.ReactNode; readonly ratio: number }
  >
> = {
  wedding: { Drawing: PaperRings, ratio: 200 / 130 },
  nursery: { Drawing: TeddyBear, ratio: 160 / 140 },
  mitzvah: { Drawing: TorahScroll, ratio: 180 / 140 },
  festive: { Drawing: Balloons, ratio: 180 / 170 },
  henna: { Drawing: Hamsa, ratio: 140 / 170 },
  floral: { Drawing: Pomegranate, ratio: 160 / 200 },
};

function TeddyBear(props: PapercutProps) {
  return (
    <Sheet viewBox="0 0 160 140" {...props}>
      <path
        fillRule="evenodd"
        d="M36 12A26 26 0 0 0 20 58Q14 72 16 86C20 118 46 136 80 136S140 118 144 86Q146 72 140 58A26 26 0 0 0 124 12Q110 10 102 22Q80 14 58 22Q50 10 36 12ZM38 26A13 13 0 0 1 48 30Q36 38 30 47A13 13 0 0 1 38 26ZM122 26A13 13 0 0 1 130 47Q124 38 112 30A13 13 0 0 1 122 26ZM54 62A6.5 6.5 0 1 1 53.9 62ZM106 62A6.5 6.5 0 1 1 105.9 62ZM80 78C100 78 112 90 112 103C112 117 98 126 80 126S48 117 48 103C48 90 60 78 80 78Z"
      />
      <path d="M69 88Q80 82 91 88Q92 98 82 101V107Q88 113 96 108L98 112Q88 119 80 112Q72 119 62 112L64 108Q72 113 78 107V101Q68 98 69 88Z" />
    </Sheet>
  );
}

const SCROLL_LINES = [48, 58, 68, 78, 88];

function TorahScroll(props: PapercutProps) {
  return (
    <Sheet viewBox="0 0 180 140" {...props}>
      {[34, 146].map((x) => (
        <g key={x}>
          <circle cx={x} cy="9" r="7" />
          <rect x={x - 4} y="14" width="8" height="112" />
          <rect x={x - 17} y="20" width="34" height="8" rx="4" />
          <rect x={x - 14} y="31" width="28" height="78" rx="6" />
          <rect x={x - 17} y="112" width="34" height="8" rx="4" />
          <circle cx={x} cy="131" r="7" />
        </g>
      ))}
      <path
        fillRule="evenodd"
        d={`M50 34H130V106H50Z${SCROLL_LINES.map(
          (y, index) =>
            `M60 ${y - 2}H${index === 4 ? 100 : 120}V${y + 2}H${index === 4 ? 100 : 60}Z`,
        ).join('')}`}
      />
    </Sheet>
  );
}

function Balloons({ tints = ['var(--paper-5)', 'var(--paper-4)'], ...props }: EmblemProps) {
  return (
    <Sheet viewBox="0 0 180 170" {...props}>
      <path
        d="M50 92Q60 130 90 166M90 78Q88 120 90 166M130 92Q120 130 90 166"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
      />
      <path
        fill={tints[0]}
        fillRule="evenodd"
        d="M130 24C150 24 164 40 162 60C160 78 146 90 134 92L138 100H124L128 92C112 90 100 76 100 58C100 38 112 24 130 24ZM138 34Q152 40 152 56Q146 42 138 34Z"
      />
      <path
        fill={tints[1]}
        fillRule="evenodd"
        d="M50 24C68 24 80 38 80 58C80 76 68 90 52 92L56 100H42L46 92C34 90 20 78 18 60C16 40 30 24 50 24ZM42 34Q34 42 28 56Q28 40 42 34Z"
      />
      <path
        fillRule="evenodd"
        d="M90 4C112 4 126 20 126 42C126 62 112 76 93 79L98 88H82L87 79C68 76 54 62 54 42C54 20 68 4 90 4ZM80 15Q66 22 64 40Q70 26 80 15Z"
      />
    </Sheet>
  );
}

function Hamsa(props: PapercutProps) {
  return (
    <Sheet viewBox="0 0 140 170" {...props}>
      <path
        fillRule="evenodd"
        d="M70 4C79 4 83 11 83 20V66H88V26C88 17 92 12 100 12S112 17 112 26V82C116 74 121 70 128 72C137 75 137 84 134 92C126 128 104 166 70 166S14 128 6 92C3 84 3 75 12 72C19 70 24 74 28 82V26C28 17 32 12 40 12S52 17 52 26V66H57V20C57 11 61 4 70 4ZM70 84Q96 90 106 110Q96 132 70 138Q44 132 34 110Q44 90 70 84ZM70 22L75 32L70 42L65 32ZM40 30L45 40L40 50L35 40ZM100 30L105 40L100 50L95 40ZM70 146L74 152L70 158L66 152Z"
      />
      <path fillRule="evenodd" d="M70 92A18 18 0 1 1 69.9 92ZM70 103A7 7 0 1 0 70.1 103Z" />
    </Sheet>
  );
}

import type { CSSProperties, ReactNode } from 'react';

import { cn } from '@/lib/utils';

/**
 * Papercuts.
 *
 * The site's visual language is the Jewish papercut: the craft that has decorated
 * marriage contracts and holiday walls for centuries, cut from one sheet, symmetrical,
 * full of pomegranates, birds and branches. Everything here is drawn the way a papercut
 * is made: one flat colour per sheet, detail made by *holes* rather than by lines, and
 * depth made by stacking sheets with a shadow between them.
 *
 * All of it is inline SVG on `currentColor`. There is nothing to download, the drawings
 * are sharp at any density, and a sheet takes its colour from the text colour of
 * whatever it is placed in, which is how an invitation tints its artwork to the host's
 * own palette without a second set of drawings.
 *
 * Every drawing is decoration and hidden from assistive technology.
 */

const round = (value: number) => Math.round(value * 10) / 10;

interface Point {
  readonly x: number;
  readonly y: number;
}

/** A pointed leaf lying along `angle`, with the vein cut out of it. */
function leaf(from: Point, angle: number, length: number, width: number): string {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const at = (along: number, across: number) =>
    `${round(from.x + cos * along * length - sin * across * width)} ${round(
      from.y + sin * along * length + cos * across * width,
    )}`;
  return (
    `M${at(0, 0)}C${at(0.22, -0.62)} ${at(0.72, -0.56)} ${at(1, 0)}` +
    `C${at(0.72, 0.56)} ${at(0.22, 0.62)} ${at(0, 0)}Z` +
    `M${at(0.2, 0)}Q${at(0.5, 0.1)} ${at(0.8, 0)}Q${at(0.5, -0.1)} ${at(0.2, 0)}Z`
  );
}

/** Leaves in pairs along a bending stem, shrinking towards the tip. */
function branchPath(pairs: number, size: number, bend: number): { leaves: string; stem: string } {
  const start = { x: 20, y: 300 };
  const control = { x: 60 + bend, y: 150 };
  const end = { x: 190 + bend * 0.4, y: 24 };
  const on = (t: number): Point => ({
    x: (1 - t) ** 2 * start.x + 2 * (1 - t) * t * control.x + t ** 2 * end.x,
    y: (1 - t) ** 2 * start.y + 2 * (1 - t) * t * control.y + t ** 2 * end.y,
  });
  let leaves = '';
  for (let index = 0; index < pairs; index += 1) {
    const t = 0.1 + (index / pairs) * 0.84;
    const here = on(t);
    const next = on(t + 0.02);
    const heading = Math.atan2(next.y - here.y, next.x - here.x);
    const scale = size * (1 - t * 0.45);
    leaves += leaf(here, heading - 0.85, scale, scale * 0.42);
    leaves += leaf(here, heading + 0.85, scale, scale * 0.42);
  }
  const tip = on(1);
  leaves += leaf(tip, Math.atan2(end.y - control.y, end.x - control.x), size * 0.6, size * 0.24);
  return {
    leaves,
    stem: `M${start.x} ${start.y}Q${control.x} ${control.y} ${end.x} ${end.y}`,
  };
}

const OLIVE = branchPath(8, 74, 0);
const BROAD = branchPath(5, 112, 24);

export interface PapercutProps {
  readonly className?: string;
  readonly style?: CSSProperties;
}

export function Sheet({
  viewBox,
  className,
  style,
  children,
}: PapercutProps & { viewBox: string; children: ReactNode }) {
  return (
    <svg
      viewBox={viewBox}
      aria-hidden="true"
      // An attribute and not a class: the share images draw these too, and that renderer
      // has no stylesheet.
      fill="currentColor"
      className={cn('pointer-events-none', className)}
      style={style}
    >
      {children}
    </svg>
  );
}

/** A slender branch, for the edges of a sheet. */
export function OliveBranch(props: PapercutProps) {
  return (
    <Sheet viewBox="-40 -30 300 340" {...props}>
      <path d={OLIVE.stem} fill="none" stroke="currentColor" strokeWidth="6" />
      <path d={OLIVE.leaves} fillRule="evenodd" />
    </Sheet>
  );
}

/** The fuller, larger-leafed branch, for the corners. */
export function BroadBranch(props: PapercutProps) {
  return (
    <Sheet viewBox="-60 -60 370 380" {...props}>
      <path d={BROAD.stem} fill="none" stroke="currentColor" strokeWidth="8" />
      <path d={BROAD.leaves} fillRule="evenodd" />
    </Sheet>
  );
}

const SEEDS: readonly Point[] = [
  { x: 86, y: 98 },
  { x: 100, y: 90 },
  { x: 114, y: 98 },
  { x: 79, y: 114 },
  { x: 93, y: 113 },
  { x: 107, y: 113 },
  { x: 121, y: 114 },
  { x: 86, y: 129 },
  { x: 100, y: 130 },
  { x: 114, y: 129 },
  { x: 93, y: 145 },
  { x: 107, y: 145 },
];

/** A pomegranate cut open: the seeds are what is left standing inside the hole. */
export function Pomegranate(props: PapercutProps) {
  return (
    <Sheet viewBox="20 0 160 200" {...props}>
      <path
        fillRule="evenodd"
        d="M100 52C92 40 84 22 74 10L88 20 100 4 112 20 126 10C116 22 108 40 100 52ZM100 46C150 44 176 80 174 120C172 164 140 194 100 194C60 194 28 164 26 120C24 80 50 44 100 46ZM100 72C124 78 138 98 137 120C136 142 120 160 100 168C80 160 64 142 63 120C62 98 76 78 100 72Z"
      />
      {SEEDS.map((seed) => (
        <path
          key={`${seed.x}-${seed.y}`}
          d={`M${seed.x} ${seed.y - 7}C${seed.x + 7} ${seed.y} ${seed.x + 5} ${seed.y + 7} ${seed.x} ${seed.y + 7}C${seed.x - 5} ${seed.y + 7} ${seed.x - 7} ${seed.y} ${seed.x} ${seed.y - 7}Z`}
        />
      ))}
    </Sheet>
  );
}

const PETALS = Array.from({ length: 8 }, (_, index) =>
  leaf(
    {
      x: 100 + Math.cos((index * Math.PI) / 4) * 20,
      y: 100 + Math.sin((index * Math.PI) / 4) * 20,
    },
    (index * Math.PI) / 4,
    74,
    52,
  ),
).join('');

/** An anemone, the red flower of an Israeli winter. */
export function Anemone(props: PapercutProps) {
  return (
    <Sheet viewBox="0 0 200 200" {...props}>
      <path d={PETALS} fillRule="evenodd" />
      <circle cx="100" cy="100" r="13" />
    </Sheet>
  );
}

/** A dove in flight with a sprig, wing and tail feathered by slits. */
export function Dove(props: PapercutProps) {
  return (
    <Sheet viewBox="-18 0 278 200" {...props}>
      <path
        fillRule="evenodd"
        d="M10 88C22 74 40 68 58 74C66 77 73 83 80 90C84 58 104 24 146 4C142 22 146 34 156 42C152 56 154 66 162 74C156 84 154 92 158 100C184 98 214 88 250 66C246 84 236 98 222 108C234 110 244 116 252 126C228 132 206 134 186 132C166 152 134 162 104 154C74 146 56 124 44 100C32 98 20 94 10 88ZM50 82A4 4 0 1 0 50 90A4 4 0 1 0 50 82ZM98 92C102 66 114 44 134 26C122 48 114 70 112 94ZM120 95C122 76 130 60 142 48C136 64 132 80 132 97ZM140 98C141 88 144 80 150 74C148 84 148 92 149 99ZM180 112C198 110 212 104 226 94C214 110 198 118 182 119Z"
      />
      <path
        d={leaf({ x: 8, y: 92 }, 2.1, 34, 13) + leaf({ x: 12, y: 92 }, 1.35, 34, 13)}
        fillRule="evenodd"
      />
    </Sheet>
  );
}

/** Two rings, for a wedding. */
export function PaperRings(props: PapercutProps) {
  return (
    <Sheet viewBox="0 0 200 130" {...props}>
      <path
        fillRule="evenodd"
        d="M72 28A50 50 0 1 0 72 128A50 50 0 1 0 72 28ZM72 40A38 38 0 1 1 72 116A38 38 0 1 1 72 40ZM128 28A50 50 0 1 0 128 128A50 50 0 1 0 128 28ZM128 40A38 38 0 1 1 128 116A38 38 0 1 1 128 40ZM128 26L112 12 119 2H137L144 12Z"
      />
    </Sheet>
  );
}

/** A small six-pointed rosette, the site's full stop. */
export function Rosette(props: PapercutProps) {
  return (
    <Sheet viewBox="0 0 48 48" {...props}>
      <path
        fillRule="evenodd"
        d={Array.from({ length: 6 }, (_, index) =>
          leaf(
            {
              x: 24 + Math.cos((index * Math.PI) / 3) * 5,
              y: 24 + Math.sin((index * Math.PI) / 3) * 5,
            },
            (index * Math.PI) / 3,
            17,
            10,
          ),
        ).join('')}
      />
      <circle cx="24" cy="24" r="3" />
    </Sheet>
  );
}

/**
 * The five sheets of an arch, outermost first.
 *
 * Each is an opening whose enormous spread shadow *is* the sheet around it, so an arch
 * fits any box without a drawing per screen size, and the shadow it throws on the sheet
 * behind is the browser's own. See `.paper-sheet` in `globals.css`.
 */
export function PaperArch({
  className,
  children,
}: {
  className?: string;
  /** Artwork for the sheets, as `PaperSheet` elements from the back to the front. */
  children: ReactNode;
}) {
  return (
    <div aria-hidden="true" className={cn('paper-arch', className)}>
      {children}
    </div>
  );
}

export function PaperSheet({
  depth,
  children,
}: {
  depth: 1 | 2 | 3 | 4 | 5;
  children?: ReactNode;
}) {
  return (
    <div className="paper-sheet" data-depth={depth}>
      <span className="paper-opening" />
      {children}
    </div>
  );
}

/**
 * The lace edge of the sheet above, hanging over the top of a band.
 *
 * Takes its colour from `className`, which should be the colour of whatever precedes it.
 */
export function LaceEdge({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('paper-lace', className)} />;
}

/** One side of the fold, and its reflection. */
export function Mirrored({ children }: { children: ReactNode }) {
  return (
    <>
      <div className="paper-side">{children}</div>
      <div className="paper-side -scale-x-100">{children}</div>
    </>
  );
}

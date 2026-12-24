/**
 * The walkthrough: a phone showing the three steps, cycling.
 *
 * This is the site's demo film, and it is drawn rather than filmed on purpose. A real
 * clip would be a megabyte or two to download before a visitor on a phone learns
 * anything, it would need a poster frame to avoid a blank rectangle while it loads, it
 * would need captions to be usable without sound, and it would go stale the first time a
 * button moved. Twelve seconds of SVG costs nothing, cannot buffer, and stays correct
 * because it is abstract.
 *
 * It also says nothing it would have to be careful about. A screen recording of this
 * product is a recording of somebody's guest list.
 *
 * No text inside the drawing, which is not laziness: it makes the same file correct in
 * Hebrew and English, and it keeps the animation from carrying meaning a screen reader
 * cannot reach. The whole thing is `aria-hidden`, and the steps beside it — real text,
 * from the dictionary — are what actually explain the product.
 *
 * Scenes are stacked in one grid cell rather than swapped, so nothing reflows as they
 * change: the box is the height of the tallest scene from the first frame.
 */
export function FlowWalkthrough() {
  return (
    <svg
      viewBox="0 0 220 391"
      fill="none"
      aria-hidden="true"
      className="h-full w-full"
      role="presentation"
    >
      {/* The handset. Drawn once, behind every scene. */}
      <rect
        x="4"
        y="4"
        width="212"
        height="383"
        rx="23"
        className="fill-background stroke-border-strong"
        strokeWidth="1.5"
      />
      <rect x="86" y="14" width="48" height="6" rx="3" className="fill-border-strong" />

      {/* ---- Scene one: the invitation arrives in the thread ---- */}
      <g className="demo-scene demo-scene-1">
        <circle cx="34" cy="49" r="11" className="fill-accent-soft" />
        <rect x="54" y="42" width="70" height="6" rx="3" className="fill-primary/45" />
        <rect x="54" y="53" width="42" height="4" rx="2" className="fill-primary/20" />

        <rect x="20" y="78" width="120" height="34" rx="12" className="fill-secondary" />
        <rect x="32" y="88" width="86" height="5" rx="2.5" className="fill-primary/35" />
        <rect x="32" y="99" width="56" height="5" rx="2.5" className="fill-primary/20" />

        {/* The one that slides in: the host's message, with the invitation in it. */}
        <g className="demo-bubble">
          <rect x="52" y="124" width="148" height="164" rx="14" className="fill-success-soft" />
          <rect x="59" y="131" width="134" height="126" rx="9" className="fill-card" />
          <image href="/flowers/sprig-wedding-240.webp" x="102" y="137" width="48" height="64" />
          <rect x="88" y="212" width="76" height="8" rx="4" className="fill-primary/70" />
          <rect x="98" y="229" width="56" height="5" rx="2.5" className="fill-primary/25" />
          <rect x="66" y="268" width="92" height="6" rx="3" className="fill-success/60" />
        </g>
      </g>

      {/* ---- Scene two: the guest answers ---- */}
      <g className="demo-scene demo-scene-2">
        <image href="/flowers/sprig-wedding-240.webp" x="74" y="32" width="72" height="96" />
        <rect x="52" y="140" width="116" height="10" rx="5" className="fill-primary/75" />
        <rect x="70" y="160" width="80" height="5" rx="2.5" className="fill-primary/25" />
        <rect x="84" y="171" width="52" height="5" rx="2.5" className="fill-primary/25" />

        {/* The three answers, with the first one chosen. */}
        <rect x="28" y="262" width="164" height="30" rx="15" className="fill-primary" />
        <rect x="72" y="274" width="76" height="6" rx="3" className="fill-white/85" />
        <rect
          x="28.75"
          y="300.75"
          width="162.5"
          height="26.5"
          rx="13.25"
          className="stroke-border-strong"
          strokeWidth="1.5"
        />
        <rect x="80" y="311" width="60" height="6" rx="3" className="fill-primary/30" />
        <rect
          x="28.75"
          y="336.75"
          width="162.5"
          height="26.5"
          rx="13.25"
          className="stroke-border-strong"
          strokeWidth="1.5"
        />
        <rect x="86" y="347" width="48" height="6" rx="3" className="fill-primary/30" />

        {/* The tap. */}
        <circle cx="110" cy="277" r="22" className="demo-tap fill-accent" />
      </g>

      {/* ---- Scene three: the answers land on the dashboard ---- */}
      <g className="demo-scene demo-scene-3">
        <rect x="20" y="40" width="84" height="56" rx="12" className="fill-success-soft" />
        <rect x="32" y="54" width="32" height="14" rx="4" className="fill-success/75" />
        <rect x="32" y="77" width="46" height="5" rx="2.5" className="fill-success/35" />

        <rect x="116" y="40" width="84" height="56" rx="12" className="fill-accent-soft" />
        <rect x="128" y="54" width="24" height="14" rx="4" className="fill-accent-strong/75" />
        <rect x="128" y="77" width="40" height="5" rx="2.5" className="fill-accent-strong/30" />

        {/* The bar that fills as replies come in. */}
        <rect x="20" y="112" width="180" height="12" rx="6" className="fill-secondary" />
        <rect x="20" y="112" width="180" height="12" rx="6" className="fill-primary demo-fill" />

        {/* A settling list of guests underneath. */}
        {[0, 1, 2, 3, 4].map((row) => (
          <g key={row}>
            <circle cx="33" cy={157 + row * 42} r="10" className="fill-secondary" />
            <rect
              x="54"
              y={150 + row * 42}
              width={96 - row * 11}
              height="6"
              rx="3"
              className="fill-primary/45"
            />
            <rect
              x="54"
              y={161 + row * 42}
              width={48 + row * 4}
              height="4"
              rx="2"
              className="fill-primary/20"
            />
            <circle
              cx="190"
              cy={157 + row * 42}
              r="5"
              className={row === 3 ? 'fill-accent' : 'fill-success/70'}
            />
          </g>
        ))}
      </g>
    </svg>
  );
}

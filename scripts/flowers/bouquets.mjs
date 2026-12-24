import {
  random,
  jitter,
  setSeed,
  quad,
  dirAt,
  anemone,
  peony,
  bud,
  leaf,
  stem,
  branch,
  blade,
  poppy,
  daisy,
  nigella,
  lupine,
  wheat,
  marigold,
  mist,
  splash,
} from './watercolour.mjs';
const PIGMENT = {
  blush: ['#fad8d0', '#f0a3a4', '#c9506b'],
  coral: ['#fbc3a4', '#f28a68', '#cf4a3a'],
  red: ['#f58a74', '#e0402f', '#9d1528'],
  orange: ['#ffc872', '#f28a26', '#c24d10'],
  blue: ['#c4d6f5', '#6f97de', '#2c4fa6'],
  sky: ['#cfe4f6', '#86b7e4', '#3a74b8'],
  lilac: ['#dccff0', '#a98bd6', '#6a47ad'],
  pink: ['#fbc9de', '#ee83b1', '#bb2f72'],
  white: ['#f4f0f1', '#dfd6de', '#9f91a8'],
  butter: ['#fdeab0', '#f6cf62', '#d99a26'],
  wine: ['#e59aa6', '#b8324f', '#6d1230'],
  peach: ['#fde0c8', '#f7b990', '#dc7f55'],
  teal: ['#c2e2e2', '#6fb3b8', '#23727f'],
};
const GREEN = {
  sage: ['#a3bda6', '#5b8671'],
  deep: ['#5f9079', '#1f5747'],
  fresh: ['#a9c77c', '#5d8b3c'],
  olive: ['#a7b183', '#5f7145'],
  wheat: ['#f0d69a', '#c7963f'],
};
// theme: big, mid, small flowers [painter,palette,size], leaves [kind, greens], tint of the wet wash
export const BOUQUETS = {
  house: {
    big: [
      [anemone, PIGMENT.red],
      [peony, PIGMENT.blush],
      [poppy, PIGMENT.coral],
    ],
    mid: [
      [nigella, PIGMENT.sky],
      [anemone, PIGMENT.lilac],
      [peony, PIGMENT.peach],
    ],
    small: [
      [daisy, PIGMENT.white],
      [nigella, PIGMENT.blue],
      [daisy, PIGMENT.butter],
    ],
    spike: [['lupine', PIGMENT.blue], ['wheat']],
    leaf: [
      ['olive', GREEN.deep],
      ['fern', GREEN.fresh],
      ['euc', GREEN.sage],
    ],
    mist: ['#f9cfc4', '#cfe0f3'],
    berry: '#c9506b',
  },
  wedding: {
    big: [
      [peony, PIGMENT.blush],
      [anemone, PIGMENT.white],
      [peony, PIGMENT.white],
    ],
    mid: [
      [anemone, PIGMENT.white],
      [peony, PIGMENT.peach],
    ],
    small: [
      [daisy, PIGMENT.white],
      [peony, PIGMENT.blush],
    ],
    spike: [],
    leaf: [
      ['euc', GREEN.sage],
      ['olive', GREEN.deep],
      ['euc', GREEN.sage],
    ],
    mist: ['#f8d5cd', '#d5e4d8'],
    berry: '#d98d8f',
  },
  engagement: {
    big: [
      [anemone, PIGMENT.pink],
      [peony, PIGMENT.blush],
    ],
    mid: [
      [peony, PIGMENT.pink],
      [anemone, PIGMENT.white],
    ],
    small: [
      [daisy, PIGMENT.white],
      [nigella, PIGMENT.lilac],
    ],
    spike: [],
    leaf: [
      ['olive', GREEN.deep],
      ['fern', GREEN.fresh],
    ],
    mist: ['#fbd0e0', '#e6daf3'],
    berry: '#bb2f72',
  },
  henna: {
    big: [
      [marigold, PIGMENT.orange],
      [poppy, PIGMENT.red],
      [peony, PIGMENT.wine],
    ],
    mid: [
      [marigold, PIGMENT.orange],
      [peony, PIGMENT.coral],
    ],
    small: [
      [daisy, PIGMENT.butter],
      [marigold, PIGMENT.butter],
    ],
    spike: [],
    leaf: [
      ['olive', GREEN.deep],
      ['fern', GREEN.olive],
    ],
    mist: ['#ffd9a0', '#f7bfae'],
    berry: '#9d1528',
  },
  brit_mila: {
    big: [
      [nigella, PIGMENT.sky],
      [anemone, PIGMENT.blue],
    ],
    mid: [
      [nigella, PIGMENT.blue],
      [daisy, PIGMENT.white],
    ],
    small: [
      [daisy, PIGMENT.white],
      [nigella, PIGMENT.sky],
    ],
    spike: [['lupine', PIGMENT.blue]],
    leaf: [
      ['euc', GREEN.sage],
      ['fern', GREEN.deep],
    ],
    mist: ['#cbe0f5', '#dcebdc'],
    berry: '#3a74b8',
  },
  britah: {
    big: [
      [peony, PIGMENT.pink],
      [anemone, PIGMENT.blush],
    ],
    mid: [
      [anemone, PIGMENT.pink],
      [peony, PIGMENT.blush],
    ],
    small: [
      [daisy, PIGMENT.white],
      [daisy, PIGMENT.white],
    ],
    spike: [],
    leaf: [
      ['fern', GREEN.fresh],
      ['euc', GREEN.sage],
    ],
    mist: ['#fcd3e3', '#fbe6cf'],
    berry: '#e06d9d',
  },
  pidyon_haben: {
    big: [
      [anemone, PIGMENT.teal],
      [anemone, PIGMENT.white],
    ],
    mid: [
      [nigella, PIGMENT.sky],
      [daisy, PIGMENT.white],
    ],
    small: [
      [daisy, PIGMENT.white],
      [daisy, PIGMENT.butter],
    ],
    spike: [['wheat']],
    leaf: [
      ['olive', GREEN.deep],
      ['euc', GREEN.sage],
    ],
    mist: ['#cfe8e6', '#fbeccb'],
    berry: '#23727f',
  },
  upsherin: {
    big: [
      [daisy, PIGMENT.white],
      [anemone, PIGMENT.butter],
    ],
    mid: [
      [daisy, PIGMENT.white],
      [nigella, PIGMENT.sky],
    ],
    small: [
      [daisy, PIGMENT.butter],
      [daisy, PIGMENT.white],
    ],
    spike: [['wheat']],
    leaf: [
      ['fern', GREEN.fresh],
      ['olive', GREEN.olive],
    ],
    mist: ['#fdebb5', '#d9ecd0'],
    berry: '#d99a26',
  },
  bar_mitzvah: {
    big: [
      [anemone, PIGMENT.blue],
      [anemone, PIGMENT.white],
    ],
    mid: [
      [nigella, PIGMENT.blue],
      [anemone, PIGMENT.sky],
    ],
    small: [
      [nigella, PIGMENT.sky],
      [daisy, PIGMENT.white],
    ],
    spike: [['lupine', PIGMENT.blue]],
    leaf: [
      ['olive', GREEN.deep],
      ['olive', GREEN.sage],
    ],
    mist: ['#cbd9f3', '#dbe7dd'],
    berry: '#2c4fa6',
  },
  bat_mitzvah: {
    big: [
      [anemone, PIGMENT.lilac],
      [peony, PIGMENT.blush],
    ],
    mid: [
      [nigella, PIGMENT.lilac],
      [peony, PIGMENT.pink],
    ],
    small: [
      [daisy, PIGMENT.white],
      [nigella, PIGMENT.sky],
    ],
    spike: [['lupine', PIGMENT.lilac]],
    leaf: [
      ['euc', GREEN.sage],
      ['fern', GREEN.fresh],
    ],
    mist: ['#e2d6f4', '#fbd8e2'],
    berry: '#6a47ad',
  },
  birthday: {
    big: [
      [poppy, PIGMENT.coral],
      [anemone, PIGMENT.butter],
      [poppy, PIGMENT.red],
    ],
    mid: [
      [nigella, PIGMENT.sky],
      [marigold, PIGMENT.orange],
    ],
    small: [
      [daisy, PIGMENT.white],
      [daisy, PIGMENT.butter],
      [nigella, PIGMENT.blue],
    ],
    spike: [['lupine', PIGMENT.lilac]],
    leaf: [
      ['fern', GREEN.fresh],
      ['olive', GREEN.olive],
    ],
    mist: ['#fdd9b8', '#cfe4f4'],
    berry: '#cf4a3a',
  },
  // The two below belong to no kind of event: they are for hosts who chose their own
  // colours, where no other bunch is in the wine reds or the greens.
  wine: {
    big: [
      [anemone, PIGMENT.wine],
      [peony, PIGMENT.blush],
    ],
    mid: [
      [peony, PIGMENT.wine],
      [anemone, PIGMENT.white],
    ],
    small: [
      [daisy, PIGMENT.white],
      [peony, PIGMENT.peach],
    ],
    spike: [],
    leaf: [
      ['olive', GREEN.deep],
      ['euc', GREEN.sage],
    ],
    mist: ['#f3cbd2', '#dfe8dc'],
    berry: '#6d1230',
  },
  green: {
    big: [
      [anemone, PIGMENT.white],
      [daisy, PIGMENT.white],
    ],
    mid: [
      [daisy, PIGMENT.white],
      [anemone, PIGMENT.white],
    ],
    small: [
      [daisy, PIGMENT.white],
      [daisy, PIGMENT.butter],
    ],
    spike: [],
    leaf: [
      ['euc', GREEN.deep],
      ['fern', GREEN.fresh],
      ['olive', GREEN.deep],
    ],
    mist: ['#d3e6d5', '#e6eccb'],
    berry: '#8fae5a',
  },
  other: {
    big: [
      [anemone, PIGMENT.red],
      [poppy, PIGMENT.red],
    ],
    mid: [
      [anemone, PIGMENT.coral],
      [daisy, PIGMENT.white],
    ],
    small: [
      [daisy, PIGMENT.white],
      [daisy, PIGMENT.butter],
    ],
    spike: [['wheat']],
    leaf: [
      ['olive', GREEN.deep],
      ['olive', GREEN.sage],
    ],
    mist: ['#f9cdc0', '#dfe8d2'],
    berry: '#9d1528',
  },
};
const pick = (a, i) => a[i % a.length];
const bloom = (c, f, x, y, r, o = {}) => {
  c.save();
  c.translate(x, y);
  c.rotate(o.tilt ?? jitter() * 0.5);
  f[0](c, 0, 0, r * (f[0] === daisy ? 0.86 : f[0] === nigella ? 0.95 : 1), f[1], {
    ...o,
    squash: o.squash ?? 0.9 + random() * 0.1,
  });
  c.restore();
};
/** A corner: gathered at the top right, trailing left along the edge and down the side. S = side length. */
export function corner(c, t, S, seed) {
  setSeed(seed);
  const u = S / 1000,
    X = (v) => v * u,
    Y = (v) => v * u;
  mist(c, X(720), Y(230), X(330), Y(220), t.mist[0], 0.12);
  mist(c, X(860), Y(480), X(150), Y(260), t.mist[1], 0.1);
  const lf = (i) => pick(t.leaf, i);
  const B = (a, b, d, n, i, s) =>
    branch(
      c,
      [X(a[0]), Y(a[1])],
      [X(b[0]), Y(b[1])],
      [X(d[0]), Y(d[1])],
      n,
      lf(i)[0],
      lf(i)[1],
      X(s),
    );
  B([640, 170], [380, 190], [90, 60], 11, 0, 92);
  B([870, 360], [930, 620], [850, 930], 11, 0, 92);
  B([600, 230], [430, 330], [250, 340], 8, 1, 84);
  B([800, 430], [770, 600], [660, 740], 8, 1, 84);
  B([560, 120], [430, 40], [300, -10], 7, 2, 80);
  B([930, 420], [1010, 560], [985, 720], 7, 2, 80);
  branch(c, [X(620), Y(250)], [X(500), Y(420)], [X(440), Y(500)], 8, 'berry', lf(0)[1], X(90), {
    berry: t.berry,
  });
  branch(c, [X(760), Y(420)], [X(640), Y(520)], [X(560), Y(600)], 7, 'berry', lf(0)[1], X(80), {
    berry: t.berry,
  });
  if (t.spike.length) {
    const k = pick(t.spike, 0);
    const sp = (q, s) =>
      k[0] === 'wheat' ? wheat(c, q, X(s), GREEN.wheat) : lupine(c, q, X(s), k[1], GREEN.fresh);
    sp(quad([X(700), Y(220)], [X(520), Y(270)], [X(350), Y(210)]), 150);
    sp(quad([X(840), Y(330)], [X(800), Y(560)], [X(735), Y(690)]), 150);
  }
  bloom(c, pick(t.small, 0), X(395), Y(140), X(58), { squash: 0.86 });
  bloom(c, pick(t.small, 1), X(870), Y(690), X(60), { squash: 0.9 });
  bloom(c, pick(t.small, 1), X(480), Y(62), X(52), { squash: 0.8 });
  bloom(c, pick(t.small, 0), X(955), Y(560), X(66), {});
  bloom(c, pick(t.mid, 0), X(545), Y(215), X(98), { squash: 0.9 });
  bloom(c, pick(t.mid, 1), X(800), Y(500), X(104), { squash: 0.95 });
  bloom(c, pick(t.mid, 1), X(660), Y(48), X(108), { squash: 0.85 });
  bloom(c, pick(t.mid, 0), X(975), Y(400), X(110), {});
  bloom(c, pick(t.big, 1), X(905), Y(110), X(172), {});
  bloom(c, pick(t.big, 0), X(735), Y(245), X(178), { squash: 0.96 });
  bloom(c, pick(t.small, 2), X(890), Y(312), X(62), {});
  bloom(c, pick(t.small, 0), X(612), Y(340), X(56), { squash: 0.9 });
  bud(c, X(300), Y(100), X(30), -1.4, t.big[0][1], lf(0)[1]);
  bud(c, X(835), Y(815), X(30), 3.0, t.big[0][1], lf(0)[1]);
  splash(c, X(430), Y(420), X(170), t.big[0][1][1], 9);
  splash(c, X(700), Y(690), X(150), t.mid[0][1][1], 8);
}
/**
 * A meadow along the bottom edge.
 *
 * `dens` is how many plants stand in 1000 units of width, `unit` the size of the plants
 * themselves, and `profile` how tall they grow at each point across the picture.
 */
export function meadow(c, t, W, H, seed, o = {}) {
  setSeed(seed);
  const u = o.unit ?? H / 700,
    n = Math.round((W / u / 1000) * (o.dens || 24));
  const prof = o.profile || (() => 1);
  for (let i = 0; i < W / u / 330; i++)
    mist(c, (i + 0.5) * 330 * u, H * 0.8, 230 * u, H * 0.16, pick(t.mist, i), 0.1);
  // far plants, pale
  c.save();
  c.globalAlpha = 0.42;
  for (let i = 0; i < n * 0.8; i++) {
    const x = ((i + random()) * W) / (n * 0.8),
      h = H * (0.35 + random() * 0.42) * prof(x / W);
    const q = quad(
      [x, H + 10],
      [x + jitter() * 20 * u, H - h * 0.5],
      [x + jitter() * 45 * u, H - h],
    );
    const k = pick(t.leaf, i);
    if (random() < 0.5) {
      branch(c, q(0), q(0.5), q(1), 9, k[0] === 'euc' ? 'fern' : k[0], k[1], 52 * u);
    } else {
      stem(c, q, 5 * u, 3 * u, k[1][1], 0.7);
      const [a, b] = q(1);
      bloom(c, pick(i % 2 ? t.small : t.mid, i), a, b, (30 + random() * 22) * u, {
        squash: 0.7 + random() * 0.25,
      });
    }
  }
  c.restore();
  const items = [];
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.15 + random() * 0.7) * W) / n;
    const z = random();
    items.push({
      x,
      z,
      h: H * (0.3 + 0.56 * (1 - z) * (0.55 + 0.45 * random()) + 0.06) * prof(x / W),
      i,
    });
  }
  items.sort((a, b) => b.h - a.h);
  const grass = (m, hh) => {
    for (let i = 0; i < m; i++) {
      const x = random() * W;
      const g = pick(t.leaf, i)[1] === GREEN.sage ? GREEN.fresh : pick(t.leaf, i)[1];
      blade(
        c,
        x,
        H + 8,
        H * (hh + random() * hh) * prof(x / W),
        jitter() * 60 * u,
        (9 + random() * 8) * u,
        random() < 0.6 ? GREEN.fresh : g,
      );
    }
  };
  grass(n * 1.6, 0.22);
  items.forEach((it, k) => {
    const { x, h } = it;
    const q = quad(
      [x + jitter() * 14 * u, H + 10],
      [x + jitter() * 30 * u, H - h * 0.55],
      [x + jitter() * 38 * u, H - h],
    );
    const [a, b] = q(1);
    const m = k % 7;
    if (t.spike.length && (m === 2 || m === 5)) {
      const s = pick(t.spike, (k / 3) | 0);
      if (s[0] === 'wheat') wheat(c, q, (120 + random() * 40) * u, GREEN.wheat);
      else lupine(c, q, (115 + random() * 45) * u, s[1], GREEN.fresh);
      return;
    }
    if (m === 3) {
      const lk = pick(t.leaf, k);
      branch(c, q(0), q(0.5), q(1), 11, lk[0] === 'euc' ? 'fern' : lk[0], lk[1], 64 * u);
      return;
    }
    stem(c, q, 7 * u, 4 * u, GREEN.fresh[1], 0.85);
    const l = q(0.45),
      d = dirAt(q, 0.45);
    for (const sd of [-1, 1])
      if (random() < 0.75)
        leaf(
          c,
          l[0],
          l[1],
          (62 + random() * 40) * u,
          20 * u,
          d + sd * (0.55 + random() * 0.4),
          GREEN.fresh,
          { belly: 0.45 },
        );
    const f =
      m === 0 || m === 4
        ? pick(t.big, (k / 2) | 0)
        : m === 1
          ? pick(t.mid, (k / 2) | 0)
          : pick(t.small, (k / 2) | 0);
    const r =
      (m === 0 || m === 4
        ? 72 + random() * 26
        : m === 1
          ? 56 + random() * 16
          : 40 + random() * 14) * u;
    bloom(c, f, a, b, r, { squash: 0.74 + random() * 0.24 });
  });
  grass(n * 1.3, 0.12);
}

/**
 * An upright bunch: a few stems gathered in the hand. W by 4/3 W.
 *
 * `mirrored` flips every other one, so a row of them does not read as one drawing in
 * twelve colours.
 */
export function sprig(c, t, W, seed, { mirrored = false } = {}) {
  setSeed(seed);
  const u = W / 600;
  const X = (v) => v * u;
  c.save();
  if (mirrored) {
    c.translate(W, 0);
    c.scale(-1, 1);
  }
  mist(c, X(300), X(300), X(210), X(210), t.mist[0], 0.12);
  mist(c, X(220), X(430), X(150), X(150), t.mist[1], 0.1);
  const stray = (amount) => jitter() * amount;
  // Every stem passes through the hand at the bottom and fans out above it.
  const to = (x, y, bend = 0) =>
    quad(
      [X(300 + (x - 300) * -0.16), X(794)],
      [X(300 + (x - 300) * 0.22 + bend), X(590)],
      [X(x), X(y)],
    );
  const greens = (i) => pick(t.leaf, i);
  const spray = (x, y, leaves, i, size, bend) => {
    const q = to(x + stray(22), y + stray(22), bend);
    const [a, m, b] = [q(0.16), q(0.58), q(1)];
    const control = [2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2];
    branch(c, a, control, b, leaves, greens(i)[0], greens(i)[1], X(size));
  };
  spray(110, 170, 10, 0, 64, -20);
  spray(500, 150, 10, 1, 64, 20);
  spray(300, 60, 9, 0, 56);
  spray(66, 400, 8, 1, 56, -40);
  spray(548, 390, 8, 0, 56, 40);
  const spike = (x, y, i) => {
    const [kind, pigment] = pick(t.spike, i);
    const q = to(x + stray(20), y + stray(14));
    if (kind === 'wheat') wheat(c, q, X(125), GREEN.wheat);
    else lupine(c, q, X(118), pigment, GREEN.fresh);
  };
  if (t.spike.length) {
    spike(420, 70, 0);
    spike(170, 110, 1);
  } else {
    const q = to(420, 90);
    branch(c, q(0.3), q(0.65), q(1), 8, 'berry', greens(0)[1], X(62), { berry: t.berry });
  }
  // The stems go down first and the heads last, so no stem crosses a flower.
  const flower = (kind, x, y, r, bend = 0, options = {}) => {
    x += stray(16);
    y += stray(16);
    const q = to(x, y, bend);
    stem(c, q, X(7), X(5), GREEN.fresh[1], 0.85);
    if (r > 50) {
      const [lx, ly] = q(0.44);
      const along = dirAt(q, 0.44);
      for (const side of [-1, 1])
        leaf(c, lx, ly, X(84), X(22), along + side * 0.62, GREEN.fresh, { belly: 0.45 });
    }
    return () => bloom(c, kind, X(x), X(y), X(r), options);
  };
  const heads = [
    flower(pick(t.small, 0), 205, 205, 42),
    flower(pick(t.small, 1), 505, 260, 44),
    flower(pick(t.mid, 0), 128, 315, 74, -10),
    flower(pick(t.mid, 1), 446, 382, 78, 14, { squash: 0.88 }),
    flower(pick(t.small, 2), 338, 140, 46),
    flower(pick(t.big, 0), 305, 272, 114, 0, { squash: 0.95 }),
    flower(pick(t.big, 1), 218, 446, 94, -8, { squash: 0.86 }),
  ];
  const greensAtHand = [GREEN.fresh, greens(0)[1], GREEN.fresh, greens(1)[1], GREEN.fresh];
  greensAtHand.forEach((green, i) =>
    blade(c, X(300 + stray(8)), X(800), X(230 + random() * 130), X((i - 2) * 58), X(11), green),
  );
  heads.forEach((paint) => paint());
  bud(c, X(362), X(486), X(22), 0.35, t.big[0][1], GREEN.fresh);
  splash(c, X(330), X(330), X(230), t.big[0][1][1], 8);
  c.restore();
}

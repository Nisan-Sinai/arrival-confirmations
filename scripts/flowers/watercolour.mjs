// Watercolour: each petal is a stack of slightly different translucent washes.
let seed = 7;
export const random = () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const jitter = () => {
  let u = 0;
  for (let i = 0; i < 6; i++) u += random();
  return (u - 3) / 1.22;
};
export const setSeed = (s) => (seed = s);
function deform(p, v, it) {
  for (let k = 0; k < it; k++) {
    const q = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i],
        b = p[(i + 1) % p.length];
      q.push(a);
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      q.push([(a[0] + b[0]) / 2 + jitter() * d * v, (a[1] + b[1]) / 2 + jitter() * d * v]);
    }
    p = q;
    v *= 0.75;
  }
  return p;
}
function path(c, p) {
  c.beginPath();
  const n = p.length;
  c.moveTo((p[0][0] + p[n - 1][0]) / 2, (p[0][1] + p[n - 1][1]) / 2);
  for (let i = 0; i < n; i++) {
    const a = p[i],
      b = p[(i + 1) % n];
    c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  }
  c.closePath();
}
const rgba = (h, a) =>
  `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;
// outline of a petal pointing up from the origin; w at the widest, l long, notch at tip
function petalShape(l, w, notch = 0.06, belly = 0.62) {
  const P = [],
    N = 9;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x =
      (w / 2) * Math.pow(Math.sin(Math.PI * Math.pow(t, Math.log(0.5) / Math.log(belly))), 0.72);
    P.push([x, -l * t]);
  }
  P[N] = [w * 0.1, -l * (1 - notch)];
  const L = P.slice(1, N)
    .map(([x, y]) => [-x, y])
    .reverse();
  return [...P, [-w * 0.1, -l * (1 - notch)], ...L];
}
function wash(c, shape, x, y, rot, cols, o = {}) {
  const {
    layers = 16,
    a = 0.05,
    erase = 0.75,
    edge = 0.22,
    v = 0.09,
    grad = [0, 1],
    gap = 1.6,
  } = o;
  const cs = Math.cos(rot),
    sn = Math.sin(rot);
  let base = shape.map(([px, py]) => [x + px * cs - py * sn, y + px * sn + py * cs]);
  base = deform(base, v, 2);
  const len = Math.max(...shape.map((p) => -p[1]));
  c.save();
  c.globalCompositeOperation = 'destination-out';
  path(c, base);
  c.fillStyle = `rgba(0,0,0,${erase})`;
  c.fill();
  if (gap) {
    c.strokeStyle = 'rgba(0,0,0,.8)';
    c.lineWidth = gap;
    c.stroke();
  }
  c.restore();
  const tipx = x + sn * len,
    tipy = y - cs * len;
  for (let i = 0; i < layers; i++) {
    const g = c.createLinearGradient(x, y, tipx, tipy);
    const k = 0.75 + random() * 0.5;
    cols.forEach((h, j) =>
      g.addColorStop(
        Math.min(
          1,
          Math.max(0, grad[0] + ((grad[1] - grad[0]) * j) / (cols.length - 1) + jitter() * 0.03),
        ),
        rgba(h[0], a * h[1] * k),
      ),
    );
    path(c, deform(base, v * 0.55, 1));
    c.fillStyle = g;
    c.fill();
  }
  // a bloom where the water pooled
  c.save();
  path(c, base);
  c.clip();
  for (let i = 0; i < 3; i++) {
    const t = 0.35 + random() * 0.6,
      bx = x + (tipx - x) * t + jitter() * len * 0.12,
      by = y + (tipy - y) * t + jitter() * len * 0.12,
      br = len * (0.16 + random() * 0.22);
    const g = c.createRadialGradient(bx, by, 0, bx, by, br);
    const h = cols[Math.floor(random() * cols.length)][0];
    g.addColorStop(0, rgba(h, 0));
    g.addColorStop(0.75, rgba(h, 0.1));
    g.addColorStop(1, rgba(h, 0));
    c.fillStyle = g;
    c.fillRect(bx - br, by - br, 2 * br, 2 * br);
  }
  c.restore();
  path(c, base);
  c.strokeStyle = rgba((cols[1] || cols[0])[0], edge);
  c.lineWidth = Math.max(0.8, len * 0.008);
  c.stroke();
  return { base, tipx, tipy };
}
function veins(c, x, y, rot, len, w, h, a = 0.12, n = 5) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.strokeStyle = rgba(h, a);
  c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const t = (i - (n - 1) / 2) / n;
    c.lineWidth = len * 0.006 * (0.6 + random());
    c.beginPath();
    c.moveTo(t * w * 0.12, -len * 0.18);
    c.quadraticCurveTo(
      t * w * 0.7,
      -len * 0.5,
      t * w * 0.62 + jitter() * 2,
      -len * (0.72 + random() * 0.14),
    );
    c.stroke();
  }
  c.restore();
}
// flowers -----------------------------------------------------------
export function anemone(c, x, y, r, pal, o = {}) {
  const { turn = random() * 6, squash = 1 } = o;
  c.save();
  c.translate(x, y);
  c.scale(1, squash);
  for (const [n, s, off] of [
    [5, 1, 0],
    [5, 0.86, 0.63],
  ])
    for (let i = 0; i < n; i++) {
      const rot = turn + off + (i * 2 * Math.PI) / n + jitter() * 0.08;
      const l = r * s * (0.95 + random() * 0.12),
        w = r * s * (0.98 + random() * 0.14);
      wash(
        c,
        petalShape(l, w, 0.03 + random() * 0.05, 0.66),
        0,
        0,
        rot,
        [
          [pal[2], 1.5],
          [pal[0], 0.55],
          [pal[1], 1.05],
          [pal[1], 1.25],
        ],
        { layers: 15, a: 0.055, erase: 0.82, edge: 0.2 },
      );
      veins(c, 0, 0, rot, l, w, pal[2], 0.13, 6);
    }
  // heart
  for (let i = 0; i < 14; i++) {
    c.beginPath();
    const p = deform(
      Array.from({ length: 8 }, (_, k) => [
        Math.cos((k * Math.PI) / 4) * r * 0.15,
        Math.sin((k * Math.PI) / 4) * r * 0.15,
      ]),
      0.12,
      2,
    );
    path(c, p);
    c.fillStyle = 'rgba(38,32,58,.13)';
    c.fill();
  }
  for (let i = 0; i < 46; i++) {
    const a = random() * 6.283,
      d = r * (0.21 + random() * 0.11);
    c.strokeStyle = 'rgba(38,32,58,.28)';
    c.lineWidth = r * 0.006;
    c.beginPath();
    c.moveTo(Math.cos(a) * r * 0.13, Math.sin(a) * r * 0.13);
    c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    c.stroke();
    c.beginPath();
    c.arc(Math.cos(a) * d, Math.sin(a) * d, r * (0.011 + random() * 0.012), 0, 7);
    c.fillStyle = 'rgba(38,32,58,.8)';
    c.fill();
  }
  c.restore();
}
export function peony(c, x, y, r, pal, o = {}) {
  const { turn = random() * 6, squash = 1, rings = 5 } = o;
  c.save();
  c.translate(x, y);
  c.scale(1, squash);
  const spec = [
    [7, 1, 0.92],
    [7, 0.84, 0.86],
    [7, 0.67, 0.84],
    [6, 0.5, 0.9],
    [5, 0.35, 1],
    [4, 0.22, 1.1],
  ].slice(0, rings + 1);
  spec.forEach(([n, s, ws], k) => {
    for (let i = 0; i < n; i++) {
      const rot = turn + k * 0.47 + (i * 2 * Math.PI) / n + jitter() * 0.1;
      const l = r * s * (0.94 + random() * 0.14),
        w = r * s * ws * (0.95 + random() * 0.2);
      const off = r * 0.02 * k;
      const d = k / spec.length;
      wash(
        c,
        petalShape(l, w, 0.02 + random() * 0.09, 0.7),
        Math.sin(rot) * off,
        -Math.cos(rot) * off,
        rot,
        [
          [pal[2], 1.55 + d * 0.5],
          [pal[2], 0.95],
          [pal[1], 0.8],
          [pal[0], 0.55 + 0.35 * d],
        ],
        { layers: 12, a: 0.055, erase: 0.9, edge: 0.2 + 0.12 * d, gap: 1.8 },
      );
    }
  });
  for (let i = 0; i < 9; i++) {
    const p = deform(
      Array.from({ length: 7 }, (_, k) => [
        Math.cos(k * 0.9) * r * 0.085 + jitter(),
        Math.sin(k * 0.9) * r * 0.085,
      ]),
      0.2,
      2,
    );
    path(c, p);
    c.fillStyle = rgba(pal[2], 0.12);
    c.fill();
  }
  for (let i = 0; i < 16; i++) {
    const a = random() * 6.28,
      d = r * random() * 0.09;
    c.beginPath();
    c.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.012, 0, 7);
    c.fillStyle = 'rgba(196,140,40,.6)';
    c.fill();
  }
  c.restore();
}
export function bud(c, x, y, r, rot, pal, green) {
  for (const k of [-0.5, 0.5, 0])
    wash(
      c,
      petalShape(r * 1.25, r * 0.95, 0, 0.55),
      x,
      y,
      rot + k * 0.7,
      [
        [pal[2], 1.4],
        [pal[1], 1],
        [pal[0], 0.9],
      ],
      { layers: 12, a: 0.06 },
    );
  for (const k of [-0.8, 0.8, 0])
    wash(
      c,
      petalShape(r * 0.62, r * 0.34, 0, 0.4),
      x,
      y,
      rot + k,
      [
        [green[1], 1.6],
        [green[0], 1.2],
      ],
      { layers: 10, a: 0.08 },
    );
}
export function leaf(c, x, y, l, w, rot, g, o = {}) {
  const r = wash(
    c,
    petalShape(l, w, 0, o.belly || 0.45),
    x,
    y,
    rot,
    [
      [g[1], 1.3],
      [g[0], 0.8],
      [g[1], 1.05],
    ],
    { layers: 13, a: o.a || 0.062, erase: o.erase ?? 0.7, edge: 0.22, v: 0.06 },
  );
  c.strokeStyle = rgba(g[1], 0.28);
  c.lineWidth = Math.max(0.7, l * 0.009);
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(
    x + Math.sin(rot + 0.06) * l * 0.5,
    y - Math.cos(rot + 0.06) * l * 0.5,
    r.tipx,
    r.tipy,
  );
  c.stroke();
}
// a stem as one tapering shape; leaves alternate or in pairs
export function stem(c, q, w0, w1, h, a = 0.8) {
  const L = [],
    Rr = [];
  const N = 26;
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      [x, y] = q(t),
      [x2, y2] = q(Math.min(1, t + 0.01)),
      [x1, y1] = q(Math.max(0, t - 0.01));
    const d = Math.hypot(x2 - x1, y2 - y1) || 1,
      nx = -(y2 - y1) / d,
      ny = (x2 - x1) / d,
      w = ((w0 + (w1 - w0) * t) / 2) * (1 + jitter() * 0.12);
    L.push([x + nx * w, y + ny * w]);
    Rr.push([x - nx * w, y - ny * w]);
  }
  const p = [...L, ...Rr.reverse()];
  for (let k = 0; k < 3; k++) {
    path(
      c,
      p.map(([x, y]) => [x + jitter() * w0 * 0.05, y + jitter() * w0 * 0.05]),
    );
    c.fillStyle = rgba(h, a / 2.4);
    c.fill();
  }
}
export const quad = (p0, p1, p2) => (t) => [
  (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
  (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1],
];
export const dirAt = (q, t) => {
  const [x2, y2] = q(Math.min(1, t + 0.02)),
    [x1, y1] = q(Math.max(0, t - 0.02));
  return Math.atan2(x2 - x1, -(y2 - y1));
};
function berryDot(c, x, y, r, h) {
  for (let k = 0; k < 12; k++) {
    path(
      c,
      deform(
        Array.from({ length: 9 }, (_, m) => [
          x + Math.cos(m * 0.698) * r,
          y + Math.sin(m * 0.698) * r * 1.05,
        ]),
        0.09,
        1,
      ),
    );
    c.fillStyle = rgba(h, 0.075 + 0.02 * (k % 3));
    c.fill();
  }
  c.save();
  c.globalCompositeOperation = 'destination-out';
  const g = c.createRadialGradient(
    x - r * 0.3,
    y - r * 0.35,
    0,
    x - r * 0.3,
    y - r * 0.35,
    r * 0.5,
  );
  g.addColorStop(0, 'rgba(0,0,0,.65)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}
export function branch(c, p0, p1, p2, n, kind, g, s, o = {}) {
  const q = quad(p0, p1, p2);
  stem(c, q, s * 0.075, s * 0.02, g[1], 0.75);
  for (let i = 0; i < n; i++) {
    const t = 0.1 + (0.88 * i) / (n - 1),
      [x, y] = q(t),
      dir = dirAt(q, t),
      f = 1 - 0.45 * t;
    if (kind === 'euc')
      for (const sd of [-1, 1])
        leaf(
          c,
          x,
          y,
          s * 0.8 * f * (0.85 + random() * 0.3),
          s * 0.66 * f * (0.9 + random() * 0.2),
          dir + sd * (1 + jitter() * 0.2),
          random() < 0.3 ? [g[1], g[1]] : g,
          { belly: 0.56, a: 0.055 },
        );
    else if (kind === 'olive')
      for (const sd of [-1, 1]) {
        if (random() < 0.1) continue;
        leaf(
          c,
          x,
          y,
          s * 1.15 * f * (0.8 + random() * 0.4),
          s * 0.25 * f,
          dir + sd * (0.6 + jitter() * 0.2),
          random() < 0.35 ? [g[0], g[0]] : g,
          { belly: 0.5, a: 0.075 },
        );
      }
    else if (kind === 'fern')
      for (const sd of [-1, 1])
        leaf(
          c,
          x,
          y,
          s * 1.05 * Math.sin(Math.PI * (0.22 + 0.74 * t)),
          s * 0.19,
          dir + sd * (0.95 + jitter() * 0.07),
          g,
          { belly: 0.4, a: 0.07 },
        );
    else if (kind === 'berry') {
      const sd = i % 2 ? 1 : -1,
        a = dir + sd * (0.75 + jitter() * 0.2),
        l = s * (0.5 + random() * 0.4),
        bx = x + Math.sin(a) * l,
        by = y - Math.cos(a) * l;
      stem(
        c,
        quad(
          [x, y],
          [
            x + (bx - x) * 0.6 + Math.sin(dir) * l * 0.15,
            y + (by - y) * 0.4 - Math.cos(dir) * l * 0.15,
          ],
          [bx, by],
        ),
        s * 0.03,
        s * 0.018,
        g[1],
        0.7,
      );
      berryDot(c, bx, by, s * 0.13 * (0.75 + random() * 0.6), o.berry || '#c0566b');
    }
  }
  if (kind === 'olive' || kind === 'fern') {
    const [x, y] = q(1);
    leaf(c, x, y, s * 0.62, s * 0.18, dirAt(q, 1), g);
  }
}
export function blade(c, x, y, h, lean, w, g) {
  const q = quad([x, y], [x + lean * 0.25, y - h * 0.6], [x + lean, y - h]);
  const L = [],
    P = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16,
      [a, b] = q(t),
      d = dirAt(q, t),
      ww = (w * Math.pow(Math.sin(Math.PI * (0.12 + 0.88 * t)), 0.8)) / 2;
    L.push([a + Math.cos(d) * ww, b + Math.sin(d) * ww]);
    P.push([a - Math.cos(d) * ww, b - Math.sin(d) * ww]);
  }
  const p = [...L, ...P.reverse()];
  c.save();
  c.globalCompositeOperation = 'destination-out';
  path(c, p);
  c.fillStyle = 'rgba(0,0,0,.5)';
  c.fill();
  c.restore();
  for (let k = 0; k < 9; k++) {
    const gr = c.createLinearGradient(x, y, x + lean, y - h);
    gr.addColorStop(0, rgba(g[1], 0.09));
    gr.addColorStop(1, rgba(g[0], 0.075));
    path(c, deform(p, 0.02, 1));
    c.fillStyle = gr;
    c.fill();
  }
}
// more of the country's flowers --------------------------------------
export function poppy(c, x, y, r, pal, o = {}) {
  const { turn = random() * 6, squash = 1 } = o;
  c.save();
  c.translate(x, y);
  c.scale(1, squash);
  for (const [n, s, off] of [
    [3, 1, 0],
    [3, 0.9, 1.05],
  ])
    for (let i = 0; i < n; i++) {
      const rot = turn + off + (i * 2 * Math.PI) / n + jitter() * 0.1,
        l = r * s * (0.95 + random() * 0.1),
        w = r * s * (1.5 + random() * 0.2);
      wash(
        c,
        petalShape(l, w, -0.02 + random() * 0.06, 0.7),
        0,
        0,
        rot,
        [
          [pal[2], 1.7],
          [pal[1], 1.1],
          [pal[0], 0.9],
          [pal[1], 1.35],
        ],
        { layers: 16, a: 0.06, erase: 0.85, edge: 0.25, v: 0.12 },
      );
      veins(c, 0, 0, rot, l, w, pal[2], 0.2, 11);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r * 0.36);
      g.addColorStop(0, 'rgba(40,20,40,.34)');
      g.addColorStop(1, 'rgba(40,20,40,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, r * 0.36, 0, 7);
      c.fill();
    }
  heart(c, r, 0.12);
  c.restore();
}
function heart(c, r, k) {
  for (let i = 0; i < 14; i++) {
    path(
      c,
      deform(
        Array.from({ length: 8 }, (_, j) => [
          Math.cos((j * Math.PI) / 4) * r * k,
          Math.sin((j * Math.PI) / 4) * r * k,
        ]),
        0.12,
        2,
      ),
    );
    c.fillStyle = 'rgba(36,28,54,.14)';
    c.fill();
  }
  for (let i = 0; i < 44; i++) {
    const a = random() * 6.283,
      d = r * (k + 0.05 + random() * 0.12);
    c.strokeStyle = 'rgba(36,28,54,.3)';
    c.lineWidth = r * 0.006;
    c.beginPath();
    c.moveTo(Math.cos(a) * r * k * 0.9, Math.sin(a) * r * k * 0.9);
    c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    c.stroke();
    c.beginPath();
    c.arc(Math.cos(a) * d, Math.sin(a) * d, r * (0.011 + random() * 0.013), 0, 7);
    c.fillStyle = 'rgba(36,28,54,.82)';
    c.fill();
  }
}
export function daisy(c, x, y, r, pal, o = {}) {
  const { turn = random() * 6, squash = 1, n = 13, eye = '#e2a52b', eye2 = '#b5701a' } = o;
  c.save();
  c.translate(x, y);
  c.scale(1, squash);
  for (const s of [1, 0.88])
    for (let i = 0; i < n; i++) {
      const rot = turn + (s < 1 ? 0.24 : 0) + (i * 2 * Math.PI) / n + jitter() * 0.07,
        l = r * s * (0.9 + random() * 0.16);
      wash(
        c,
        petalShape(l, r * 0.27, 0.01 + random() * 0.05, 0.66),
        0,
        0,
        rot,
        [
          [pal[2], 1.7],
          [pal[1], 0.8],
          [pal[0], 0.5],
          [pal[1], 0.8],
        ],
        { layers: 8, a: 0.075, erase: 0.95, edge: 0.5, gap: 1.1, v: 0.05 },
      );
      veins(c, 0, 0, rot, l, r * 0.2, pal[2], 0.25, 2);
    }
  for (let i = 0; i < 14; i++) {
    path(
      c,
      deform(
        Array.from({ length: 9 }, (_, j) => [
          Math.cos(j * 0.698) * r * 0.25,
          Math.sin(j * 0.698) * r * 0.25,
        ]),
        0.08,
        1,
      ),
    );
    c.fillStyle = rgba(eye, 0.13);
    c.fill();
  }
  for (let i = 0; i < 90; i++) {
    const a = random() * 6.283,
      d = r * 0.25 * Math.sqrt(random());
    c.beginPath();
    c.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.017, 0, 7);
    c.fillStyle = rgba(random() < 0.55 ? eye2 : '#f6cf6a', 0.6);
    c.fill();
  }
  c.restore();
}
export function nigella(c, x, y, r, pal, o = {}) {
  const { turn = random() * 6, squash = 1 } = o;
  c.save();
  c.translate(x, y);
  c.scale(1, squash);
  for (let i = 0; i < 13; i++) {
    const a = turn + i * 0.483;
    c.strokeStyle = rgba('#4f7a63', 0.35);
    c.lineWidth = r * 0.012;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(
      Math.cos(a) * r * 0.7,
      Math.sin(a) * r * 0.7,
      Math.cos(a + 0.18) * r * 1.12,
      Math.sin(a + 0.18) * r * 1.12,
    );
    c.stroke();
  }
  for (const [n, s, off] of [
    [6, 1, 0],
    [6, 0.78, 0.52],
  ])
    for (let i = 0; i < n; i++) {
      const rot = turn + off + (i * 2 * Math.PI) / n + jitter() * 0.07,
        l = r * s * (0.95 + random() * 0.1),
        w = r * s * 0.62;
      wash(
        c,
        petalShape(l, w, -0.1, 0.55),
        0,
        0,
        rot,
        [
          [pal[0], 0.7],
          [pal[0], 0.8],
          [pal[1], 1.1],
          [pal[2], 1.35],
        ],
        { layers: 13, a: 0.06, erase: 0.86, edge: 0.24 },
      );
      veins(c, 0, 0, rot, l, w, pal[2], 0.2, 5);
    }
  for (let i = 0; i < 24; i++) {
    const a = i * 0.2618 + jitter() * 0.05,
      d = r * (0.24 + random() * 0.08);
    c.strokeStyle = 'rgba(44,60,90,.55)';
    c.lineWidth = r * 0.013;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    c.stroke();
    c.beginPath();
    c.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.02, 0, 7);
    c.fillStyle = 'rgba(40,46,84,.8)';
    c.fill();
  }
  berryDot(c, 0, 0, r * 0.11, '#7fa05a');
  c.restore();
}
// lupine: a spike of small pea flowers, darkest at the unopened tip
export function lupine(c, q, s, pal, g) {
  stem(c, q, s * 0.07, s * 0.04, g[1], 0.8);
  const rows = 15;
  for (let i = rows - 1; i >= 0; i--) {
    const t = 0.42 + (0.58 * i) / (rows - 1);
    const [x, y] = q(t),
      d = dirAt(q, t);
    const k = i / (rows - 1),
      f = 1 - 0.72 * k;
    for (let j = 0; j < (k > 0.8 ? 3 : 5); j++) {
      const u = ((j - 2) / 2) * (k > 0.8 ? 0.6 : 1) + jitter() * 0.12;
      const rot = d + u * 1.35,
        l = s * 0.36 * f * (0.85 + random() * 0.3);
      const px = x + Math.cos(d) * u * s * 0.05,
        py = y + Math.sin(d) * u * s * 0.05;
      wash(
        c,
        petalShape(l, l * 0.72, 0, 0.6),
        px,
        py,
        rot,
        k > 0.75
          ? [
              [pal[2], 1.6],
              [pal[2], 1.2],
            ]
          : [
              [pal[2], 1.4],
              [pal[1], 1.1],
              [random() < 0.28 ? pal[0] : pal[1], 0.8],
            ],
        { layers: 9, a: 0.075, erase: 0.8, edge: 0.26, gap: 1.1 },
      );
    }
  }
}
// wheat
export function wheat(c, q, s, h) {
  stem(c, q, s * 0.045, s * 0.025, h[1], 0.7);
  for (let i = 0; i < 11; i++) {
    const t = 0.62 + (0.38 * i) / 10,
      [x, y] = q(t),
      d = dirAt(q, t),
      f = 1 - 0.35 * Math.abs(i / 10 - 0.35);
    for (const sd of [-1, 1]) {
      const rot = d + sd * 0.42;
      wash(
        c,
        petalShape(s * 0.27 * f, s * 0.115 * f, -0.06, 0.5),
        x,
        y,
        rot,
        [
          [h[1], 1.4],
          [h[0], 1.1],
          [h[1], 1],
        ],
        { layers: 9, a: 0.08, erase: 0.85, gap: 1 },
      );
      const tx = x + Math.sin(rot) * s * 0.24 * f,
        ty = y - Math.cos(rot) * s * 0.24 * f;
      c.strokeStyle = rgba(h[1], 0.5);
      c.lineWidth = Math.max(0.8, s * 0.008);
      c.beginPath();
      c.moveTo(tx, ty);
      c.quadraticCurveTo(
        tx + Math.sin(d + sd * 0.2) * s * 0.25,
        ty - Math.cos(d + sd * 0.2) * s * 0.25,
        tx + Math.sin(d + sd * 0.26) * s * 0.5,
        ty - Math.cos(d + sd * 0.26) * s * 0.5,
      );
      c.stroke();
    }
  }
}
export function marigold(c, x, y, r, pal, o = {}) {
  const { turn = random() * 6, squash = 1 } = o;
  c.save();
  c.translate(x, y);
  c.scale(1, squash);
  [
    [15, 1],
    [15, 0.86],
    [14, 0.71],
    [12, 0.56],
    [10, 0.42],
    [8, 0.28],
    [5, 0.16],
  ].forEach(([n, s], k) => {
    for (let i = 0; i < n; i++)
      wash(
        c,
        petalShape(
          r * s * (0.93 + random() * 0.14),
          r * s * 0.42 + r * 0.05,
          0.06 + random() * 0.08,
          0.78,
        ),
        0,
        0,
        turn + k * 0.31 + (i * 2 * Math.PI) / n + jitter() * 0.08,
        [
          [pal[2], 2.2],
          [pal[2], 1.2],
          [pal[1], 1.25],
          [pal[0], 1],
        ],
        { layers: 10, a: 0.09, erase: 0.95, edge: 0.42, gap: 1.1, v: 0.08 },
      );
  });
  c.restore();
}
// a loose pale wash behind the flowers, as if the page had been wetted first
export function mist(c, x, y, rx, ry, h, a = 0.05) {
  for (let i = 0; i < 16; i++) {
    const p = deform(
      Array.from({ length: 11 }, (_, j) => [
        x + Math.cos(j * 0.571) * rx * (0.8 + random() * 0.4),
        y + Math.sin(j * 0.571) * ry * (0.8 + random() * 0.4),
      ]),
      0.22,
      3,
    );
    path(c, p);
    c.fillStyle = rgba(h, a / 4);
    c.fill();
  }
}
export function splash(c, x, y, spread, h, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = random() * 6.28,
      d = spread * Math.sqrt(random()),
      r = 1.5 + Math.pow(random(), 3) * 9;
    path(
      c,
      deform(
        Array.from({ length: 8 }, (_, j) => [
          x + Math.cos(a) * d + Math.cos(j * 0.785) * r,
          y + Math.sin(a) * d + Math.sin(j * 0.785) * r,
        ]),
        0.12,
        1,
      ),
    );
    c.fillStyle = rgba(h, 0.22 + random() * 0.25);
    c.fill();
  }
}
// paper grain in the pigment, pooled low and high frequency
export function granulate(cv, amt = 0.34) {
  const c = cv.getContext('2d'),
    W = cv.width,
    H = cv.height,
    d = c.getImageData(0, 0, W, H),
    D = d.data;
  const mk = (s) => {
    const w = Math.ceil(W / s) + 2,
      h = Math.ceil(H / s) + 2,
      a = new Float32Array(w * h);
    for (let i = 0; i < a.length; i++) a[i] = random();
    return (x, y) => {
      x /= s;
      y /= s;
      const i = x | 0,
        j = y | 0;
      let u = x - i,
        v = y - j;
      u = u * u * (3 - 2 * u);
      v = v * v * (3 - 2 * v);
      const k = j * w + i;
      return (
        (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + w] * (1 - u) + a[k + w + 1] * u) * v
      );
    };
  };
  const n1 = mk(90),
    n2 = mk(26),
    n3 = mk(2.4);
  for (let y = 0, i = 3; y < H; y++)
    for (let x = 0; x < W; x++, i += 4) {
      if (!D[i]) continue;
      const n = (n1(x, y) - 0.5) * 1.1 + (n2(x, y) - 0.5) * 0.6 + (n3(x, y) - 0.5) * 0.55;
      D[i] = Math.max(0, Math.min(255, D[i] * (1 + n * amt * 1.6)));
    }
  c.putImageData(d, 0, 0);
}

/**
 * Paints the site's flowers and writes them to `public/flowers`.
 *
 * Every flower on the site is original: it is painted here, stroke by stroke, on a
 * canvas in a browser. Nothing is a stock picture, so nothing needs a licence. The
 * pictures are committed, and this only has to run again to change them:
 *
 *   node scripts/flowers/render.mjs            all of them
 *   node scripts/flowers/render.mjs corner     only the names containing "corner"
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = new URL('../../public/flowers/', import.meta.url);
/** Not public: read from disk by the share images, which draw their text over them. */
const SHARE_OUT = new URL('../../assets/og/', import.meta.url);
const ORIGIN = 'http://flowers.local/';
const QUALITY = 0.76;

const ALL = [
  'house',
  'wedding',
  'engagement',
  'henna',
  'brit_mila',
  'britah',
  'pidyon_haben',
  'upsherin',
  'bar_mitzvah',
  'bat_mitzvah',
  'birthday',
  'other',
  'wine',
  'green',
];

const jobs = [
  ...ALL.map((theme, i) => ({
    name: `corner-${theme}`,
    kind: 'corner',
    theme,
    width: 1100,
    height: 1100,
    seed: 3 + i,
    widths: [860, 480],
  })),
  ...ALL.map((theme, i) => ({
    name: `strip-${theme}`,
    kind: 'strip',
    theme,
    width: 1800,
    height: 460,
    seed: 20 + i,
    widths: [1400],
  })),
  ...ALL.map((theme, i) => ({
    name: `sprig-${theme}`,
    kind: 'sprig',
    theme,
    width: 720,
    height: 960,
    seed: 40 + i,
    mirrored: i % 2 === 1,
    widths: [480, 240],
  })),
  ...ALL.map((theme, i) => ({
    name: `share-${theme}`,
    kind: 'share',
    theme,
    width: 1200,
    height: 630,
    seed: 3 + i,
    widths: [1200],
  })),
  // The home page's meadow: one planting behind the invitation and one in front of it.
  {
    name: 'meadow-back',
    kind: 'back',
    theme: 'house',
    width: 2600,
    height: 1240,
    low: 0.4,
    seed: 5,
    widths: [2200],
  },
  {
    name: 'meadow-front',
    kind: 'front',
    theme: 'house',
    width: 2600,
    height: 520,
    seed: 9,
    widths: [2200],
  },
  {
    name: 'meadow-back-narrow',
    kind: 'back',
    theme: 'house',
    width: 1100,
    height: 1160,
    low: 0.5,
    seed: 6,
    // The largest thing in a phone's first screen, so its weight is what a visitor waits for.
    quality: 0.55,
    widths: [900],
  },
  {
    name: 'meadow-front-narrow',
    kind: 'front',
    theme: 'house',
    width: 1100,
    height: 420,
    seed: 12,
    widths: [900],
  },
];

/** Runs in the page. */
async function paint({ job, quality }) {
  const { BOUQUETS, corner, meadow, sprig } = await import('/bouquets.mjs');
  const { granulate } = await import('/watercolour.mjs');
  const canvas = document.createElement('canvas');
  canvas.width = job.width;
  canvas.height = job.height;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  const theme = BOUQUETS[job.theme];
  if (job.kind === 'share') {
    // The invitation's own two corners, on its paper, at the size WhatsApp shows.
    const bunch = document.createElement('canvas');
    bunch.width = bunch.height = 1100;
    corner(bunch.getContext('2d', { willReadFrequently: true }), theme, 1100, job.seed);
    c.fillStyle = '#fff';
    c.fillRect(0, 0, job.width, job.height);
    c.imageSmoothingQuality = 'high';
    c.drawImage(bunch, job.width - 500, 0, 500, 500);
    c.translate(430, job.height);
    c.rotate(Math.PI);
    c.drawImage(bunch, 0, 0, 430, 430);
    /*
     * The finished share picture is a PNG, whose size is the cost of its finest detail,
     * and WhatsApp is known to drop pictures of more than about 300 KB. So these have no
     * paper grain and 32 levels a channel, which halves the file and does not show at the
     * size of a link preview.
     */
    const flat = c.getImageData(0, 0, job.width, job.height);
    for (let i = 0; i < flat.data.length; i += 1) {
      if (i % 4 !== 3) flat.data[i] = 255 - Math.round((255 - flat.data[i]) / 8) * 8;
    }
    c.putImageData(flat, 0, 0);
    return [{ width: job.width, url: canvas.toDataURL('image/png') }];
  }
  if (job.kind === 'corner') corner(c, theme, job.width, job.seed);
  else if (job.kind === 'sprig') sprig(c, theme, job.width, job.seed, { mirrored: job.mirrored });
  else if (job.kind === 'back')
    // A valley: tall at the sides and low in the middle, where the invitation stands and
    // the headline has to stay clear.
    meadow(c, theme, job.width, job.height, job.seed, {
      dens: 25,
      unit: 1.28,
      profile: (x) => job.low + (0.98 - job.low) * Math.min(1, Math.abs(x - 0.5) * 2.1) ** 1.5,
    });
  else if (job.kind === 'front')
    meadow(c, theme, job.width, job.height, job.seed, {
      dens: 17,
      profile: (x) => 0.72 + 0.26 * Math.min(1, Math.abs(x - 0.5) * 2.4),
    });
  else
    meadow(c, theme, job.width, job.height, job.seed, {
      dens: 19,
      unit: 0.8,
      profile: (x) => 0.6 + 0.34 * Math.abs(x - 0.5) * 2,
    });
  granulate(canvas);

  /**
   * Moves the grain of the paint out of the transparency and into the colour.
   *
   * WebP stores transparency without loss, so grainy see-through paint is mostly the
   * cost of storing noise: 250 KB a bouquet against 40. Over white, a pixel looks the
   * same with any opacity as long as its colour makes up the difference, so the
   * opacity becomes a smooth outline a little wider than the paint, and the colour is
   * worked out again to match.
   */
  function smoothOutline(scaled) {
    const { width, height } = scaled;
    const s = scaled.getContext('2d');
    const picture = s.getImageData(0, 0, width, height);
    const { data } = picture;
    const cell = 4;
    const w = Math.ceil(width / cell);
    const h = Math.ceil(height / cell);
    let coarse = new Float32Array(w * h);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const k = ((y / cell) | 0) * w + ((x / cell) | 0);
        coarse[k] = Math.max(coarse[k], data[(y * width + x) * 4 + 3] / 255);
      }
    const spread = (source, combine) =>
      source.map((_, k) => {
        const x = k % w;
        const y = (k / w) | 0;
        const near = [];
        for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++)
          for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++)
            near.push(source[j * w + i]);
        return combine(near);
      });
    coarse = spread(coarse, (near) => Math.max(...near));
    coarse = spread(coarse, (near) => near.reduce((a, b) => a + b, 0) / near.length);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const gx = Math.max(0, Math.min(w - 1.001, (x + 0.5) / cell - 0.5));
        const gy = Math.max(0, Math.min(h - 1.001, (y + 0.5) / cell - 0.5));
        const k = (gy | 0) * w + (gx | 0);
        const fx = gx % 1;
        const fy = gy % 1;
        const top = coarse[k] * (1 - fx) + coarse[k + 1] * fx;
        const below = coarse[k + w] * (1 - fx) + coarse[k + w + 1] * fx;
        const i = (y * width + x) * 4;
        const paint = data[i + 3] / 255;
        const outline = Math.min(1, Math.ceil((top * (1 - fy) + below * fy) * 1.15 * 15) / 15);
        const opacity = Math.max(outline, paint);
        if (!opacity) continue;
        for (let channel = i; channel < i + 3; channel++) {
          const overWhite = data[channel] * paint + 255 * (1 - paint);
          data[channel] = Math.max(0, (overWhite - 255 * (1 - opacity)) / opacity);
        }
        data[i + 3] = opacity * 255;
      }
    s.putImageData(picture, 0, 0);
  }

  const encoded = [];
  for (const width of job.widths) {
    const scaled = document.createElement('canvas');
    scaled.width = width;
    scaled.height = Math.round((job.height * width) / job.width);
    const s = scaled.getContext('2d');
    s.imageSmoothingQuality = 'high';
    s.drawImage(canvas, 0, 0, scaled.width, scaled.height);
    smoothOutline(scaled);
    encoded.push({ width, url: scaled.toDataURL('image/webp', quality) });
  }
  return encoded;
}

const only = process.argv[2] ?? '';
const browser = await chromium.launch(
  process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
);
const page = await browser.newPage();
await page.route(`${ORIGIN}**`, (route) => {
  const { pathname } = new URL(route.request().url());
  if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' });
  return route.fulfill({
    contentType: 'text/javascript',
    body: readFileSync(new URL(`.${pathname}`, import.meta.url)),
  });
});
await page.goto(ORIGIN);
mkdirSync(OUT, { recursive: true });
mkdirSync(SHARE_OUT, { recursive: true });
for (const job of jobs.filter(({ name }) => name.includes(only))) {
  for (const { width, url } of await page.evaluate(paint, {
    job,
    quality: job.quality ?? QUALITY,
  })) {
    const data = Buffer.from(url.split(',')[1], 'base64');
    const file =
      job.kind === 'share'
        ? new URL(`${job.theme}.png`, SHARE_OUT)
        : new URL(`${job.name}-${width}.webp`, OUT);
    writeFileSync(file, data);
    console.warn(
      file.pathname.split('/').slice(-2).join('/'),
      `${Math.round(data.length / 1024)} KB`,
    );
  }
}
await browser.close();

import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const RESPONSIVE_PATHS = [
  '/',
  '/pricing',
  '/signup',
  '/login',
  '/forgot-password',
  '/reset-password',
  '/privacy',
  '/accessibility',
] as const;

const hasHorizontalOverflow = (page: Page) =>
  page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );

test.describe('public surface hardening', () => {
  for (const path of RESPONSIVE_PATHS) {
    test(`${path} remains usable on a 320px phone`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 720 });
      const response = await page.goto(path);

      expect(response?.status()).toBe(200);
      expect(await hasHorizontalOverflow(page)).toBe(false);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    });
  }

  test('the sticky header stays above scrolled content and remains clickable on desktop', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');

    const header = page.locator('header').first();
    await expect(header).toHaveCSS('position', 'sticky');
    await expect(header).toHaveCSS('z-index', '30');

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(header).toBeInViewport();

    await header.getByRole('link', { name: 'יצירת אירוע', exact: true }).click();
    await expect(page).toHaveURL(/\/signup$/);
  });

  test('the pricing page has zero WCAG 2.2 AA violations', async ({ page }) => {
    await page.goto('/pricing');

    /*
     * Scan what a reader is looking at, not what is still arriving.
     *
     * The plan cards fade in on a scroll-driven timeline, so a card below the fold is
     * genuinely at low opacity and axe is right to say its text has no contrast. Scanning
     * the instant the page loaded therefore measured the entrance rather than the page,
     * and it only stayed green by accident of where the cards happened to fall: laying
     * them out four-across at this width moved the whole row below the fold at once and
     * the same test started reporting 556 lines of violation on unchanged markup.
     *
     * The equivalent wait already guards the `@a11y` suite in `invitation.spec.ts`, for
     * the same reason. Scrolling the grid into view and letting it settle is what makes
     * this assertion about the design instead of about the timing.
     */
    await page.locator('main').getByRole('list').last().scrollIntoViewIfNeeded();
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.reveal')].every(
        (el) => Number(getComputedStyle(el).opacity) > 0.99,
      ),
    );

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();

    expect(results.violations).toEqual([]);
  });

  test('the release health endpoint is live, uncached and identifies a release', async ({
    request,
  }) => {
    const response = await request.get('/api/health');
    const body = (await response.json()) as { status?: string; release?: string };

    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toContain('no-store');
    expect(body.status).toBe('ok');
    expect(body.release).toMatch(/\S+/);
  });

  test('the authentication forms provide password-manager semantics', async ({ page }) => {
    await page.goto('/signup');
    await expect(page.getByLabel('כתובת אימייל')).toHaveAttribute('autocomplete', 'email');
    await expect(page.getByLabel('סיסמה')).toHaveAttribute('autocomplete', 'new-password');

    await page.goto('/login');
    await expect(page.getByLabel('כתובת אימייל')).toHaveAttribute('autocomplete', 'email');
    await expect(page.getByLabel('סיסמה')).toHaveAttribute('autocomplete', 'current-password');
  });

  /**
   * Nothing on the page is left half shown.
   *
   * Sections fade in as they are scrolled to and the pictures load when they come near, so
   * a mistake in either leaves a page that is quietly missing something: no error, no
   * warning, a heading at half strength or a gap where the flowers should be. It has
   * happened, with a letter missing from a headline for as long as it took someone to
   * photograph it.
   *
   * So the assertion is about the outcome and not the timing: after a reader has been down
   * the page, every section is fully opaque and every picture has arrived.
   */
  for (const path of ['/', '/en', '/pricing', '/guide']) {
    test(`everything on ${path} has arrived once it has been scrolled past`, async ({ page }) => {
      await page.goto(path);

      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < height; y += 400) {
        await page.evaluate((to) => window.scrollTo(0, to), y);
        await page.waitForTimeout(60);
      }

      const unfinished = () =>
        page.evaluate(() => [
          ...[...document.querySelectorAll('.reveal')]
            .filter((section) => Number(getComputedStyle(section).opacity) < 0.99)
            .map((section) => section.textContent?.slice(0, 60)),
          ...[...document.images]
            // A picture that this screen size never shows is never fetched.
            .filter((image) => image.checkVisibility())
            .filter((image) => !image.complete || image.naturalWidth === 0)
            .map((image) => image.getAttribute('src')),
        ]);
      await expect.poll(unfinished, { timeout: 10_000 }).toEqual([]);
    });
  }
});

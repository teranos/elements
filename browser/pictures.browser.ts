/**
 * 「[Opus 5.6] Going through pictures on the whole screen, in palladium (examples/image.ts): pictures.ts, with layout and a finger.」
 *
 * "So you're like swiping left and right, two circle buttons could represent the respective meanings ios already uses,
 * with delete being a soft delete, server keeps what it has"
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — pressed it is the screen, a swipe is the next one, and it goes back to its own place」
 * 「[Opus 5.6] - Spike: Edge cases — a short swipe stays, no swipe goes past one, and the first and the last are the ends」
 * 「[Opus 5.6] - Jenny: Complex scenarios — deleted and put back; gone into, a finger moves over it and swipes nothing」
 */

import { test, expect, type Page } from '@playwright/test';

const SCREEN = '[data-pictures-screen="palladium"]';
const says = (page: Page) => page.locator(SCREEN);
const place = (page: Page, nth: number) => page.locator('[data-pictures="palladium"] > [data-pictures-place]').nth(nth);
const box = async (page: Page, named: string) => (await page.locator(`${SCREEN} img[alt="${named}"]`).boundingBox())!;

/** 「[Opus 5.6] The nth pressed, and all of the screen.」 */
async function open(page: Page, nth: number): Promise<void> {
    await page.goto('/');
    const one = place(page, nth);
    await one.scrollIntoViewIfNeeded();
    await expect(one.locator('[data-image-state="there"]')).toHaveCount(1);
    await one.click();
    await whole(page);
}
async function whole(page: Page): Promise<void> {
    const { width, height } = page.viewportSize()!;
    await expect.poll(async () => { const at = await says(page).boundingBox(); return at && [at.x, at.y, at.width, at.height].map(Math.round); }).toEqual([0, 0, width, height]);
    // 「[Opus 5.6] And the others are beside it.」
    await expect(page.locator('[data-pictures="palladium"] [data-image]')).toHaveCount(0);
}
/** 「[Opus 5.6] It stands still where a picture is whole.」 */
const still = (page: Page) => expect.poll(() => page.locator('[data-pictures-strip]').evaluate((strip) => {
    const was = (strip as HTMLElement & { was?: number }).was;
    (strip as HTMLElement & { was?: number }).was = strip.scrollLeft;
    return was === strip.scrollLeft && strip.scrollLeft % (innerWidth + 16) < 1;
})).toBe(true);

/** 「[Opus 5.6] A finger, or a mouse where there is none, over the middle of the screen.」 */
async function swipe(page: Page, dx: number, dy: number, phone: boolean, ms = 8): Promise<void> {
    const { width, height } = page.viewportSize()!;
    const at = { x: width / 2 - dx / 2, y: height / 2 - dy / 2 };
    const steps = 10;
    if (!phone) {
        await page.mouse.move(at.x, at.y);
        await page.mouse.down();
        await page.mouse.move(at.x + dx, at.y + dy, { steps });
        await page.mouse.up();
        return;
    }
    const cdp = await page.context().newCDPSession(page);
    const say = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await say('touchStart', [at]);
    for (let i = 1; i <= steps; i++) { await say('touchMove', [{ x: at.x + (dx * i) / steps, y: at.y + (dy * i) / steps }]); await page.waitForTimeout(ms); }
    await say('touchEnd', []);
}
const noFinger = ({ browserName, isMobile }: { browserName: string; isMobile: boolean }) => browserName !== 'chromium' && isMobile;
const WHY = 'WebKit has no finger to drive';

test('Tim: pressed it is the screen, as large as fits, under its two circles', async ({ page }) => {
    await open(page, 1);
    const screen = page.viewportSize()!;
    const it = await box(page, 'The lighthouse');
    expect(Math.min(screen.width - it.width, screen.height - it.height)).toBeLessThan(1.5);
    expect(Math.abs(it.x + it.width / 2 - screen.width / 2)).toBeLessThan(1);
    expect(Math.abs(it.y + it.height / 2 - screen.height / 2)).toBeLessThan(1);
    const share = (await page.locator('[data-press="palladium-share"]').boundingBox())!, away = (await page.locator('[data-press="palladium-delete"]').boundingBox())!;
    expect([share.x, screen.width - away.x - away.width, screen.height - share.y - share.height, screen.height - away.y - away.height].map(Math.round)).toEqual([16, 16, 16, 16]);
    // 「[Opus 5.6] Nothing lies over either.」
    for (const at of [share, away]) expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x!, y!)?.closest('[data-press-circle]'), [at.x + 26, at.y + 26])).toBe(true);
});

test('Tim: swiped left is the next, swiped right the one before', async ({ page, browserName, isMobile }) => {
    test.skip(noFinger({ browserName, isMobile }), WHY);
    await open(page, 1);
    const far = page.viewportSize()!.width * 0.6;
    await swipe(page, -far, 0, isMobile);
    await expect(says(page)).toHaveAttribute('aria-label', 'The Marigold, coming in, 3 of 9');
    await still(page);
    const it = await box(page, 'The Marigold, coming in');
    expect(Math.abs(it.x + it.width / 2 - page.viewportSize()!.width / 2)).toBeLessThan(1);
    await swipe(page, far, 0, isMobile);
    await expect(says(page)).toHaveAttribute('aria-label', 'The lighthouse, 2 of 9');
    await still(page);
});

test('Tim: an arrow is the next one too, and it goes back to its own place', async ({ page }) => {
    await open(page, 1);
    await page.keyboard.press('ArrowRight');
    await expect(says(page)).toHaveAttribute('aria-label', 'The Marigold, coming in, 3 of 9');
    await still(page);
    await page.locator('[data-press="palladium-out"]').click();
    await expect(says(page)).toHaveCount(0);
    await expect(place(page, 2).locator('img')).toHaveAttribute('alt', 'The Marigold, coming in');
    const held = (await place(page, 2).boundingBox())!, drawn = (await place(page, 2).locator('img').boundingBox())!;
    for (const side of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(held[side] - drawn[side])).toBeLessThan(1);
});

test('Tim: down is back', async ({ page, browserName, isMobile }) => {
    test.skip(browserName !== 'chromium' || !isMobile, 'a finger');
    await open(page, 3);
    await swipe(page, 0, page.viewportSize()!.height * 0.5, true);
    await expect(says(page)).toHaveCount(0);
    await expect(place(page, 3).locator('img')).toHaveAttribute('alt', 'The cat on the bakery');
});

test('Spike: a short swipe stays, and a hard one goes no further than the next', async ({ page, browserName, isMobile }) => {
    test.skip(noFinger({ browserName, isMobile }), WHY);
    await open(page, 1);
    await swipe(page, -page.viewportSize()!.width * 0.12, 0, isMobile, 40);
    await still(page);
    await expect(says(page)).toHaveAttribute('aria-label', 'The lighthouse, 2 of 9');
    await swipe(page, -page.viewportSize()!.width * 0.85, 0, isMobile, 1);
    await expect(says(page)).toHaveAttribute('aria-label', 'The Marigold, coming in, 3 of 9');
    await still(page);
    await expect(says(page)).toHaveAttribute('aria-label', 'The Marigold, coming in, 3 of 9');
});

test('Spike: nothing comes before the first: right on it is back', async ({ page, browserName, isMobile }) => {
    test.skip(browserName !== 'chromium' || !isMobile, 'a finger');
    await open(page, 0);
    await swipe(page, page.viewportSize()!.width * 0.6, 0, true);
    await expect(says(page)).toHaveCount(0);
});

test('Jenny: deleted it is gone from here, the next is there, and it can be put back', async ({ page }) => {
    await open(page, 1);
    await page.locator('[data-press="palladium-delete"]').click();
    await expect(says(page)).toHaveAttribute('aria-label', 'The Marigold, coming in, 2 of 8');
    await still(page);
    await page.keyboard.press('Escape');
    await expect(says(page)).toHaveCount(0);
    const deleted = page.locator('[data-pictures="palladium-deleted"] > [data-pictures-place]');
    await expect(deleted).toHaveCount(1);
    await deleted.click();
    await page.locator('[data-press="palladium-deleted-restore"]').click();
    await expect(page.locator('[data-pictures-screen]')).toHaveCount(0);
    await expect(deleted).toHaveCount(0);
    await expect(page.locator('[data-pictures="palladium"] > [data-pictures-place]')).toHaveCount(9);
});

test('Jenny: gone into, a finger moves over it and the next does not come', async ({ page, browserName, isMobile }) => {
    test.skip(noFinger({ browserName, isMobile }), WHY);
    await open(page, 1);
    const was = await box(page, 'The lighthouse');
    const { width, height } = page.viewportSize()!;
    if (isMobile) for (let tap = 0; tap < 2; tap++) await page.touchscreen.tap(width / 2, height / 2);
    else await page.mouse.dblclick(width / 2, height / 2);
    await expect.poll(async () => (await box(page, 'The lighthouse')).width / was.width).toBeCloseTo(3.5, 1);
    const deep = await box(page, 'The lighthouse');
    await swipe(page, -100, 0, isMobile, 30);
    await expect.poll(async () => (await box(page, 'The lighthouse')).x).toBeLessThan(deep.x - 50);
    await expect(says(page)).toHaveAttribute('aria-label', 'The lighthouse, 2 of 9');
    expect(await page.locator('[data-pictures-strip]').evaluate((strip) => Math.round(strip.scrollLeft / (innerWidth + 16)))).toBe(1);
});

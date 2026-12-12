/**
 * A panel swiped down by its title bar, in a real browser, under a finger.
 *
 * Krypton opens as a panel. Apple Human Interface Guidelines, Sheets: "Support
 * swiping to dismiss a sheet." The finger is Chrome's own input pipeline
 * (DevTools Input.dispatchTouchEvent), so passive listeners, the page's own
 * scrolling and the browser's gesture handling all take part, as they do for a person.
 * Playwright's touchscreen only taps, and WebKit has no such pipeline to drive:
 * this runs on the phone project.
 *
 * Personas:
 * - Tim: Happy path — swiped far down, it goes to the tray
 * - Spike: Edge cases — swiped a little and slowly, it stays a panel
 * - Jenny: Complex scenarios — the finger need not land on the 16px strip: anywhere in the top 44px of the panel takes the swipe
 */

import { test, expect, type Page } from '@playwright/test';

const KRYPTON = '[data-element-id="panel-specimen"]';

async function open(page: Page) {
    const krypton = page.locator(KRYPTON);
    await krypton.tap();
    await expect(krypton).toHaveAttribute('data-form', 'panel');
    await expect.poll(() => krypton.evaluate((el) => el.classList.contains('morphing'))).toBe(false);
    return krypton;
}

/**
 * A finger down on the title bar's left part, moved `by` px down in `steps`, `pause` ms apart, then lifted. `below`
 * puts the finger that far below the top of the bar instead of in its middle.
 */
async function swipe(page: Page, by: number, steps: number, pause: number, below?: number): Promise<void> {
    const bar = page.locator(`${KRYPTON} > .title-bar`);
    const box = (await bar.boundingBox())!;
    const x = box.x + 40;
    const y = below === undefined ? box.y + box.height / 2 : box.y + below;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= steps; i++) {
        await page.waitForTimeout(pause);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + (by * i) / steps }] });
    }
    await page.waitForTimeout(pause);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test.beforeEach(async ({ page, browserName, isMobile }) => {
    test.skip(browserName !== 'chromium' || !isMobile, 'a real finger is driven through Chrome on a phone');
    await page.goto('/');
    await page.locator(KRYPTON).waitFor();
});

test.describe('Tim: swiped down by its title bar', () => {
    test('far down, it goes back to the tray', async ({ page }) => {
        const krypton = await open(page);
        const height = await page.evaluate(() => window.innerHeight);

        await swipe(page, Math.round(height * 0.4), 12, 30);

        await expect(krypton).toHaveAttribute('data-form', 'dot');
    });
});

test.describe('Spike: short of it', () => {
    test('a little, slowly, and it stays a panel where it was', async ({ page }) => {
        const krypton = await open(page);

        await swipe(page, 60, 12, 60);
        await page.waitForTimeout(400);

        await expect(krypton).toHaveAttribute('data-form', 'panel');
        expect(await krypton.evaluate((el) => el.style.transform)).toBe('');
    });
});

// "No its too hard, too difficult, unforgiving, you expect me to place my finger perfectly": the strip is 16px, and a
// finger is not. Apple Human Interface Guidelines, Layout: a control a finger takes is at least 44 by 44 points.
test.describe('Jenny: where a finger lands', () => {
    test('below the strip, still in the top 44px of the panel: swiped far down, it goes back to the tray', async ({ page }) => {
        const krypton = await open(page);
        const height = await page.evaluate(() => window.innerHeight);

        await swipe(page, Math.round(height * 0.4), 12, 30, 36);

        await expect(krypton).toHaveAttribute('data-form', 'dot');
    });

    test('further down, in what the panel holds: the swipe is what it holds, and it stays a panel', async ({ page }) => {
        const krypton = await open(page);
        const height = await page.evaluate(() => window.innerHeight);

        await swipe(page, Math.round(height * 0.4), 12, 30, 120);
        await page.waitForTimeout(400);

        await expect(krypton).toHaveAttribute('data-form', 'panel');
    });

    test('a finger set down there and lifted moves nothing', async ({ page }) => {
        const krypton = await open(page);

        await swipe(page, 0, 1, 30, 36);
        await page.waitForTimeout(400);

        await expect(krypton).toHaveAttribute('data-form', 'panel');
        expect(await krypton.evaluate((el) => el.style.transform)).toBe('');
    });
});

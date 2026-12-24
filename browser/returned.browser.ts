/**
 * 「[Opus 5.5] A button opened, read, returned to its button and opened again is where the person left it, in a real browser.」
 *
 * 「[Opus 5.5] Opened again, it stood at its top, lost three ways, each a box that could not scroll for a moment:」
 * 「[Opus 5.5] - at rest, the button was unstyled before its body was stashed, and the stash read 0 (forms/button.ts);」
 * 「[Opus 5.5] - opened again, its body went back into the button before it was a window (content/stash.ts);」
 * 「[Opus 5.5] - settled, the window fit what it held, unconstrained for a moment (window/window.ts).」
 *
 * 「[Opus 5.5] Germanium's window says one line; a hundred and twenty more are said once it opened.」
 *
 * 「[Opus 5.5] Personas:」
 * 「[Opus 5.5] - Tim: Happy path — read to its end, it is at its end again」
 * 「[Opus 5.5] - Spike: Edge cases — never scrolled, it is at its top again」
 * 「[Opus 5.5] - Jenny: Complex scenarios — read to its middle, it is at the same line again」
 */

import { test, expect, type Page } from '@playwright/test';

const GERMANIUM = '[data-element-id="germanium-button"]';
const BODY = `${GERMANIUM} [data-scroller="body"]`;

const touching = (): boolean => !!test.info().project.use.hasTouch;

async function open(page: Page): Promise<void> {
    const element = page.locator(GERMANIUM);
    if (touching()) await element.tap();
    else await element.click();
    await expect.poll(() => element.evaluate((el) => (el as HTMLElement).dataset.form)).toBe('window');
    await expect.poll(() => element.evaluate((el) => el.classList.contains('morphing'))).toBe(false);
}

async function returnToButton(page: Page): Promise<void> {
    const element = page.locator(GERMANIUM);
    // 「[Opus 5.5] The second press on its hole brings it back (forms/button.ts onGap); the gesture is button.browser.ts's.」
    await page.locator('.button-gap').evaluate((hole) => hole.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 })));
    await expect.poll(() => element.evaluate((el) => (el as HTMLElement).dataset.form)).toBe('button');
    await expect.poll(() => element.evaluate((el) => el.classList.contains('morphing'))).toBe(false);
    // 「[Opus 5.5] At rest in its place, as a button: not on its way there.」
    await page.waitForTimeout(700);
}

async function scrollTo(page: Page, top: number): Promise<number> {
    await page.locator(BODY).evaluate((s, at) => { s.scrollTop = at; s.dispatchEvent(new Event('scroll')); }, top);
    await page.waitForTimeout(100);
    return page.locator(BODY).evaluate((s) => s.scrollTop);
}

const fromEnd = (page: Page) => page.locator(BODY).evaluate((s) => s.scrollHeight - s.clientHeight - s.scrollTop);
const top = (page: Page) => page.locator(BODY).evaluate((s) => s.scrollTop);

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.locator(GERMANIUM).waitFor();
    await open(page);
    await page.locator(`${BODY} .content`).evaluate((said) => {
        for (let i = 1; i <= 120; i++) {
            const line = document.createElement('div');
            line.textContent = `line ${i}`;
            said.appendChild(line);
        }
    });
    expect(await page.locator(BODY).evaluate((s) => s.scrollHeight - s.clientHeight)).toBeGreaterThan(200);
});

test.describe('Tim: read to its end', () => {
    test('returned to its button and opened again, it is at its end', async ({ page }) => {
        await scrollTo(page, 1e6);
        expect(await fromEnd(page)).toBeLessThanOrEqual(1);

        await returnToButton(page);
        await open(page);

        await expect.poll(() => fromEnd(page)).toBeLessThanOrEqual(1);
    });
});

test.describe('Spike: never scrolled', () => {
    test('returned to its button and opened again, it is at its top', async ({ page }) => {
        await returnToButton(page);
        await open(page);

        expect(await top(page)).toBe(0);
    });
});

test.describe('Jenny: read to its middle', () => {
    test('returned to its button and opened again, it is at the same line', async ({ page }) => {
        const stood = await scrollTo(page, 150);
        expect(stood).toBeGreaterThan(100);

        await returnToButton(page);
        await open(page);

        await expect.poll(async () => Math.abs((await top(page)) - stood)).toBeLessThanOrEqual(1);
    });
});

test.describe('Jenny: the window settles before the browser has said its body grew', () => {
    // 「[Opus 5.6] Which comes first is the browser's to choose, and it lost the place now and then. Here it is always late.」
    test.beforeEach(async ({ page }) => {
        await page.evaluate(() => {
            const Real = window.ResizeObserver;
            window.ResizeObserver = class extends Real {
                private over = false;
                constructor(told: ResizeObserverCallback) {
                    super((entries, observer) => { setTimeout(() => { if (!this.over) told(entries, observer); }, 1500); });
                }
                disconnect() { this.over = true; super.disconnect(); }
            };
        });
    });

    test('read to its end, it is at its end', async ({ page }) => {
        await scrollTo(page, 1e6);
        await returnToButton(page);
        await open(page);

        await expect.poll(() => fromEnd(page)).toBeLessThanOrEqual(1);
    });

    test('read to its middle, it is at the same line', async ({ page }) => {
        const stood = await scrollTo(page, 150);
        await returnToButton(page);
        await open(page);

        await expect.poll(async () => Math.abs((await top(page)) - stood)).toBeLessThanOrEqual(1);
    });
});

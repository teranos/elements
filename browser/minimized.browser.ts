/**
 * 「[Opus 5.5] An element minimized and opened again is where the person left it, in a real browser.」
 *
 * "How do you think I made it all the way up here? In the chat": a chat read at its
 * 「[Opus 5.5] newest line, minimized to the tray and opened again, stood at its top. Its body」
 * 「[Opus 5.5] waits in the stash (content/stash.ts) off the page, and a box off the page keeps」
 * 「[Opus 5.5] no scroll: put back, it stands at 0.」
 *
 * 「[Opus 5.5] Krypton is a panel of forty schedules, and sixty more said once it opened.」
 *
 * 「[Opus 5.5] Personas:」
 * 「[Opus 5.5] - Tim: Happy path — Krypton read to its end is at its end again」
 * 「[Opus 5.5] - Spike: Edge cases — Krypton never scrolled is at its top again」
 * 「[Opus 5.5] - Jenny: Complex scenarios — Krypton read to its middle is at the same line again」
 */

import { test, expect, type Page } from '@playwright/test';

const KRYPTON = '[data-element-id="panel-specimen"]';
const BODY = `${KRYPTON} [data-scroller="body"]`;

const touching = (): boolean => !!test.info().project.use.hasTouch;

async function open(page: Page): Promise<void> {
    const element = page.locator(KRYPTON);
    if (touching()) await element.tap();
    else await element.click();
    await expect.poll(() => element.evaluate((el) => (el as HTMLElement).dataset.form)).not.toBe('dot');
    await expect.poll(() => element.evaluate((el) => el.classList.contains('morphing'))).toBe(false);
}

async function minimize(page: Page): Promise<void> {
    const element = page.locator(KRYPTON);
    // 「[Opus 5.5] Pressed as a screen reader presses it: on a phone the strip hides it from a finger.」
    await element.getByRole('button', { name: 'Minimize' }).evaluate((press) => (press as HTMLElement).click());
    await expect.poll(() => element.evaluate((el) => (el as HTMLElement).dataset.form)).toBe('dot');
}

/** Scrolls Krypton's body to top, and waits until it stands there. */
async function scrollTo(page: Page, top: number): Promise<number> {
    await page.locator(BODY).evaluate((s, at) => { s.scrollTop = at; s.dispatchEvent(new Event('scroll')); }, top);
    await page.waitForTimeout(100);
    return page.locator(BODY).evaluate((s) => s.scrollTop);
}

const fromEnd = (page: Page) => page.locator(BODY).evaluate((s) => s.scrollHeight - s.clientHeight - s.scrollTop);
const top = (page: Page) => page.locator(BODY).evaluate((s) => s.scrollTop);

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.locator(KRYPTON).waitFor();
    await open(page);
    // 「[Opus 5.5] Sixty more schedules, as a host's list grows: more than a screen, so there is an end apart from the top.」
    await page.locator(`${BODY} .content`).evaluate((list) => {
        for (let i = 41; i <= 100; i++) {
            const row = document.createElement('div');
            row.textContent = `schedule ${i} · ACTIVE · every ${i}m`;
            list.appendChild(row);
        }
    });
    expect(await page.locator(BODY).evaluate((s) => s.scrollHeight - s.clientHeight)).toBeGreaterThan(200);
});

test.describe('Tim: read to its end', () => {
    test('minimized and opened again, it is at its end', async ({ page }) => {
        await scrollTo(page, 1e6);
        expect(await fromEnd(page)).toBeLessThanOrEqual(1);

        await minimize(page);
        await open(page);

        await expect.poll(() => fromEnd(page)).toBeLessThanOrEqual(1);
    });
});

test.describe('Spike: never scrolled', () => {
    test('minimized and opened again, it is at its top', async ({ page }) => {
        expect(await top(page)).toBe(0);

        await minimize(page);
        await open(page);

        expect(await top(page)).toBe(0);
    });
});

test.describe('Jenny: read to its middle', () => {
    test('minimized and opened again, it is at the same line', async ({ page }) => {
        const stood = await scrollTo(page, 150);
        expect(stood).toBeGreaterThan(100);

        await minimize(page);
        await open(page);

        await expect.poll(async () => Math.abs((await top(page)) - stood)).toBeLessThanOrEqual(1);
    });
});

/**
 * 「[Opus 5.5] An element left open is open again when the page comes back, in a real browser.」
 *
 * "What I think is a fair expectation is to come back where you left off"
 * "Elements owns it"
 *
 * 「[Opus 5.5] Xenon is the chat specimen, a panel; the examples keep what is open in this browser.」
 *
 * 「[Opus 5.5] Personas:」
 * 「[Opus 5.5] - Tim: Happy path — Xenon left open is open after a reload」
 * 「[Opus 5.5] - Spike: Edge cases — Xenon minimized before the reload is a dot after it」
 * 「[Opus 5.5] - Jenny: Complex scenarios — Xenon is open again after two reloads, and nothing else opened with it」
 */

import { test, expect, type Page } from '@playwright/test';

const XENON = '[data-element-id="chat-specimen"]';

const touching = (): boolean => !!test.info().project.use.hasTouch;
const formOf = (page: Page) => page.locator(XENON).evaluate((el) => (el as HTMLElement).dataset.form ?? 'dot');

async function settle(page: Page): Promise<void> {
    await expect.poll(() => page.locator(XENON).evaluate((el) => el.classList.contains('morphing'))).toBe(false);
}

async function open(page: Page): Promise<void> {
    const element = page.locator(XENON);
    if (touching()) await element.tap();
    else await element.click();
    await expect.poll(() => formOf(page)).toBe('panel');
    await settle(page);
}

async function comeBack(page: Page): Promise<void> {
    await page.reload();
    await page.locator(XENON).waitFor();
}

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.locator(XENON).waitFor();
});

test('Tim: Xenon left open is open after a reload', async ({ page }) => {
    await open(page);
    await comeBack(page);
    await expect.poll(() => formOf(page)).toBe('panel');
    await expect(page.locator(`${XENON} [data-say]`)).toBeVisible();
});

test('Spike: Xenon minimized before the reload is a dot after it', async ({ page }) => {
    await open(page);
    // 「[Opus 5.5] Pressed as a screen reader presses it: on a phone the strip hides it from a finger.」
    await page.locator(XENON).getByRole('button', { name: 'Minimize' }).evaluate((press) => (press as HTMLElement).click());
    await expect.poll(() => formOf(page)).toBe('dot');
    await comeBack(page);
    await page.waitForTimeout(500);
    expect(await formOf(page)).toBe('dot');
});

test('Jenny: Xenon is open again after two reloads, and nothing else opened with it', async ({ page }) => {
    await open(page);
    await comeBack(page);
    await expect.poll(() => formOf(page)).toBe('panel');
    await settle(page);
    await comeBack(page);
    await expect.poll(() => formOf(page)).toBe('panel');
    const others = await page.locator('[data-element-id]').evaluateAll((all) =>
        all.filter((el) => (el as HTMLElement).dataset.elementId !== 'chat-specimen'
            && ['window', 'panel', 'workspace'].includes((el as HTMLElement).dataset.form ?? '')).length);
    expect(others).toBe(0);
});

// "The fact that things can jump from under your finger and allow you to mishit"
// 「[Opus 5.6] A press that is refused, held or fails moves nothing: every box is where it was, to the pixel.」

import { expect, test, type Page } from '@playwright/test';

const RED = 'rgb(217, 54, 54)';

/** Where every box of one element stands, but the line said over it. */
const boxes = (page: Page, of: string) => page.locator(of).evaluate((el) => [el, ...el.querySelectorAll('*')]
    .filter((n) => !n.closest('[data-press-said], [data-switch-said], [data-surface-said], [data-press-again]'))
    .map((n) => {
        const r = n.getBoundingClientRect();
        return [n.tagName, r.x, r.y, r.width, r.height].join(' ');
    }));

const selenium = async (page: Page) => {
    await page.goto('/');
    const el = page.locator('[data-element-id="field-specimen"]');
    await el.click();
    await expect(el).not.toHaveClass(/morphing/);
    await expect(el).toHaveAttribute('data-form', 'window');
    await page.waitForTimeout(300);
};

test.describe('Tim: a field that is wrong', () => {
    test('Send turns the field red, writes nothing, and moves nothing', async ({ page }) => {
        await selenium(page);
        const before = await boxes(page, '[data-element-id="field-specimen"]');
        await page.locator('[data-press="selenium-send"]').click();
        await expect(page.locator('[data-field="selenium-email"] input')).toHaveCSS('border-top-color', RED);
        const said = (await page.locator('[data-press-said="selenium-send"]').boundingBox())!;
        expect(said.width).toBeLessThanOrEqual(1);
        expect(await boxes(page, '[data-element-id="field-specimen"]')).toEqual(before);
    });
});

test.describe('Spike: what is said over the page takes no room', () => {
    test('held Invite says why, on the screen, and moves nothing', async ({ page }) => {
        await selenium(page);
        const before = await boxes(page, '[data-element-id="field-specimen"]');
        await page.locator('[data-press="selenium-invite"]').click({ force: true });
        const said = page.locator('[data-press-said="selenium-invite"]');
        await expect(said).toBeInViewport({ ratio: 1 });
        expect(await boxes(page, '[data-element-id="field-specimen"]')).toEqual(before);
        // 「[Opus 5.6] It never lies on the press that said it, and pressed it goes, and presses nothing under it.」
        const [line, press] = [(await said.boundingBox())!, (await page.locator('[data-press="selenium-invite"]').boundingBox())!];
        expect(line.y >= press.y + press.height || line.y + line.height <= press.y).toBe(true);
        await said.click();
        await expect(said).toHaveCount(0);
        await expect(page.locator('[data-press-said]')).toHaveCount(0);
    });

    test('a press that fails moves none of the presses after it', async ({ page }) => {
        await page.goto('/');
        const of = '.canvas-button-specimen';
        await page.locator('[data-press="germanium-fail"]').scrollIntoViewIfNeeded();
        const before = await boxes(page, of);
        await page.locator('[data-press="germanium-fail"]').click();
        await expect(page.locator('[data-press-said="germanium-fail"]')).toBeInViewport({ ratio: 1 });
        await expect(page.locator('[data-press="germanium-fail"]')).toHaveAttribute('data-stage', 'rest');
        expect(await boxes(page, of)).toEqual(before);
    });

    test('a switch that is refused moves nothing in its table', async ({ page }) => {
        await page.goto('/');
        const of = '.canvas-switch-specimen';
        await page.locator('[data-switch="from-Market"]').scrollIntoViewIfNeeded();
        const before = await boxes(page, of);
        await page.locator('[data-switch="from-Market"]').click();
        await expect(page.locator('[data-switch-said="from-Market"]')).toBeInViewport({ ratio: 1 });
        expect(await boxes(page, of)).toEqual(before);
    });
});

test.describe('Jenny: what is said goes where its press goes', () => {
    test('scrolled, it stays by the press that said it', async ({ page }) => {
        await page.goto('/');
        const press = page.locator('[data-press="germanium-fail"]');
        await press.scrollIntoViewIfNeeded();
        await press.click();
        const said = page.locator('[data-press-said="germanium-fail"]');
        await expect(said).toBeVisible();
        const apart = async () => (await said.boundingBox())!.y - (await press.boundingBox())!.y;
        const before = await apart();
        await page.evaluate(() => { document.querySelector('.canvas-button-specimen .content-area')!.scrollTop += 30; window.scrollBy(0, 40); });
        expect(Math.abs(await apart() - before)).toBeLessThan(1);
    });
});

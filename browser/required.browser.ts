/**
 * 「[Opus 5.6] A field that is required, in a real browser: Technetium, a surface with A2UI's @checks on its field and its press.」
 *
 * "If the inputfield became red border, that communicates it."
 * "The fact that things can jump from under your finger and allow you to mishit"
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — left empty its border is red, filled it is not, and the press tells the host」
 * 「[Opus 5.6] - Spike: Edge cases — a held press sends nothing and makes the field red; red is seen while it has the focus」
 * 「[Opus 5.6] - Jenny: Complex scenarios — through all of it nothing moves, to the pixel」
 */

import { test, expect, type Locator, type Page } from '@playwright/test';

const RED = 'rgb(217, 54, 54)';
const touching = (): boolean => !!test.info().project.use.hasTouch;
// 「[Opus 5.6] Forced: Playwright waits for what is aria-disabled to be enabled, and a held press is there to be pressed.」
const hit = (target: Locator): Promise<void> => (touching() ? target.tap({ force: true }) : target.click({ force: true }));

function technetium(page: Page) {
    const surface = page.locator('[data-surface="technetium-name"]');
    return { input: surface.locator('input'), send: surface.locator('[data-press]'), told: page.locator('[data-required-told]') };
}

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await technetium(page).input.scrollIntoViewIfNeeded();
});

test.describe('Tim: a name that is needed', () => {
    test('red once left empty, not once typed into, and told to the host', async ({ page }) => {
        const { input, send, told } = technetium(page);
        await expect(input).not.toHaveCSS('border-color', RED);
        await hit(input);
        await input.blur();
        await expect(input).toHaveCSS('border-color', RED);
        await input.pressSequentially('Tim');
        await expect(input).not.toHaveCSS('border-color', RED);
        await hit(send);
        await expect(told).toHaveText('told: {"name":"Tim"}');
    });
});

test.describe('Spike: held, and focused', () => {
    test('a held press tells the host nothing, and the field it waits for is red', async ({ page }) => {
        const { input, send, told } = technetium(page);
        await hit(send);
        await expect(input).toHaveCSS('border-color', RED);
        await expect(told).toHaveText('told: nothing yet');
    });

    test('the ring of the focus stands clear of the red', async ({ page }) => {
        const { input, send } = technetium(page);
        await hit(send);
        await input.focus();
        await expect(input).toHaveCSS('border-color', RED);
        // 「[Opus 5.6] A ring is drawn: an offset is there with or without one.」
        const ring = await input.evaluate((el) => { const s = getComputedStyle(el); return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) }; });
        expect(ring.style).not.toBe('none');
        expect(ring.width).toBeGreaterThan(0);
        // 「[Opus 5.6] At least as far out as it is told: WebKit answers 4px where Chromium answers 2px.」
        await expect.poll(() => input.evaluate((el) => parseFloat(getComputedStyle(el).outlineOffset))).toBeGreaterThanOrEqual(2);
    });
});

test.describe('Jenny: nothing moves', () => {
    test('every box of the element is where it was, whatever is pressed, left or typed', async ({ page }) => {
        const { input, send } = technetium(page);
        const boxes = () => page.locator('[data-element-id="required-specimen"]').evaluate((el) => {
            const at = el.getBoundingClientRect();
            return Array.from(el.querySelectorAll<HTMLElement>('[data-surface] *, [data-required-told], pre')).map((node) => {
                const r = node.getBoundingClientRect();
                return [node.tagName, r.left - at.left, r.top - at.top, r.width, r.height].join(' ');
            });
        });
        const stood = await boxes();
        const steps: [string, () => Promise<unknown>][] = [
            ['pressed while empty', () => hit(send)],
            ['in the field', () => hit(input)],
            ['left empty', () => input.blur()],
            ['typed into', () => input.pressSequentially('Tim')],
            ['emptied', () => input.fill('')],
            ['pressed from within the field', () => hit(send)],
        ];
        for (const [what, step] of steps) {
            await step();
            expect(await boxes(), what).toEqual(stood);
        }
    });
});

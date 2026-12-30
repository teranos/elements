/**
 * 「[Opus 5.6] A number and a moment, asked for in ruthenium: the slider (forms/slider.ts) and the month (forms/date-time.ts), with layout.」
 *
 * "Slider and date time input are approved actually"
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — pressed along the line, the thumb is there; a day pressed is the day」
 * 「[Opus 5.6] - Spike: Edge cases — either end is on the line, and an arrow stands still through a year」
 * 「[Opus 5.6] - Jenny: Complex scenarios — the keyboard, and the ring it wears」
 */

import { test, expect, type Page } from '@playwright/test';

async function ruthenium(page: Page) {
    await page.goto('/');
    const el = page.locator('[data-element-id="asked-specimen"]');
    await el.scrollIntoViewIfNeeded();
    return el;
}
const middle = async (page: Page, of: string) => {
    const box = (await page.locator(of).boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, left: box.x, right: box.x + box.width, width: box.width, height: box.height };
};

test('Tim: pressed a quarter along the line, the thumb is there and the number is said', async ({ page }) => {
    const el = await ruthenium(page);
    const range = el.locator('[data-slider="ruthenium-alike"] input');
    const line = (await range.boundingBox())!;
    expect(line.height).toBe(44);
    await range.click({ position: { x: line.width / 4, y: 22 } });
    await expect(el.locator('[data-slider="ruthenium-alike"] [data-slider-value]')).toHaveText('0.25');
    expect(Math.abs((await middle(page, '[data-slider="ruthenium-alike"] [data-slider-thumb]')).x - (line.x + line.width / 4))).toBeLessThan(12);
});

test('Tim: a day pressed is the day', async ({ page }) => {
    const el = await ruthenium(page);
    await el.locator('[data-day="2026-12-22"]').click();
    await expect(el.locator('[data-field$="-day"] input')).toHaveValue('2026-12-22');
});

test('Spike: at either end the thumb is whole and on the line', async ({ page }) => {
    const el = await ruthenium(page);
    const range = el.locator('[data-slider="ruthenium-alike"] input');
    const line = (await range.boundingBox())!;
    for (const [key, said] of [['Home', '0.00'], ['End', '1.00']] as const) {
        await range.press(key);
        await expect(el.locator('[data-slider="ruthenium-alike"] [data-slider-value]')).toHaveText(said);
        const thumb = await middle(page, '[data-slider="ruthenium-alike"] [data-slider-thumb]');
        expect(thumb.width).toBe(22);
        expect(thumb.left).toBeGreaterThanOrEqual(line.x - 0.5);
        expect(thumb.right).toBeLessThanOrEqual(line.x + line.width + 0.5);
    }
});

test('Spike: through a year, the arrow and what is under the month stay where they are', async ({ page }) => {
    const el = await ruthenium(page);
    const after = el.locator('[data-calendar-go="after"]');
    await after.click();
    const was = [await middle(page, '[data-calendar-go="after"]'), await middle(page, '[data-press="ruthenium-keep"]')];
    for (let i = 0; i < 12; i++) await after.click();
    await expect(el.locator('[data-calendar-month]')).toHaveText('January 2028');
    expect([await middle(page, '[data-calendar-go="after"]'), await middle(page, '[data-press="ruthenium-keep"]')]).toEqual(was);
});

test('Jenny: a key moves the slider, and its line wears the ring', async ({ page }) => {
    const el = await ruthenium(page);
    const range = el.locator('[data-slider="ruthenium-alike"] input');
    await range.press('ArrowRight');
    await expect(el.locator('[data-slider="ruthenium-alike"] [data-slider-value]')).toHaveText('0.65');
    expect(await range.evaluate((input) => getComputedStyle(input.parentElement!).outlineStyle)).toBe('solid');
});

// "Sure, but can you also show me a stepped one?"
test('Tim: on one line, each label, line and number stand level, every line starts and ends with the one above it', async ({ page }) => {
    const el = await ruthenium(page);
    const boxes = await el.locator('[data-slider="zoom"], [data-slider="turn"], [data-slider="glow"]').evaluateAll((all) => all.map((one) => {
        const at = (part: Element) => part.getBoundingClientRect();
        const [label, line, number] = Array.from(one.children, at) as [DOMRect, DOMRect, DOMRect];
        const middle = (box: DOMRect) => box.top + box.height / 2;
        return {
            start: line.left, end: line.right, tall: line.height,
            level: Math.max(Math.abs(middle(label) - middle(line)), Math.abs(middle(number) - middle(line))),
            apart: label.right <= line.left && line.right <= number.left,
        };
    }));
    expect(boxes.length).toBe(3);
    for (const box of boxes) {
        expect(box.apart).toBe(true);
        expect(box.tall).toBe(44);
        expect(box.level).toBeLessThan(1.5);
        expect(Math.abs(box.start - boxes[0]!.start)).toBeLessThan(0.5);
        expect(Math.abs(box.end - boxes[0]!.end)).toBeLessThan(0.5);
    }
});

test('Spike: on one line, the line is as long at one end as at the other', async ({ page }) => {
    const el = await ruthenium(page);
    const range = el.locator('[data-slider="turn"] input');
    const long = async () => (await range.boundingBox())!.width;
    await range.focus();
    await page.keyboard.press('Home');
    const least = await long();
    await page.keyboard.press('End');
    await expect(el.locator('[data-slider="turn"] [data-slider-value]')).toHaveText('360');
    expect(await long()).toBe(least);
});

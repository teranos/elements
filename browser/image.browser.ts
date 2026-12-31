/**
 * 「[Opus 5.6] Pictures by the name their bytes have, in rhodium (examples/image.ts): image.ts and lightbox.ts, with layout.」
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — each is there in its own shape; pressed it is the screen, and back it is where it was」
 * 「[Opus 5.6] - Spike: Edge cases — one that does not come at first comes by itself, with nothing broken and nothing to press」
 * 「[Opus 5.6] - Jenny: Complex scenarios — gone into where it is pressed twice, and moved over by its keys」
 */

import { test, expect, type Page } from '@playwright/test';

async function rhodium(page: Page) {
    await page.goto('/');
    const el = page.locator('[data-element-id="image-specimen"]');
    await el.scrollIntoViewIfNeeded();
    return el;
}
const THERE = '[data-image-state="there"]';
const grown = (page: Page) => page.locator('[data-lightbox="rhodium-evening-grown"]');

test('Tim: each picture is there, in its own shape, inside what holds it', async ({ page }) => {
    const el = await rhodium(page);
    await expect(el.locator(THERE)).toHaveCount(6);
    const holds = (await el.boundingBox())!;
    for (const hour of ['evening', 'morning', 'day', 'night']) {
        const box = (await el.locator(`[data-image="rhodium-${hour}"] img`).boundingBox())!;
        expect(box.width / box.height).toBeCloseTo(1.6, 1);
        expect(box.x + box.width).toBeLessThanOrEqual(holds.x + holds.width + 0.5);
    }
    const avatar = (await el.locator('[data-image="rhodium-avatar"]').boundingBox())!;
    expect([avatar.width, avatar.height]).toEqual([44, 44]);
});

test('Tim: pressed it is the screen, and back it is where it was', async ({ page }) => {
    const el = await rhodium(page);
    const picture = el.locator('[data-image="rhodium-evening"] [data-image-picture]');
    await expect(el.locator(`[data-image="rhodium-evening"]${THERE}`)).toHaveCount(1);
    const was = (await picture.boundingBox())!;
    await picture.click();
    const screen = page.viewportSize()!;
    await expect.poll(async () => Math.round((await grown(page).boundingBox())!.width)).toBe(screen.width);
    const open = (await grown(page).locator('[data-lightbox-stage] > img').boundingBox())!;
    expect(Math.abs(open.width - Math.min(screen.width, screen.height * 1.6))).toBeLessThan(2);
    // 「[Opus 5.6] Nothing of the page lies over it.」
    expect(await page.locator('.tray').evaluate((tray) => { const at = tray.getBoundingClientRect(); return !!document.elementFromPoint(at.left + at.width / 2, at.top + 20)?.closest('[data-lightbox]'); })).toBe(true);
    await page.locator('[data-press="rhodium-evening-grown-out"]').click();
    await expect(grown(page)).toHaveAttribute('data-form', 'card');
    const is = (await picture.boundingBox())!;
    for (const side of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(is[side] - was[side])).toBeLessThan(1);
});

// "broken image loading and then clicking a button to retry. That is really hateful UX."
test('Spike: one that does not come at first comes by itself', async ({ page }) => {
    let refused = 0;
    await page.route('**/files/**', (route) => (refused++ < 7 ? route.fulfill({ status: 503, body: 'later' }) : route.continue()));
    const el = await rhodium(page);
    const evening = el.locator('[data-image="rhodium-evening"]');
    await expect(evening).toHaveAttribute('data-image-state', 'waiting');
    await expect(evening).toHaveText('The harbour in the evening, its windows lit');
    await expect(evening.locator('button')).toHaveCount(0);
    await expect(el.locator(THERE)).toHaveCount(6, { timeout: 15_000 });
});

test('Jenny: gone into, what was looked at stays, and its keys move it', async ({ page }) => {
    const el = await rhodium(page);
    await el.locator(`[data-image="rhodium-evening"]${THERE} img`).click();
    await expect.poll(async () => Math.round((await grown(page).boundingBox())!.width)).toBe(page.viewportSize()!.width);
    const picture = grown(page).locator('[data-lightbox-stage] > img');
    const was = (await picture.boundingBox())!;
    await page.locator('[data-slider="rhodium-evening-grown-zoom"] input').press('End');
    await expect.poll(async () => (await picture.boundingBox())!.width / was.width).toBeCloseTo(8, 0);
    await expect(grown(page).locator('[data-lightbox-over]')).toBeVisible();
    const middle = page.viewportSize()!.width / 2;
    const deep = (await picture.boundingBox())!;
    expect((middle - deep.x) / deep.width).toBeCloseTo((middle - was.x) / was.width, 1);
    await grown(page).focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => (await picture.boundingBox())!.x).toBeCloseTo(deep.x - 120, 0);
    await page.keyboard.press('Escape');
    await expect(grown(page)).toHaveAttribute('data-form', 'card');
    await expect.poll(async () => Math.round((await picture.boundingBox())!.width)).toBe(Math.round((await el.locator('[data-image="rhodium-evening"]').boundingBox())!.width));
});

// "nowhere do I see anything about putting an image on a canvas."
const DROPPED = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><path fill="#777" d="M0 0h300v200H0z"/></svg>';

test('Tim: a picture dropped on a canvas is an element there, in its own shape', async ({ page }) => {
    await page.goto('/');
    const canvas = page.locator('[data-canvas-id="pictures-canvas"]');
    await canvas.scrollIntoViewIfNeeded();
    const at = (await canvas.boundingBox())!;
    const files = await page.evaluateHandle((svg) => {
        const all = new DataTransfer();
        all.items.add(new File([svg], 'shed.svg', { type: 'image/svg+xml' }));
        return all;
    }, DROPPED);
    await canvas.dispatchEvent('drop', { dataTransfer: files, clientX: at.x + 30, clientY: at.y + 320 });
    const shed = canvas.locator('[data-element-id^="picture-dropped-"]');
    await expect(shed.locator(THERE)).toHaveCount(1);
    const box = (await shed.boundingBox())!;
    expect([box.x - at.x, box.y - at.y, box.width, box.height].map(Math.round)).toEqual([30, 320, 300, 200]);
});

test('Jenny: one on a canvas is dragged by itself, and pulled by its corner it keeps its shape', async ({ page }) => {
    await page.goto('/');
    const day = page.locator('[data-element-id="picture-day"]');
    await day.scrollIntoViewIfNeeded();
    await expect(day.locator(THERE)).toHaveCount(1);
    const was = (await day.boundingBox())!;
    await page.mouse.move(was.x + 60, was.y + 60);
    await page.mouse.down();
    await page.mouse.move(was.x + 30, was.y + 80, { steps: 4 });
    await page.mouse.up();
    const moved = (await day.boundingBox())!;
    expect([moved.x - was.x, moved.y - was.y].map(Math.round)).toEqual([-30, 20]);
    const [right, bottom] = [moved.x + moved.width, moved.y + moved.height];
    await page.mouse.move(right - 6, bottom - 6);
    await page.mouse.down();
    await page.mouse.move(right - 86, bottom - 6, { steps: 4 });
    await page.mouse.up();
    const pulled = (await day.boundingBox())!;
    expect(Math.round(pulled.width)).toBe(Math.round(was.width - 80));
    const drawn = (await day.locator('[data-image-picture]').boundingBox())!;
    expect(drawn.width / drawn.height).toBeCloseTo(1.6, 2);
    expect(Math.abs(drawn.width - pulled.width)).toBeLessThan(3);
});

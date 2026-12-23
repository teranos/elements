/**
 * 「[Opus 5.6] A phone's screen under a finger, in a real browser: Molybdenum, opened from its dot.」
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path, its gaps are the phone's own and a row folds open under a finger」
 * 「[Opus 5.6] - Spike: Edge cases, a page's own styles do not reach it, and nothing runs off its edge」
 * 「[Opus 5.6] - Jenny: Complex scenarios, a press is carried out and the row passes from red to plain」
 */

import { test, expect, type Page } from '@playwright/test';

const MOLYBDENUM = '[data-element-id="phone-specimen"]';
const row = (page: Page, key: string) => page.locator(`${MOLYBDENUM} .row[data-row="${key}"]`);

async function open(page: Page) {
    const dot = page.locator(MOLYBDENUM);
    await dot.tap();
    await expect(dot).toHaveAttribute('data-form', 'panel');
    await expect.poll(() => dot.evaluate(el => el.classList.contains('morphing'))).toBe(false);
}

/** 「[Opus 5.6] From the element to a source, from a source to its words, and from one source's foot to the next one's title.」 */
const gaps = (page: Page) => page.locator(`${MOLYBDENUM} .phone`).evaluate((phone) => {
    const at = (el: Element) => el.getBoundingClientRect();
    const all = (q: string) => [...phone.querySelectorAll(q)];
    const words = (el: Element) => at(el).left + parseFloat(getComputedStyle(el).paddingLeft);
    // 「[Opus 5.6] A hairline is a third of a pixel on an iPhone and half of one elsewhere: a gap is from inside it.」
    const inside = (el: Element) => at(el).left + parseFloat(getComputedStyle(el).borderLeftWidth);
    const round = (n: number) => Math.round(n);
    return {
        out: all('.source').map(el => [round(at(el).left - at(phone).left), round(at(phone).right - at(el).right)]),
        in: all('.head > :first-child').filter(el => !el.closest('[inert]')).map(el => round(words(el) - inside(el.closest('.source')!))),
        tall: all('.head').filter(el => !el.closest('[inert]')).map(el => round(at(el).height)),
    };
});
const PHONE = { out: Array(3).fill([11, 11]), in: Array(4).fill(22), tall: Array(4).fill(44) };

test.beforeEach(async ({ page }) => {
    await page.goto('/phone');
    await page.locator(MOLYBDENUM).waitFor();
});

test('Tim: every source stands as far from the edge, and every row is as tall, as the phone says', async ({ page }) => {
    await open(page);
    expect(await gaps(page)).toEqual(PHONE);
});

test('Tim: a row folds open under a finger, and closed again', async ({ page }) => {
    await open(page);
    const pause = row(page, 'grove').locator('.d');
    await row(page, 'grove').locator('.head').tap();
    await expect(pause).toBeVisible();
    await expect.poll(async () => Math.round((await pause.boundingBox())!.height)).toBe(44);
    await row(page, 'grove').locator('.head').tap();
    await expect.poll(() => row(page, 'grove').locator('.fold').first().evaluate(el => el.getBoundingClientRect().height)).toBe(0);
});

test('Spike: what a page says of its own does not reach it', async ({ page }) => {
    await open(page);
    await page.addStyleTag({ content: '* { margin: 3px !important; padding: 5px; gap: 40px !important; letter-spacing: 4px } .source { border-radius: 0 !important } button { height: 90px !important }' });
    const is = await gaps(page);
    expect([is.in, is.tall]).toEqual([PHONE.in, PHONE.tall]);
});

test('Spike: nothing runs off its edge', async ({ page }) => {
    await open(page);
    const [holds, wide] = await page.locator(`${MOLYBDENUM} .phone`).evaluate(el => [el.scrollWidth, el.clientWidth]);
    expect(holds).toBeLessThanOrEqual(wide!);
    await expect(page.locator(`${MOLYBDENUM} [data-too-wide]`)).toHaveCount(0);
});

test('Jenny: given more, the row at its ceiling is like any other', async ({ page }) => {
    await open(page);
    const grove = row(page, 'grove');
    await expect(grove).toHaveClass('row hit');
    await grove.locator('.head').tap();
    await grove.locator('.a').tap();
    await expect(grove).toHaveClass('row');
    await expect(grove.locator('.limit')).toContainText('$3.49/$3.50');
});

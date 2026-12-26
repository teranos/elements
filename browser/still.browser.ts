// "The fact that things can jump from under your finger and allow you to mishit"
// 「[Opus 5.6] A press that is refused, held or fails moves nothing: every box is where it was, to the pixel.」

import { expect, test, type Locator, type Page } from '@playwright/test';

const RED = 'rgb(217, 54, 54)';

/** Where every box of one element stands, but the line said over it. */
const boxes = (page: Page, of: string) => page.locator(of).evaluate((el) => [el, ...el.querySelectorAll('*')]
    .filter((n) => !n.closest('[data-press-said], [data-switch-said], [data-surface-said], [data-press-again]'))
    .map((n) => {
        const r = n.getBoundingClientRect();
        return [n.tagName, r.x, r.y, r.width, r.height].join(' ');
    }));

/** 「[Opus 5.6] A finger on a phone, a mouse on a desktop.」 */
const press = (at: Locator, finger: boolean) => finger ? at.tap({ force: true }) : at.click({ force: true });

const selenium = async (page: Page, finger: boolean) => {
    await page.goto('/');
    const el = page.locator('[data-element-id="field-specimen"]');
    await press(el, finger);
    await expect(el).not.toHaveClass(/morphing/);
    await expect(el).toHaveAttribute('data-form', 'window');
    // 「[Opus 5.6] The mouse comes off the tray, as in tray-yields-mouse: the dots grown for the press that opened it go back to rest.」
    if (!finger) {
        const w = (await el.boundingBox())!;
        await page.mouse.move(w.x + w.width / 2, w.y + 8, { steps: 6 });
        await expect.poll(() => page.locator('.dot').first().evaluate((d) => d.getBoundingClientRect().width)).toBeLessThan(11);
    }
    await page.waitForTimeout(300);
};

test.describe('Tim: a field that is wrong', () => {
    test('Send turns the field red, writes nothing, and moves nothing', async ({ page, hasTouch }) => {
        await selenium(page, hasTouch);
        const before = await boxes(page, '[data-element-id="field-specimen"]');
        await press(page.locator('[data-press="selenium-send"]'), hasTouch);
        await expect(page.locator('[data-field="selenium-email"] input')).toHaveCSS('border-top-color', RED);
        const said = (await page.locator('[data-press-said="selenium-send"]').boundingBox())!;
        expect(said.width).toBeLessThanOrEqual(1);
        expect(await boxes(page, '[data-element-id="field-specimen"]')).toEqual(before);
    });
});

test.describe('Spike: a field a host drew', () => {
    // 「[Opus 5.6] A border whose colour is a variable's says no colour when it is asked: put back by its colour, it had none.」
    test('its border, a variable\'s, is its own again once it is right', async ({ page, hasTouch }) => {
        await selenium(page, hasTouch);
        const input = page.locator('[data-field="selenium-email"] input');
        await input.evaluate((el) => { el.style.cssText = '--line: rgb(0, 0, 255); border: 2px solid var(--line) !important; min-height: 44px'; });
        await press(page.locator('[data-press="selenium-send"]'), hasTouch);
        await expect(input).toHaveCSS('border-top-color', RED);
        await input.evaluate((el) => { el.style.width = '120px'; });
        await input.fill('tim@example.com');
        await press(page.locator('[data-press="selenium-send"]'), hasTouch);
        await expect(input).toHaveCSS('border-top-color', 'rgb(0, 0, 255)');
        await expect(input).toHaveCSS('border-left-width', '2px');
        await expect(input).toHaveCSS('width', '120px');
    });
});

test.describe('Spike: what is said over the page takes no room', () => {
    test('held Invite says why, on the screen, and moves nothing', async ({ page, hasTouch }) => {
        await selenium(page, hasTouch);
        const before = await boxes(page, '[data-element-id="field-specimen"]');
        await press(page.locator('[data-press="selenium-invite"]'), hasTouch);
        const said = page.locator('[data-press-said="selenium-invite"]');
        await expect(said).toBeInViewport({ ratio: 1 });
        expect(await boxes(page, '[data-element-id="field-specimen"]')).toEqual(before);
        // 「[Opus 5.6] It never lies on the press that said it, and pressed it goes, and presses nothing under it.」
        const [line, invite] = [(await said.boundingBox())!, (await page.locator('[data-press="selenium-invite"]').boundingBox())!];
        expect(line.y >= invite.y + invite.height || line.y + line.height <= invite.y).toBe(true);
        await press(said, hasTouch);
        await expect(said).toHaveCount(0);
        await expect(page.locator('[data-press-said]')).toHaveCount(0);
    });

    // 「[Opus 5.6] CodeRabbit on #143: by keyboard, a held press only said it again.」
    test('by keyboard, Escape on the press takes the line and nothing else; the next one is the page\'s', async ({ page, hasTouch }) => {
        await selenium(page, hasTouch);
        const [invite, said] = [page.locator('[data-press="selenium-invite"]'), page.locator('[data-press-said="selenium-invite"]')];
        await page.evaluate(() => {
            const w = window as unknown as { escapes: number };
            w.escapes = 0;
            document.addEventListener('keydown', (e) => { if (e.key === 'Escape') w.escapes++; });
        });
        const escapes = () => page.evaluate(() => (window as unknown as { escapes: number }).escapes);
        await invite.focus();
        await page.keyboard.press('Enter');
        await expect(said).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(said).toHaveCount(0);
        await expect(invite).toBeFocused();
        expect(await escapes()).toBe(0);
        await page.keyboard.press('Escape');
        expect(await escapes()).toBe(1);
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

test.describe('Spike: what is said goes with what held it', () => {
    test('its window taken out from under it, it follows the page no longer, before anything scrolls', async ({ page, hasTouch }) => {
        await page.addInitScript(() => {
            const on = new Set<unknown>();
            (window as unknown as { on: Set<unknown> }).on = on;
            for (const target of [document, window] as EventTarget[]) {
                const { addEventListener: add, removeEventListener: remove } = target;
                target.addEventListener = (type: string, heard: never, how: never) => { if (type === 'scroll' || type === 'resize') on.add(heard); add.call(target, type, heard, how); };
                target.removeEventListener = (type: string, heard: never, how: never) => { on.delete(heard); remove.call(target, type, heard, how); };
            }
        });
        const listening = () => page.evaluate(() => (window as unknown as { on: Set<unknown> }).on.size);
        await selenium(page, hasTouch);
        const before = await listening();
        await press(page.locator('[data-press="selenium-invite"]'), hasTouch);
        await expect(page.locator('[data-press-said="selenium-invite"]')).toBeVisible();
        expect(await listening()).toBe(before + 1);
        await page.locator('[data-press="selenium-invite"]').evaluate((el) => el.parentElement!.remove());
        await expect.poll(listening).toBe(before);
    });
});

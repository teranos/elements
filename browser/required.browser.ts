/**
 * 「[Opus 5.6] A field that is required, in a real browser: Technetium, a surface with A2UI's @checks on its field and its press.」
 *
 * "a field can't say by itself that it's empty or wrong"
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — left empty it says so, filled it does not, and the press tells the host」
 * 「[Opus 5.6] - Spike: Edge cases — a held press sends nothing; a check not answered is said in place」
 * 「[Opus 5.6] - Jenny: Complex scenarios — left by pressing something under it, that press still lands」
 */

import { test, expect, type Locator, type Page } from '@playwright/test';

const touching = (): boolean => !!test.info().project.use.hasTouch;
// 「[Opus 5.6] Forced: Playwright waits for what is aria-disabled to be enabled, and a held press is there to be pressed.」
const hit = (target: Locator): Promise<void> => (touching() ? target.tap({ force: true }) : target.click({ force: true }));

function technetium(page: Page) {
    const surface = page.locator('[data-surface="technetium-name"]');
    return {
        input: surface.locator('input'),
        wrong: surface.locator('[data-field-wrong]'),
        send: surface.locator('[data-press]'),
        why: surface.locator('[data-press-said]'),
        told: page.locator('[data-required-told]'),
    };
}

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await technetium(page).input.scrollIntoViewIfNeeded();
});

test.describe('Tim: a name that is needed', () => {
    test('quiet at first, said once left empty, gone once typed, and told to the host', async ({ page }) => {
        const { input, wrong, send, told } = technetium(page);
        await expect(wrong).toHaveCount(0);
        await expect(send).toHaveAttribute('aria-disabled', 'true');
        await hit(input);
        await input.blur();
        await expect(wrong).toHaveText('A name is needed');
        await input.pressSequentially('T');
        await expect(wrong).toHaveCount(0);
        await expect(send).toHaveAttribute('aria-disabled', 'false');
        await input.pressSequentially('im');
        await hit(send);
        await expect(told).toHaveText('told: {"name":"Tim"}');
        await input.fill('');
        await expect(wrong).toHaveText('A name is needed');
        await expect(send).toHaveAttribute('aria-disabled', 'true');
    });
});

test.describe('Spike: held, readable, and not answered', () => {
    test('a held press tells the host nothing and says why', async ({ page }) => {
        const { send, why, told, wrong } = technetium(page);
        await hit(send);
        await expect(why).toHaveText('A name is needed');
        await expect(wrong).toHaveCount(0);
        await expect(told).toHaveText('told: nothing yet');
    });

    test('a check that is not answered yet is said in place, with no field', async ({ page }) => {
        const mail = page.locator('[data-surface="technetium-mail"]');
        await expect(mail).toHaveText('TextField with a check of email is not drawn yet');
        await expect(mail.locator('input')).toHaveCount(0);
    });
});

test.describe('Jenny: left by pressing what stands under it', () => {
    test('the press lands though the field has something to say, and the field says it', async ({ page }) => {
        const { input, wrong, send, why } = technetium(page);
        await hit(input);
        // 「[Opus 5.6] By its top edge: what the field says pushes the press down by more than this.」
        const at = { position: { x: 20, y: 4 }, force: true };
        await (touching() ? send.tap(at) : send.click({ ...at, delay: 100 }));
        await expect(why).toHaveText('A name is needed');
        await expect(wrong).toHaveText('A name is needed');
    });
});

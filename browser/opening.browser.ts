// 「[Opus 5.5] How long an element took to open, said by the element, in a real browser.」
// "How could I prove that it's taking x amount of time before I even get to see the chat transcript?"

import { test, expect, type Page } from '@playwright/test';
import type { Opening } from '../content/opening';

const YTTRIUM = '[data-element-id="late-specimen"]';
const GERMANIUM = '[data-element-id="germanium-button"]';

const touching = (): boolean => !!test.info().project.use.hasTouch;

/** Presses the element open, and answers with the record it said of that opening. */
async function opened(page: Page, selector: string): Promise<Opening> {
    const element = page.locator(selector);
    const id = await element.getAttribute('data-element-id');
    // 「[Opus 5.5] This element's record: others the page opens on their own may say theirs meanwhile.」
    const said = page.waitForEvent('console', {
        predicate: (message) => message.text().startsWith('[Opened] {') && (JSON.parse(message.text().slice('[Opened] '.length)) as Opening).id === id,
    });
    if (touching()) await element.tap();
    else await element.click();
    return JSON.parse((await said).text().slice('[Opened] '.length)) as Opening;
}

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.locator(YTTRIUM).waitFor();
});

test('Tim: an opening is said once its body shows what it was opened for, morph first', async ({ page }) => {
    const opening = await opened(page, GERMANIUM);

    expect(opening.id).toBe('germanium-button');
    expect(opening.steps[0]!.what).toBe('morph');
    // 「[Opus 5.5] The opening morph is 450ms: no opening is said before it has committed.」
    expect(opening.steps[0]!.toMs).toBeGreaterThanOrEqual(400);
    expect(opening.tookMs).toBeGreaterThanOrEqual(opening.steps[0]!.toMs);
    expect(opening.over).toBe(false);
    await expect(page.locator(GERMANIUM)).toHaveAttribute('data-opened', String(opening.tookMs));
});

test('Jenny: what the element waits on is a step, and the opening lasts until it arrives', async ({ page }) => {
    const opening = await opened(page, YTTRIUM);

    const list = opening.steps.find((step) => step.what === 'the list')!;
    expect(list).toBeDefined();
    // 「[Opus 5.5] Asked while the body was measured, before the morph, and there 100ms later.」
    expect(list.toMs - list.fromMs).toBeGreaterThanOrEqual(90);
    expect(opening.tookMs).toBeGreaterThanOrEqual(list.toMs);
});

test('Spike: an element opened again is said again, an opening of its own', async ({ page }) => {
    const first = await opened(page, YTTRIUM);
    // 「[Opus 5.5] Settled first: on a phone its list has it become a panel after it opened, and a minimize」
    // 「[Opus 5.5] during that morph loses its body (its own issue; this test is of a second opening).」
    const settled = () => page.locator(YTTRIUM).evaluate((el) => !el.classList.contains('morphing') && (el as HTMLElement).dataset.form !== 'dot');
    await expect.poll(settled).toBe(true);
    await page.waitForTimeout(600);
    await expect.poll(settled).toBe(true);
    // 「[Opus 5.5] Back to the tray, and opened again.」
    await page.locator(YTTRIUM).getByRole('button', { name: 'Minimize' }).evaluate((press) => (press as HTMLElement).click());
    await expect.poll(() => page.locator(YTTRIUM).evaluate((el) => (el as HTMLElement).dataset.form)).toBe('dot');
    const again = await opened(page, YTTRIUM);

    expect(again.at > first.at).toBe(true);
    expect(again.tookMs).toBeGreaterThanOrEqual(again.steps[0]!.toMs);
});

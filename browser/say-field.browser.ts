/**
 * 「[Opus 5.5] A chat's field is the Claude app's composer, in a real browser.」
 *
 * "making the inputfield take up the entire bottom of the screen for chat elements like claude or pi" (#40). "This i
 * 「[Opus 5.5] want", "I want this only", "LOOK AT THIS THE SHAPE": one pill as wide as the body, the + at its start, what is typed,」
 * 「[Opus 5.5] the → at its end, on one line; the row stays at the bottom of the element while what was said scrolls above it, and」
 * 「[Opus 5.5] on a phone the home bar's strip is the page's, under the pill.」
 *
 * Personas:
 * 「[Opus 5.5] - Tim: Happy path — Xenon's pill is as wide as the body: the +, the words, the → on one line, its presses round」
 * - Spike: Edge cases — what the host put beside it is above it, not squeezing it
 * 「[Opus 5.5] - Jenny: Complex scenarios — scrolled up, over the home bar, the field drawn again or taken away」
 */

import { test, expect, type Page } from '@playwright/test';

const XENON = '[data-element-id="chat-specimen"]';
// 「[Opus 5.5] The Claude app's composer (content/say.ts); literals here, as the page's test cannot import the package.」
const SAY_PRESS = 36;
const SAY_INSET = 4;

async function open(page: Page) {
    const xenon = page.locator(XENON);
    await xenon.click();
    await expect(xenon).not.toHaveAttribute('data-form', 'dot');
    await expect.poll(() => xenon.evaluate((el) => el.classList.contains('morphing'))).toBe(false);
    return xenon;
}

const boxOf = (page: Page, selector: string) => page.locator(selector).evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
});

/** The body's inside: where its content can be, and how far down it is seen. */
const insideOf = (page: Page) => page.locator(`${XENON} [data-scroller="body"]`).evaluate((body) => {
    const r = body.getBoundingClientRect();
    const s = getComputedStyle(body);
    return {
        left: r.left + parseFloat(s.paddingLeft),
        right: r.right - parseFloat(s.paddingRight),
        bottom: r.top + body.clientHeight,
    };
});

const PILL = `${XENON} [data-say-box]`;

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.locator(XENON).waitFor();
});

test.describe('Tim: the pill', () => {
    test('is as wide as the body', async ({ page }) => {
        await open(page);
        const pill = await boxOf(page, PILL);
        const inside = await insideOf(page);

        expect(pill.left).toBeCloseTo(inside.left, 0);
        expect(pill.right).toBeCloseTo(inside.right, 0);
    });

    // "The pills should be above, and outside of inputfield area": the input field is one line, the + first, the words,
    // 「[Opus 5.5] the → last; its pills in a strip of their own above it, each its words on one line, the strip dragged sideways:」
    // "normally you're able to drag pills sideways in most applications".
    test('one line: the + at its start, the words, the → at its end; its pills above it, outside it, one line; its presses round, SAY_INSET in', async ({ page }) => {
        await open(page);
        await page.locator(`${XENON} [data-say]`).focus();
        const at = await page.locator(PILL).evaluate((pill) => {
            const box = (b: Element) => b.getBoundingClientRect();
            // 「[Opus 5.5] How many lines its words are on: the tops of its text's boxes.」
            const lines = (node: Element) => {
                const range = document.createRange();
                range.selectNodeContents(node);
                return new Set(Array.from(range.getClientRects()).map((r) => Math.round(r.top))).size;
            };
            const [attach, send] = Array.from(pill.querySelectorAll(':scope [data-say-press]'));
            const field = pill.querySelector('[data-say]')!;
            const strip = pill.previousElementSibling as HTMLElement;
            const pills = Array.from(strip.querySelectorAll('[data-form="pill"]'));
            const s = getComputedStyle(pill);
            return {
                form: (pill as HTMLElement).dataset.form,
                inside: pill.querySelectorAll('[data-form="pill"]').length,
                pill: box(pill), attach: box(attach!), send: box(send!), field: box(field), strip: box(strip),
                pills: pills.map((p) => ({ box: box(p), lines: lines(p.querySelector('[data-pill-label]')!) })),
                round: getComputedStyle(attach!).borderTopLeftRadius,
                // 「[Opus 5.5] A host may draw the input field an outline: the presses stand SAY_INSET in from inside it.」
                edge: { left: parseFloat(s.borderLeftWidth), right: parseFloat(s.borderRightWidth), bottom: parseFloat(s.borderBottomWidth) },
            };
        });

        expect(at.form).toBe('inputfield');
        expect(at.inside).toBe(0);
        const middle = (r: { top: number; bottom: number }) => (r.top + r.bottom) / 2;
        expect(middle(at.field)).toBeCloseTo(middle(at.attach), 0);
        expect(middle(at.send)).toBeCloseTo(middle(at.attach), 0);
        expect(at.attach.right).toBeLessThanOrEqual(at.field.left);
        expect(at.field.right).toBeLessThanOrEqual(at.send.left);
        expect(at.strip.bottom).toBeLessThanOrEqual(at.pill.top + 1);
        // 「[Fable 5.2] What waits to be said, what two agents said, two pull requests, the model and effort, the repositories.」
        expect(at.pills.length).toBe(7);
        for (let i = 1; i < at.pills.length; i++) {
            expect(middle(at.pills[i]!.box)).toBeCloseTo(middle(at.pills[0]!.box), 0);
            expect(at.pills[i - 1]!.box.right).toBeLessThanOrEqual(at.pills[i]!.box.left);
        }
        for (const pill of at.pills) expect(pill.lines).toBe(1);
        expect(at.attach.width).toBeCloseTo(SAY_PRESS, 0);
        expect(at.attach.height).toBeCloseTo(SAY_PRESS, 0);
        expect(at.round).toBe('50%');
        expect(at.attach.left - at.pill.left - at.edge.left).toBeCloseTo(SAY_INSET, 0);
        expect(at.pill.right - at.send.right - at.edge.right).toBeCloseTo(SAY_INSET, 0);
        expect(at.pill.bottom - at.send.bottom - at.edge.bottom).toBeCloseTo(SAY_INSET, 0);
    });

    test('pills more than the strip holds: it is dragged sideways to the last', async ({ page }, info) => {
        test.skip(info.project.name !== 'phone', 'a finger drags it');
        await open(page);
        await page.locator(`${XENON} [data-say]`).focus();
        const strip = page.locator(`${XENON} [data-say-pills]`);
        // 「[Opus 5.5] A strip narrower than its pills, as a small phone's is.」
        await strip.evaluate((s) => { s.style.setProperty('flex', '0 0 200px', 'important'); s.style.setProperty('width', '200px', 'important'); });
        const wide = await strip.evaluate((s) => ({ scroll: s.scrollWidth, client: s.clientWidth }));
        expect(wide.scroll).toBeGreaterThan(wide.client);
        const last = page.locator(`${XENON} [data-choices="xenon-repositories"]`);
        const seen = () => last.evaluate((p) => { const r = p.getBoundingClientRect(); const s = p.parentElement!.getBoundingClientRect(); return r.right <= s.right + 1; });
        expect(await seen()).toBe(false);
        // 「[Opus 5.5] A finger drags it: the strip scrolls as the platform scrolls it.」
        const b = (await strip.boundingBox())!;
        const y = Math.round(b.y + b.height / 2);
        const cdp = await page.context().newCDPSession(page);
        // 「[Fable 5.2] Seven pills are wider than one drag across a strip this narrow reaches: a finger drags it again.」
        // 「[Opus 5.5] On a busy CI runner a drag can carry the strip less far than here: the finger drags it again until the last is seen.」
        for (let drag = 0; drag < 20 && !(await seen()); drag++) {
            const from = Math.round(b.x + b.width - 10);
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from, y }] });
            for (let x = from - 10; x >= b.x - 200; x -= 10) {
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: Math.max(1, x), y }] });
            }
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            await page.waitForTimeout(400);
        }
        await expect.poll(seen).toBe(true);
        expect(await page.evaluate(() => document.activeElement?.hasAttribute('data-say') ?? false)).toBe(true);
    });

    // "Make pill side scrolling work on mobile, it's not doing it for me"
    // 「[Opus 5.6] iOS turns a scroller off for the finger when it has pointer-events: none, whatever its children say (WebKit,」
    // 「[Opus 5.6] RenderLayerBacking::updateAfterDescendants). Emulated, it still scrolled from a pill, so what is asked is the strip itself.」
    test('the strip takes the finger itself, on a pill and between two', async ({ page }) => {
        await open(page);
        const strip = page.locator(`${XENON} [data-say-pills]`);
        await expect(strip).toHaveCSS('pointer-events', 'auto');
        const between = await strip.evaluate((s) => {
            const [first, second] = Array.from(s.children, (pill) => pill.getBoundingClientRect()).filter((pill) => pill.width > 0);
            return document.elementFromPoint((first!.right + second!.left) / 2, (first!.top + first!.bottom) / 2) === s;
        });
        expect(between).toBe(true);
    });
});

// 「[Opus 5.5] The choices are one element in Pill Form, in the input field. "I want inputfield to still be there": pressed, it is」
// 「[Opus 5.5] across its row, the words still above it. "it taking focus should let kb stay in place": the field keeps the focus.」
// "Still it feels like you could put three times as much information in there": the row wraps, so a strip of pills that
// 「[Opus 5.5] shows none was a line of its own and a gap above the pill.」
test.describe('Spike: a strip with no pill seen', () => {
    test('takes no room: the pill is where it would be without it; a pill shown, the strip is back above it', async ({ page }) => {
        await open(page);
        const strip = page.locator(`${XENON} [data-say-pills]`);
        const pillTop = () => boxOf(page, PILL).then((b) => b.top);
        await strip.evaluate((s) => { for (const c of Array.from(s.children) as HTMLElement[]) c.hidden = true; });
        await expect.poll(() => strip.evaluate((s) => getComputedStyle(s).display)).toBe('none');
        const without = await pillTop();
        await strip.evaluate((s) => s.remove());
        expect(await pillTop()).toBeCloseTo(without, 0);
    });

    test('a pill shown again: the strip is back above the pill', async ({ page }) => {
        await open(page);
        const strip = page.locator(`${XENON} [data-say-pills]`);
        await strip.evaluate((s) => { for (const c of Array.from(s.children) as HTMLElement[]) c.hidden = true; });
        await expect.poll(() => strip.evaluate((s) => getComputedStyle(s).display)).toBe('none');
        await strip.evaluate((s) => { (s.firstElementChild as HTMLElement).hidden = false; });
        await expect.poll(() => strip.evaluate((s) => getComputedStyle(s).display)).toBe('flex');
        const at = await strip.evaluate((s) => ({ strip: s.getBoundingClientRect().bottom, pill: s.nextElementSibling!.getBoundingClientRect().top }));
        expect(at.strip).toBeLessThanOrEqual(at.pill + 1);
    });
});

test.describe('Spike: its choices', () => {
    const CHOICES = `${XENON} [data-choices="xenon-choices"]`;
    const REPOSITORIES = `${XENON} [data-choices="xenon-repositories"]`;

    test('are gone while nothing is being said', async ({ page }) => {
        await open(page);
        await expect(page.locator(CHOICES)).toBeHidden();
    });

    test('pressed, the same element across its row, the field still there and still focused; an option taken, a pill again', async ({ page }) => {
        await open(page);
        const field = page.locator(`${XENON} [data-say]`);
        await field.focus();
        const node = await page.locator(CHOICES).elementHandle();
        const focused = () => page.evaluate(() => document.activeElement?.hasAttribute('data-say') ?? false);

        await page.locator(CHOICES).click();
        await expect(page.locator(CHOICES)).toHaveAttribute('data-form', 'pillOpen');
        await expect.poll(() => page.locator(CHOICES).evaluate((el) => el.dataset.pillMoving === undefined)).toBe(true);
        expect(await focused()).toBe(true);
        await expect(field).toBeVisible();
        // 「[Opus 5.5] Across the strip above the input field, the field under it.」
        const strip = await boxOf(page, `${XENON} [data-say-pills]`);
        const open_ = await boxOf(page, CHOICES);
        expect(open_.left).toBeCloseTo(strip.left, 0);
        expect(open_.right).toBeCloseTo(strip.right, 0);
        expect(open_.bottom).toBeLessThanOrEqual((await boxOf(page, `${XENON} [data-say]`)).top);

        await page.locator(CHOICES).getByRole('button', { name: 'max' }).click();
        await expect(page.locator(CHOICES)).toHaveAttribute('data-form', 'pill');
        await expect.poll(() => page.locator(CHOICES).evaluate((el) => el.dataset.pillMoving === undefined)).toBe(true);
        await expect(page.locator(CHOICES)).toHaveText('Opus 5.5 · max');
        expect(await focused()).toBe(true);
        // 「[Opus 5.5] Seen in xenon: let go, the pills squeezed, their words on two lines.」
        const lines = await page.locator(`${XENON} [data-say-pills]`).evaluate((strip) => Array.from(strip.querySelectorAll('[data-pill-label]')).map((label) => {
            const range = document.createRange();
            range.selectNodeContents(label);
            return new Set(Array.from(range.getClientRects()).map((r) => Math.round(r.top))).size;
        }));
        expect(lines).toEqual([1, 1, 1, 1, 1, 1, 1]);
        // 「[Opus 5.5] One element all the way (Element Axioma).」
        expect(await node!.evaluate((el) => el === document.querySelector('[data-choices="xenon-choices"]'))).toBe(true);
    });

    // "add another inputfieldpillmenu for attached repositories": any of them; it stays open for the next.
    test('the attached repositories: one taken is attached, it stays open; let go, it says what is attached', async ({ page }) => {
        await open(page);
        await page.locator(`${XENON} [data-say]`).focus();
        const pill = page.locator(REPOSITORIES);
        await expect(pill).toHaveText('QNTX · elements');
        await pill.click();
        await expect.poll(() => pill.evaluate((el) => el.dataset.form === 'pillOpen' && el.dataset.pillMoving === undefined)).toBe(true);
        await pill.getByRole('button', { name: 'ground' }).click();
        await expect(pill).toHaveAttribute('data-form', 'pillOpen');
        await expect(pill.getByRole('button', { name: 'ground' })).toHaveAttribute('aria-pressed', 'true');

        await page.keyboard.press('Escape');
        await expect.poll(() => pill.evaluate((el) => el.dataset.form === 'pill' && el.dataset.pillMoving === undefined)).toBe(true);
        await expect(pill).toHaveText('QNTX +2');
        expect(await page.evaluate(() => document.activeElement?.hasAttribute('data-say') ?? false)).toBe(true);
    });
});

test.describe('Jenny: scrolled up to the start', () => {
    test('the row is still at the bottom', async ({ page }) => {
        await open(page);
        await page.locator(`${XENON} [data-scroller="body"]`).evaluate((s) => { s.scrollTop = 0; });
        await page.waitForTimeout(100);
        const pill = await boxOf(page, PILL);
        const inside = await insideOf(page);

        expect(pill.bottom).toBeLessThanOrEqual(inside.bottom + 1);
        expect(pill.bottom).toBeGreaterThan(inside.bottom - 80);
    });
});

// "It's static and doesn't allow anything to move behind it, like you see in all other chat apps": the conversation
// scrolls under the field's row and is seen there, around the pill; only the pill itself covers what is under it.
test.describe('Jenny: what was said moves behind the field', () => {
    /** What the page shows at each point of the field's row that no pill of it covers: the topmost element there. */
    const seenThroughRow = (page: Page) => page.locator(`${XENON} [data-say]`).evaluate((field) => {
        const box = field.closest('[data-say-box]')!;
        const row = box.parentElement!;
        const r = row.getBoundingClientRect();
        const covering = Array.from(row.querySelectorAll<HTMLElement>('[data-say-box], [data-form="pill"]')).filter(p => !p.hidden);
        const seen: string[] = [];
        for (let y = Math.ceil(r.top) + 1; y < r.bottom - 1; y += 3) {
            for (let x = Math.ceil(r.left) + 1; x < r.right - 1; x += 7) {
                // 「[Fable 5.2] A point on a pill's very edge is the pill's: WebKit gives it the pill, whose left is a fraction past it.」
                if (covering.some(p => { const b = p.getBoundingClientRect(); return x >= b.left - 1 && x <= b.right + 1 && y >= b.top - 1 && y <= b.bottom + 1; })) continue;
                // 「[Opus 5.6] The strip takes the finger that drags its pills, and paints nothing: what is seen there is what is under it.」
                const at = document.elementsFromPoint(x, y).find((el) => !el.matches('[data-say-pills]'));
                // 「[Opus 5.5] A line itself, one of the conversation's: not the scroller or the log that hold them all.」
                const line = !!at && at.closest('[data-said]') !== null && at.closest('.content') !== null;
                if (at) seen.push(line ? 'line' : (row.contains(at) || at === row ? 'row' : 'other'));
            }
        }
        return seen;
    });

    test('scrolled up, a line of the conversation is seen in the field\'s row, around the pill', async ({ page }) => {
        await open(page);
        // 「[Opus 5.5] Halfway between the start and the end: the scroller's own range, not its height.」
        const at = await page.locator(`${XENON} [data-scroller="body"]`).evaluate((s) => { s.scrollTop = (s.scrollHeight - s.clientHeight) / 2; return [s.scrollTop, s.scrollHeight - s.clientHeight]; });
        expect(at[0]).toBeGreaterThan(0);
        expect(at[0]).toBeLessThan(at[1] - 1);
        await page.waitForTimeout(100);
        const seen = await seenThroughRow(page);

        expect(seen.length).toBeGreaterThan(0);
        expect(seen).toContain('line');
        expect(seen).not.toContain('row');
        // 「[Opus 5.5] Seen, not only reached: the row and its strip paint nothing over the lines under them.」
        const painted = await page.locator(PILL).evaluate((pill) => {
            const row = pill.parentElement!;
            const strip = row.querySelector<HTMLElement>('[data-say-pills]');
            return [row, strip].filter(Boolean).map(el => getComputedStyle(el!).backgroundColor);
        });
        for (const colour of painted) expect(colour).toBe('rgba(0, 0, 0, 0)');
    });

    // 「[Opus 5.5] CodeRabbit on #118: a field with no presses, straight in the body, is pinned itself, and is still pressed.」
    test('a field with no presses, straight in the body, still takes a finger', async ({ page }) => {
        await open(page);
        const hit = await page.locator(XENON).evaluate(async (element) => {
            const body = element.querySelector<HTMLElement>('[data-scroller="body"]')!;
            const old = element.querySelector<HTMLElement>('[data-say]')!;
            (old.closest('[data-say-box]')?.parentElement ?? old.parentElement!).remove();
            const field = document.createElement('textarea');
            field.dataset.say = '';
            body.appendChild(field);
            await new Promise(resolve => setTimeout(resolve, 100));
            const b = field.getBoundingClientRect();
            return { pinned: field.dataset.sayPinned !== undefined, at: document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) === field };
        });

        expect(hit.pinned).toBe(true);
        expect(hit.at).toBe(true);
    });

    test('the pill covers what is under it: its words are the pill\'s, not the conversation\'s', async ({ page }) => {
        await open(page);
        // 「[Opus 5.5] Halfway between the start and the end: the scroller's own range, not its height.」
        const at = await page.locator(`${XENON} [data-scroller="body"]`).evaluate((s) => { s.scrollTop = (s.scrollHeight - s.clientHeight) / 2; return [s.scrollTop, s.scrollHeight - s.clientHeight]; });
        expect(at[0]).toBeGreaterThan(0);
        expect(at[0]).toBeLessThan(at[1] - 1);
        await page.waitForTimeout(100);
        const under = await page.locator(PILL).evaluate((pill) => {
            const b = pill.getBoundingClientRect();
            // 「[Opus 5.5] The tray is above every element (its own z-index), and it is not what was said: on an iPhone 15's」
            // 「[Opus 5.5] screen its row stands over the pill's lower half. What is asked is the pill against the conversation.」
            const at = document.elementsFromPoint(b.left + b.width / 2, b.top + b.height / 2).find((el) => !el.closest('.tray'));
            return !!at && pill.contains(at);
        });

        expect(under).toBe(true);
        // 「[Opus 5.5] Covered, not only reached: the pill and the pills of its strip paint a surface of their own.」
        const surfaces = await page.locator(PILL).evaluate((pill) => {
            const strip = pill.parentElement!.querySelector<HTMLElement>('[data-say-pills]');
            const pills = strip ? Array.from(strip.querySelectorAll<HTMLElement>(':scope > [data-form="pill"]')).filter(p => !p.hidden) : [];
            return [pill, ...pills].map(el => getComputedStyle(el).backgroundColor);
        });
        expect(surfaces.length).toBeGreaterThan(1);
        for (const colour of surfaces) expect(colour).not.toBe('rgba(0, 0, 0, 0)');
    });

    test('scrolled to the end, the last line is above the pill, read whole', async ({ page }) => {
        await open(page);
        await page.locator(`${XENON} [data-scroller="body"]`).evaluate((s) => { s.scrollTop = s.scrollHeight; });
        await page.waitForTimeout(100);
        const last = await page.locator(`${XENON} .content > div:last-child`).evaluate((line) => line.getBoundingClientRect().bottom);
        const row = await page.locator(PILL).evaluate((pill) => pill.parentElement!.getBoundingClientRect().top);

        expect(last).toBeLessThanOrEqual(row + 1);
    });
});

// 「[Opus 5.5] Gemini's, ChatGPT's, Manus's and Claude's composers float above the home bar: the strip under it is the page's.」
test.describe('Jenny: over the home bar', () => {
    test('the pill stands above the home bar\'s strip', async ({ page }, info) => {
        test.skip(info.project.name !== 'phone', 'a home bar is a phone\'s');
        await page.evaluate(() => document.documentElement.style.setProperty('--elements-safe-area-bottom', '34px'));
        await open(page);
        const pill = await boxOf(page, PILL);
        const screen = await page.evaluate(() => window.innerHeight);

        expect(pill.bottom).toBeLessThanOrEqual(screen - 34 + 1);
        expect(pill.bottom).toBeGreaterThan(screen - 34 - 16);
    });
});

// 「[Opus 5.5] Qodo on #114: the field a host draws in place of the first (a harness tab pressed), the field taken away. The」
// 「[Opus 5.5] element is held to the field it has now.」
test.describe('Jenny: the field changes while the panel is open', () => {
    test('a field drawn in place of the first stands above the bar', async ({ page }, info) => {
        test.skip(info.project.name !== 'phone', 'a home bar is a phone\'s');
        await page.evaluate(() => document.documentElement.style.setProperty('--elements-safe-area-bottom', '34px'));
        await open(page);
        await page.locator(XENON).evaluate((element) => {
            const old = element.querySelector<HTMLElement>('[data-say]')!;
            const row = old.closest('[data-say-box]')?.parentElement ?? old.parentElement!;
            const next = document.createElement('div');
            const field = document.createElement('textarea');
            field.dataset.say = '';
            next.appendChild(field);
            row.replaceWith(next);
        });
        await page.waitForTimeout(100);
        const field = await boxOf(page, `${XENON} [data-say]`);
        const screen = await page.evaluate(() => window.innerHeight);

        expect(field.bottom).toBeLessThanOrEqual(screen - 34 + 1);
    });

    test('with the field taken away, the body has its own padding back', async ({ page }, info) => {
        test.skip(info.project.name !== 'phone', 'a home bar is a phone\'s');
        await page.evaluate(() => document.documentElement.style.setProperty('--elements-safe-area-bottom', '34px'));
        await open(page);
        const kept = await page.locator(XENON).evaluate(async (element) => {
            const field = element.querySelector<HTMLElement>('[data-say]')!;
            (field.closest('[data-say-box]')?.parentElement ?? field.parentElement!).remove();
            await new Promise((resolve) => setTimeout(resolve, 100));
            const body = element.querySelector<HTMLElement>(':scope > [data-scroller="body"]')!;
            return { panel: parseFloat(getComputedStyle(element).paddingBottom), body: parseFloat(getComputedStyle(body).paddingBottom) };
        });

        expect(kept.panel).toBeCloseTo(34, 0);
        // 「[Opus 5.5] Qodo on #114: "Content loses spacing after chat removal".」
        expect(kept.body).toBeCloseTo(8, 0);
    });
});

// 「[Opus 5.5] CodeRabbit on #115: "Preserve focus when pills trigger field wrapping." Moved in the page, a field that has the focus」
// 「[Opus 5.5] loses it in a real browser; wrapped in its input field, it keeps it, and where the caret was.」
test.describe('Spike: a field that has the focus when its pills are given', () => {
    test('keeps the focus and the caret when it is wrapped', async ({ page }) => {
        const kept = await page.evaluate(async () => {
            const { declareSay, renderContent } = await import('/package.js' as string);
            // 「[Opus 5.5] As QNTX-Web's Node Agent does: the field is put in, focused, and declared after.」
            const field = document.createElement('textarea');
            field.value = 'half a sentence';
            const element = document.createElement('div');
            element.dataset.elementId = 'focus-specimen';
            document.body.appendChild(element);
            renderContent(element, { id: 'focus-specimen', title: 'Focus', renderContent: () => field }, 'Test');
            field.focus();
            field.setSelectionRange(4, 6);
            declareSay(field, { pills: [document.createElement('div')] });
            await new Promise((resolve) => setTimeout(resolve, 50));
            return { wrapped: field.parentElement?.dataset.sayBox === '', focused: document.activeElement === field, at: [field.selectionStart, field.selectionEnd] };
        });
        expect(kept).toEqual({ wrapped: true, focused: true, at: [4, 6] });
    });
});


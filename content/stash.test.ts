/**
 * 「[Opus 5.5] Where a scrolled box stood, kept across the stash (content/stash.ts).」
 *
 * 「[Opus 5.5] The test DOMs have no layout: a box here is given its sizes, and scrolls within them as a」
 * 「[Opus 5.5] browser's does, clamped. A ResizeObserver here is one the test makes grow. What a real browser」
 * 「[Opus 5.5] does is browser/minimized.browser.ts's and browser/returned.browser.ts's.」
 *
 * 「[Opus 5.5] Personas:」
 * 「[Opus 5.5] - Tim: Happy path — a box read to its middle stands there again, and nothing is left watching it」
 * 「[Opus 5.5] - Spike: Edge cases — a strip that scrolls only sideways stands where it was and is let go of」
 * 「[Opus 5.5] - Jenny: Complex scenarios — a box put back twice: the older putting back writes nothing over the newer;」
 *   「[Opus 5.5] laid out again before it could scroll, it still gets to where it was read to」
 *   「[Opus 5.6] laid out again once it can scroll and before it was put back, it still gets there」
 */

import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import { stashContent, restoreContent, keepingScroll } from './stash';

interface Sizes { scrollHeight: number; clientHeight: number; scrollWidth: number; clientWidth: number }

/** A box that scrolls within the sizes it is given, as a browser clamps it. */
function scrollBox(sizes: Sizes): HTMLElement & { sizes: Sizes } {
    const box = document.createElement('div') as HTMLElement & { sizes: Sizes };
    box.sizes = sizes;
    let top = 0;
    let left = 0;
    const clamp = (at: number, whole: number, seen: number) => Math.max(0, Math.min(at, whole - seen));
    Object.defineProperties(box, {
        scrollHeight: { get: () => box.sizes.scrollHeight, configurable: true },
        clientHeight: { get: () => box.sizes.clientHeight, configurable: true },
        scrollWidth: { get: () => box.sizes.scrollWidth, configurable: true },
        clientWidth: { get: () => box.sizes.clientWidth, configurable: true },
        scrollTop: { get: () => clamp(top, box.sizes.scrollHeight, box.sizes.clientHeight), set: (v: number) => { top = clamp(v, box.sizes.scrollHeight, box.sizes.clientHeight); }, configurable: true },
        scrollLeft: { get: () => clamp(left, box.sizes.scrollWidth, box.sizes.clientWidth), set: (v: number) => { left = clamp(v, box.sizes.scrollWidth, box.sizes.clientWidth); }, configurable: true },
    });
    box.scrollTo = ((at: ScrollToOptions) => { box.scrollTop = at.top ?? box.scrollTop; box.scrollLeft = at.left ?? box.scrollLeft; }) as typeof box.scrollTo;
    return box;
}

/** ResizeObservers the test makes grow, and how many still watch. */
const observers = new Set<FakeObserver>();
class FakeObserver {
    watching = new Set<Element>();
    constructor(private readonly told: ResizeObserverCallback) { observers.add(this); }
    observe(target: Element) { this.watching.add(target); }
    unobserve(target: Element) { this.watching.delete(target); }
    disconnect() { this.watching.clear(); }
    grew() { if (this.watching.size) this.told([], this as unknown as ResizeObserver); }
}
const stillWatching = () => [...observers].filter((o) => o.watching.size > 0).length;
const grow = () => { for (const o of [...observers]) o.grew(); };

let original: typeof ResizeObserver | undefined;
beforeEach(() => {
    observers.clear();
    original = globalThis.ResizeObserver;
    globalThis.ResizeObserver = FakeObserver as unknown as typeof ResizeObserver;
});
afterEach(() => {
    globalThis.ResizeObserver = original as typeof ResizeObserver;
    document.body.replaceChildren();
});

/** An element on the page holding box. */
function holding(box: HTMLElement): HTMLElement {
    const element = document.createElement('div');
    element.appendChild(box);
    document.body.appendChild(element);
    return element;
}

describe('Tim: read to its middle', () => {
    test('stands there again, and nothing is left watching it', () => {
        const box = scrollBox({ scrollHeight: 2000, clientHeight: 500, scrollWidth: 300, clientWidth: 300 });
        const element = holding(box);
        box.scrollTop = 700;

        stashContent(element);
        restoreContent(element);

        expect(box.scrollTop).toBe(700);
        expect(stillWatching()).toBe(0);
    });
});

describe('Spike: a strip that scrolls only sideways', () => {
    test('stands where it was, and is let go of', () => {
        const strip = scrollBox({ scrollHeight: 40, clientHeight: 40, scrollWidth: 900, clientWidth: 200 });
        const element = holding(strip);
        strip.scrollLeft = 400;

        stashContent(element);
        restoreContent(element);

        expect(strip.scrollLeft).toBe(400);
        expect(stillWatching()).toBe(0);
    });

    test('opened and closed again and again, nothing is left watching it', () => {
        const strip = scrollBox({ scrollHeight: 40, clientHeight: 40, scrollWidth: 900, clientWidth: 200 });
        const element = holding(strip);
        strip.scrollLeft = 400;
        for (let i = 0; i < 5; i++) {
            stashContent(element);
            restoreContent(element);
        }

        expect(strip.scrollLeft).toBe(400);
        expect(stillWatching()).toBe(0);
    });
});

describe('Jenny: a box put back twice', () => {
    test('the older putting back writes nothing over the newer', () => {
        const box = scrollBox({ scrollHeight: 2000, clientHeight: 500, scrollWidth: 300, clientWidth: 300 });
        const element = holding(box);
        box.scrollTop = 900;
        stashContent(element);
        // 「[Opus 5.5] Put back where it cannot scroll yet: it is watched, to be put back as it grows.」
        box.sizes = { ...box.sizes, clientHeight: 2000 };
        restoreContent(element);
        expect(stillWatching()).toBe(1);

        // 「[Opus 5.5] It grows, is read to 200, and goes to the tray and back again where it can scroll.」
        box.sizes = { ...box.sizes, clientHeight: 500 };
        box.scrollTop = 200;
        stashContent(element);
        restoreContent(element);
        expect(box.scrollTop).toBe(200);

        grow();

        expect(box.scrollTop).toBe(200);
        expect(stillWatching()).toBe(0);
    });

    test('laid out again before it could scroll, it still gets to where it was read to', () => {
        const box = scrollBox({ scrollHeight: 2000, clientHeight: 500, scrollWidth: 300, clientWidth: 300 });
        const element = holding(box);
        box.scrollTop = 900;
        stashContent(element);
        box.sizes = { ...box.sizes, clientHeight: 2000 };
        restoreContent(element);
        expect(box.scrollTop).toBe(0);

        // 「[Opus 5.5] A window settling (window/window.ts) while it still cannot scroll.」
        keepingScroll(element, () => {});
        box.sizes = { ...box.sizes, clientHeight: 500 };
        grow();

        expect(box.scrollTop).toBe(900);
        expect(stillWatching()).toBe(0);
    });

    for (const [where, top] of [['its end', 1500], ['its middle', 900]] as const) {
        test(`read to ${where}, laid out again once it can scroll and before it was put back, it still gets there`, () => {
            const box = scrollBox({ scrollHeight: 2000, clientHeight: 500, scrollWidth: 300, clientWidth: 300 });
            const element = holding(box);
            box.scrollTop = top;
            stashContent(element);
            box.sizes = { ...box.sizes, clientHeight: 2000 };
            restoreContent(element);

            // 「[Opus 5.6] The window has its size, and settles before the ResizeObserver has said so.」
            box.sizes = { ...box.sizes, clientHeight: 500 };
            keepingScroll(element, () => {});
            grow();

            expect(box.scrollTop).toBe(top);
            expect(stillWatching()).toBe(0);
        });
    }

    test('grown part of the way and laid out again, it still gets to where it was read to', () => {
        const box = scrollBox({ scrollHeight: 2000, clientHeight: 500, scrollWidth: 300, clientWidth: 300 });
        const element = holding(box);
        box.scrollTop = 900;
        stashContent(element);
        box.sizes = { ...box.sizes, clientHeight: 2000 };
        restoreContent(element);
        box.sizes = { ...box.sizes, clientHeight: 1700 };
        grow();
        expect(box.scrollTop).toBe(300);

        keepingScroll(element, () => {});
        box.sizes = { ...box.sizes, clientHeight: 500 };
        grow();

        expect(box.scrollTop).toBe(900);
        expect(stillWatching()).toBe(0);
    });
});

/**
 * A panel, swiped down by its title bar, goes back to the tray.
 *
 * Apple Human Interface Guidelines, Sheets: "Support swiping to dismiss a sheet."
 * Gestures: "avoid creating a unique gesture to perform a standard action".
 * On a phone a panel is the whole screen, and the minimize button is one small
 * target in a corner; the swipe is the standard way down.
 *
 * Far enough is a quarter of the screen's height, or a flick faster than
 * 0.5px/ms that has gone at least 24px. The HIG gives no numbers; these are ours.
 *
 * Personas:
 * - Tim: Happy path — the panel follows the finger; far enough goes to the tray, short of it comes back
 * - Spike: Edge cases — a button, an upward drag, a jitter, two fingers; Reduce Motion
 * - Jenny: Complex scenarios — a flick; opened again from the tray, one swipe is one dismissal
 */

import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import { morphDotToPanel } from './panel';
import { getForm, setForm } from '../dataset';
import { SAY_HELD } from '../content/say';
import type { Element } from '../element';
import { playAnimations, type Played } from '../test-animations';
import { expectAxiom } from '../test-axiom';
import { raise, raiseOnInteract } from '../window/z-order';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
// A morph finishes on the next turn (test-animations.ts); this is well past it.
const SETTLED = 15;
const FAR = Math.ceil(window.innerHeight / 4) + 1;

let animations: Played;
let rested = 0;

const krypton = (): Element => ({
    id: 'krypton',
    title: 'Krypton',
    symbol: 'Kr',
    opensAs: 'panel',
    renderContent: () => {
        const body = document.createElement('div');
        body.textContent = 'schedule 1 · ACTIVE · every 1m';
        return body;
    },
});

async function open(element: HTMLElement): Promise<HTMLElement> {
    // What the tray does when a panel comes back to it (tray.ts, reattachElementToIndicator).
    morphDotToPanel(element, krypton(), () => {}, () => {}, (el) => { rested++; tray.appendChild(el); });
    await wait(SETTLED);
    return element.querySelector<HTMLElement>(':scope > .title-bar')!;
}

/** A finger event, as the page receives one. */
function finger(target: HTMLElement, type: string, ys: number[]): void {
    const event = new (window as any).Event(type, { bubbles: true, cancelable: true });
    const touches = ys.map((y) => ({ clientX: 100, clientY: y, target }));
    Object.defineProperty(event, 'touches', { value: type === 'touchend' ? [] : touches });
    Object.defineProperty(event, 'changedTouches', { value: touches });
    target.dispatchEvent(event);
}

const down = (target: HTMLElement, y: number) => finger(target, 'touchstart', [y]);
const move = (target: HTMLElement, y: number) => finger(target, 'touchmove', [y]);
const up = (target: HTMLElement, y: number) => finger(target, 'touchend', [y]);

let element: HTMLElement;
let tray: HTMLElement;

beforeEach(() => {
    document.body.innerHTML = '';
    animations = playAnimations();
    rested = 0;
    tray = document.createElement('div');
    tray.className = 'tray-dots';
    document.body.appendChild(tray);
    element = document.createElement('div');
    element.dataset.elementId = 'krypton';
    tray.appendChild(element);
});

afterEach(() => {
    animations.restore();
});

describe('Tim: swiped down by its title bar', () => {
    test('the panel follows the finger down', async () => {
        const bar = await open(element);

        down(bar, 20);
        move(bar, 140);

        expect(element.style.transform).toBe('translateY(120px)');
    });

    test('let go far enough down, it goes back to the tray', async () => {
        const bar = await open(element);

        down(bar, 20);
        move(bar, 20 + FAR);
        await wait(200);
        up(bar, 20 + FAR);
        await wait(SETTLED);

        expect(rested).toBe(1);
        expect(getForm(element)).toBe('dot');
        expectAxiom('krypton', element);
    });

    test('let go short of it, it comes back and stays a panel', async () => {
        const bar = await open(element);

        down(bar, 20);
        move(bar, 80);
        await wait(200);
        up(bar, 80);
        await wait(SETTLED);

        expect(rested).toBe(0);
        expect(getForm(element)).toBe('panel');
        expect(element.style.transform).toBe('');
    });
});

describe('Spike: what is not a swipe', () => {
    test('a finger on the minimize button is a press, not a swipe', async () => {
        const bar = await open(element);
        const button = bar.querySelector<HTMLElement>('button')!;

        down(button, 20);
        move(button, 20 + FAR);

        expect(element.style.transform).toBe('');
    });

    test('dragged up, the panel stays where it is', async () => {
        const bar = await open(element);

        down(bar, 200);
        move(bar, 100);

        // Up is no swipe: the panel is not moved at all.
        expect(element.style.transform).toBe('');
    });

    test('a quick jitter of a few pixels is not a flick', async () => {
        const bar = await open(element);

        down(bar, 20);
        move(bar, 30);
        up(bar, 30);
        await wait(SETTLED);

        expect(rested).toBe(0);
        expect(getForm(element)).toBe('panel');
    });

    test('two fingers are not a swipe', async () => {
        const bar = await open(element);

        finger(bar, 'touchstart', [20, 60]);
        finger(bar, 'touchmove', [20 + FAR, 60 + FAR]);

        expect(element.style.transform).toBe('');
    });
});

/**
 * 「[Sonnet 5.5] A swipe of `dy` px that takes `ms`: the page reads performance.now() when the」
 * 「[Sonnet 5.5] finger goes down and when it lifts, so the swipe's speed is what the test says」
 * 「[Sonnet 5.5] it is, not how quickly this machine ran the lines between them.」
 */
function swipeOf(bar: HTMLElement, dy: number, ms: number): void {
    const real = performance.now;
    let now = 1000;
    performance.now = () => now;
    try {
        down(bar, 20);
        move(bar, 20 + dy);
        now += ms;
        up(bar, 20 + dy);
    } finally {
        performance.now = real;
    }
}

/** The person's setting for motion, as the page reads it. */
function reduceMotion(reduce: boolean): () => void {
    const had = window.matchMedia;
    (window as any).matchMedia = (query: string) => ({ matches: reduce && query.includes('prefers-reduced-motion: reduce'), media: query });
    return () => { (window as any).matchMedia = had; };
}

/** The roads the panel took that slid it back up from where the finger left it. */
const slidBack = (el: HTMLElement) => animations.of(el).filter((frames) => String(frames[0]?.transform ?? '').startsWith('translateY('));

describe('Spike: let go short, with Reduce Motion on', () => {
    test('it slides back when motion is welcome', async () => {
        const restore = reduceMotion(false);
        const bar = await open(element);

        down(bar, 20);
        move(bar, 80);
        await wait(200);
        up(bar, 80);
        restore();

        expect(slidBack(element)).toHaveLength(1);
    });

    test('it is simply back, with no slide, when Reduce Motion is on', async () => {
        const restore = reduceMotion(true);
        const bar = await open(element);

        down(bar, 20);
        move(bar, 80);
        await wait(200);
        up(bar, 80);
        restore();

        expect(slidBack(element)).toHaveLength(0);
        expect(element.style.transform).toBe('');
        expect(getForm(element)).toBe('panel');
    });
});

describe('Spike: exactly how fast, how far, and how much of the screen', () => {
    // 「[Sonnet 5.5] 0.5px/ms and 24px are the package's numbers (the header says so). None of the」
    // 「[Sonnet 5.5] others in this file pins them: a flick of 0.9 or of 0.3, or one of 20px or of 30px, passed all of them.」
    test('0.5px/ms over 25px is a flick: it goes to the tray', async () => {
        const bar = await open(element);
        swipeOf(bar, 25, 50);
        await wait(SETTLED);
        expect(rested).toBe(1);
        expect(getForm(element)).toBe('dot');
    });

    test('a hair slower, 25px in 51ms, is not: it comes back', async () => {
        const bar = await open(element);
        swipeOf(bar, 25, 51);
        await wait(SETTLED);
        expect(rested).toBe(0);
        expect(getForm(element)).toBe('panel');
    });

    test('24px, fast enough, is the least a flick can be', async () => {
        const bar = await open(element);
        swipeOf(bar, 24, 48);
        await wait(SETTLED);
        expect(rested).toBe(1);
        expect(getForm(element)).toBe('dot');
    });

    test('23px, much faster than that, is a finger settling and not a flick', async () => {
        const bar = await open(element);
        swipeOf(bar, 23, 10);
        await wait(SETTLED);
        expect(rested).toBe(0);
        expect(getForm(element)).toBe('panel');
    });

    test('a slow drag one px short of a quarter of the screen comes back', async () => {
        const bar = await open(element);
        swipeOf(bar, Math.floor(window.innerHeight / 4) - 1, 5000);
        await wait(SETTLED);
        expect(rested).toBe(0);
        expect(getForm(element)).toBe('panel');
    });

    test('a slow drag of exactly a quarter of the screen goes to the tray', async () => {
        const bar = await open(element);
        swipeOf(bar, window.innerHeight / 4, 5000);
        await wait(SETTLED);
        expect(rested).toBe(1);
        expect(getForm(element)).toBe('dot');
    });
});

describe('Jenny: a flick, and out of the tray again', () => {
    test('a quick flick down goes to the tray, short of a quarter of the screen', async () => {
        const bar = await open(element);

        down(bar, 20);
        move(bar, 80);
        up(bar, 80);
        await wait(SETTLED);

        expect(rested).toBe(1);
        expect(getForm(element)).toBe('dot');
    });

    test('opened again from the tray, one swipe is one trip to the tray', async () => {
        let bar = await open(element);
        down(bar, 20);
        move(bar, 20 + FAR);
        up(bar, 20 + FAR);
        await wait(SETTLED);

        bar = await open(element);
        expectAxiom('krypton', element);
        down(bar, 20);
        move(bar, 20 + FAR);
        up(bar, 20 + FAR);
        await wait(SETTLED);

        expect(rested).toBe(2);
        expect(getForm(element)).toBe('dot');
    });
});

// "Opening another element from the tray isnt making its z be higher than an
// element already opened before"
describe('Jenny: opened after a window, in front of it', () => {
    test('a panel opened after a window sits above it; a press brings either forward', async () => {
        const Ev = (window as unknown as { Event: typeof Event }).Event;
        const before = document.createElement('div');
        document.body.appendChild(before);
        raise(before);
        raise(before);
        raiseOnInteract(before);

        await open(element);
        expect(Number(element.style.zIndex)).toBeGreaterThan(Number(before.style.zIndex));

        before.dispatchEvent(new Ev('mousedown', { bubbles: true }));
        expect(Number(before.style.zIndex)).toBeGreaterThan(Number(element.style.zIndex));

        element.dispatchEvent(new Ev('mousedown', { bubbles: true }));
        expect(Number(element.style.zIndex)).toBeGreaterThan(Number(before.style.zIndex));
    });
});

// 「[Opus 5.5] Qodo on #114: "Panel padding logic runs after the element leaves panel form". The element is one DOM element in」
// 「[Opus 5.5] every form (Element Axioma): what it is told about its chat field once it is a window or a dot is not a panel's.」
describe('Spike: told about its chat field once it is no longer a panel', () => {
    test('nothing of a panel\'s is written on it', async () => {
        await open(element);
        setForm(element, 'window');
        element.style.paddingBottom = '';
        element.style.removeProperty('--elements-say-strip');

        element.dispatchEvent(new (window as any).Event(SAY_HELD));

        expect(element.style.paddingBottom).toBe('');
        expect(element.style.getPropertyValue('--elements-say-strip')).toBe('');
    });
});

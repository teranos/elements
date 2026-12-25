/**
 * 「[Opus 5.6] An element that asks opens as a panel over half the screen.」
 *
 * "we don't really have a way for an element to open up half size"
 * "I can open Tweak, but I can't see what I'm adjusting."
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — on a touch screen it is the lower half, and what is above it is the page's」
 * 「[Opus 5.6] - Spike: Edge cases — one that does not ask is the whole screen as before, and so is one that asks where there is a mouse」
 * 「[Opus 5.6] - Jenny: Complex scenarios — to the tray and back, it is half again; dragged from half to half」
 */

import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import { morphDotToPanel } from './panel';
import { getForm } from '../dataset';
import type { Element } from '../element';
import { playAnimations, type Played } from '../test-animations';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
// 「[Opus 5.6] A morph finishes on the next turn (test-animations.ts); this is well past it.」
const SETTLED = 15;

const krypton = (more: Partial<Element> = {}): Element => ({
    ...more,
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

/** What the screen is pointed at with: a finger is coarse, a mouse is fine. */
function pointer(kind: 'coarse' | 'fine'): () => void {
    const had = window.matchMedia;
    (window as any).matchMedia = (query: string) => ({ matches: query.includes(`pointer: ${kind}`), media: query });
    return () => { (window as any).matchMedia = had; };
}

let animations: Played;
let tray: HTMLElement;
let element: HTMLElement;
let restorePointer: () => void = () => {};

async function open(more: Partial<Element> = {}): Promise<void> {
    // 「[Opus 5.6] What the tray does when a panel comes back to it (tray.ts, reattachElementToIndicator).」
    morphDotToPanel(element, krypton(more), () => {}, () => {}, (el) => { tray.appendChild(el); });
    await wait(SETTLED);
}

beforeEach(() => {
    document.body.innerHTML = '';
    animations = playAnimations();
    tray = document.createElement('div');
    tray.className = 'tray-dots';
    document.body.appendChild(tray);
    element = document.createElement('div');
    element.dataset.elementId = 'krypton';
    tray.appendChild(element);
});

afterEach(() => {
    restorePointer();
    restorePointer = () => {};
    animations.restore();
});

const at = () => [element.style.top, element.style.height].map(parseFloat);
const whole = () => [0, window.innerHeight];
const half = () => { const tall = Math.round(window.innerHeight / 2); return [window.innerHeight - tall, tall]; };

describe('Tim: on a touch screen', () => {
    test('one that asks takes the lower half, across the whole width', async () => {
        restorePointer = pointer('coarse');
        await open({ opensHalf: true });

        expect(getForm(element)).toBe('panel');
        expect(at()).toEqual(half());
        expect(parseFloat(element.style.width)).toBe(window.innerWidth);
        expect(element.classList.contains('panel--fullscreen')).toBe(false);
        expect(element.classList.contains('panel--from-bottom')).toBe(true);
    });

    test('it morphs to where it stays, not to the whole screen first', async () => {
        restorePointer = pointer('coarse');
        await open({ opensHalf: true });

        const last = animations.of(element).at(-1)!.at(-1)! as Record<string, string>;
        expect(parseFloat(last.height!)).toBe(half()[1]!);
    });
});

describe('Spike: nothing else changes', () => {
    test('one that does not ask is the whole screen', async () => {
        restorePointer = pointer('coarse');
        await open();

        expect(at()).toEqual(whole());
        expect(element.classList.contains('panel--fullscreen')).toBe(true);
    });

    test('with a mouse one that asks is the whole screen', async () => {
        restorePointer = pointer('fine');
        await open({ opensHalf: true });

        expect(at()).toEqual(whole());
        expect(element.classList.contains('panel--fullscreen')).toBe(true);
    });
});

describe('Jenny: to the tray and back', () => {
    test('it is half again', async () => {
        restorePointer = pointer('coarse');
        await open({ opensHalf: true });
        element.querySelector<HTMLButtonElement>('.title-bar button')!.click();
        await wait(SETTLED);
        expect(getForm(element)).toBe('dot');

        await open({ opensHalf: true });

        expect(at()).toEqual(half());
    });
});

/** 「[Opus 5.6] A finger set down on the strip, moved `by` px (up is less than 0) and lifted, slowly enough to be no flick.」 */
async function drag(by: number, slowly = true): Promise<void> {
    const say = (type: string, y: number | null) => {
        const ev = new Event(type, { bubbles: true, cancelable: true });
        Object.assign(ev, { touches: y === null ? [] : [{ clientX: 40, clientY: y }] });
        element.querySelector('.title-bar')!.dispatchEvent(ev);
    };
    say('touchstart', 8);
    for (let i = 1; i <= 4; i++) say('touchmove', 8 + (by * i) / 4);
    if (slowly) await wait(Math.abs(by) / 0.5 + 60);
    say('touchend', null);
    await wait(SETTLED);
}
const upper = () => [0, Math.round(window.innerHeight / 2)];
const far = () => Math.round(window.innerHeight * 0.4);

// "currently it only allows me to drag down. But what if we could drag it up? So it covers the top half of the screen."
describe('Tim: dragged up', () => {
    test('it is the upper half, and what is under it is the page\'s', async () => {
        restorePointer = pointer('coarse');
        await open({ opensHalf: true });

        await drag(-far());

        expect(getForm(element)).toBe('panel');
        expect(at()).toEqual(upper());
        expect(element.style.transform).toBe('');
        expect(element.classList.contains('panel--from-top')).toBe(true);
        expect(element.classList.contains('panel--from-bottom')).toBe(false);
    });
});

describe('Spike: dragged up a little, or where there is no other half', () => {
    test('a little, slowly, and it is the lower half still', async () => {
        restorePointer = pointer('coarse');
        await open({ opensHalf: true });

        await drag(-40);

        expect(at()).toEqual(half());
        expect(element.style.transform).toBe('');
    });

    test('a flick is enough', async () => {
        restorePointer = pointer('coarse');
        await open({ opensHalf: true });

        await drag(-60, false);

        expect(at()).toEqual(upper());
    });

    test('it goes no further than the top of the screen under the finger', async () => {
        restorePointer = pointer('coarse');
        await open({ opensHalf: true });
        const seen: number[] = [];
        element.addEventListener('touchmove', () => seen.push(parseFloat(element.style.transform.slice('translateY('.length))));

        await drag(-window.innerHeight);

        expect(Math.min(...seen)).toBe(-half()[0]!);
    });

    test('one that is the whole screen stays where it is', async () => {
        restorePointer = pointer('coarse');
        await open();

        await drag(-far());

        expect(at()).toEqual(whole());
    });
});

describe('Jenny: up, down, and away', () => {
    test('from the upper half, dragged down it is the lower half, and dragged down again it is in the tray', async () => {
        restorePointer = pointer('coarse');
        await open({ opensHalf: true });
        const was = element;

        await drag(-far());
        await drag(far());
        expect(getForm(element)).toBe('panel');
        expect(at()).toEqual(half());

        await drag(far());
        expect(getForm(element)).toBe('dot');
        expect(tray.contains(was)).toBe(true);
    });

    test('what it holds starts at its top edge in either half, with nothing left of the drag in its room', async () => {
        restorePointer = pointer('coarse');
        await open({ opensHalf: true });
        // 「[Opus 5.6] As a browser measures it: where its style puts it, and where the drag has it.」
        element.getBoundingClientRect = () => {
            const top = parseFloat(element.style.top) + (parseFloat(element.style.transform.slice('translateY('.length)) || 0);
            const height = parseFloat(element.style.height);
            return { x: 0, y: top, top, left: 0, right: window.innerWidth, width: window.innerWidth, height, bottom: top + height, toJSON: () => ({}) } as DOMRect;
        };

        await drag(-far());
        expect([element.style.paddingTop, element.style.paddingBottom].map(parseFloat)).toEqual([0, 0]);
    });

    test('from the upper half its minimize button takes it to the tray', async () => {
        restorePointer = pointer('coarse');
        await open({ opensHalf: true });
        await drag(-far());

        element.querySelector<HTMLButtonElement>('.title-bar button')!.click();
        await wait(SETTLED);

        expect(getForm(element)).toBe('dot');
    });
});

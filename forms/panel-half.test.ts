/**
 * 「[Opus 5.6] An element that asks opens as a panel over half the screen.」
 *
 * "we don't really have a way for an element to open up half size"
 * "I can open Tweak, but I can't see what I'm adjusting."
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — on a touch screen it is the lower half, and what is above it is the page's」
 * 「[Opus 5.6] - Spike: Edge cases — one that does not ask is the whole screen as before, and so is one that asks where there is a mouse」
 * 「[Opus 5.6] - Jenny: Complex scenarios — to the tray and back, it is half again」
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

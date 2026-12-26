/**
 * 「[Opus 5.6] An element that asks stays over everything else on the page while it is open.」
 *
 * "There's one problem with tweak though, it's supposed to stay at highest z-level, but it's not"
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path, a card opened after it is under it」
 * 「[Opus 5.6] - Spike: Edge cases, one that does not ask is under what opens after it, as before」
 * 「[Opus 5.6] - Jenny: Complex scenarios, over it while it still morphs, and after the tray and back」
 */

import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import { morphDotToPanel } from './panel';
import { canvasPlaced } from '../canvas/placed';
import { morphCanvasPlacedToWindow } from '../canvas/window';
import { tooltipFrom } from './tooltip';
import { cardFrom, type CardHandle } from './card';
import { getForm } from '../dataset';
import type { Element } from '../element';
import { playAnimations, type Played } from '../test-animations';
import { resetZOrder } from '../window/z-order';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
// 「[Opus 5.6] A morph finishes on the next turn (test-animations.ts); this is well past it.」
const SETTLED = 15;

const xenon = (more: Partial<Element> = {}): Element => ({
    ...more,
    id: 'xenon',
    title: 'Xenon',
    symbol: 'Xe',
    opensAs: 'panel',
    renderContent: () => document.createElement('div'),
});

let animations: Played;
let tray: HTMLElement;
let element: HTMLElement;
let cards: CardHandle[] = [];

const begin = (more: Partial<Element> = {}) => morphDotToPanel(element, xenon(more), () => {}, () => {}, (el) => { tray.appendChild(el); });

function openCard(): HTMLElement {
    const card = cardFrom({ id: 'radon', ms: 1, face: () => document.createElement('div'), renderContent: () => document.createElement('div') });
    document.body.append(card.element);
    cards.push(card);
    card.open();
    return card.element;
}

const z = (el: HTMLElement) => Number(el.style.zIndex);

beforeEach(() => {
    resetZOrder();
    document.body.innerHTML = '';
    animations = playAnimations();
    tray = document.createElement('div');
    tray.className = 'tray-dots';
    document.body.appendChild(tray);
    element = document.createElement('div');
    element.dataset.elementId = 'xenon';
    tray.appendChild(element);
});

afterEach(async () => {
    // 「[Opus 5.6] A card left open answers the next Escape anybody presses.」
    for (const card of cards) card.shut();
    cards = [];
    await wait(60);
    animations.restore();
});

test('Tim: a card opened after it is under it', async () => {
    begin({ staysOnTop: true });
    await wait(SETTLED);

    expect(z(openCard())).toBeLessThan(z(element));
});

test('Spike: one that does not ask is under a card opened after it', async () => {
    begin();
    await wait(SETTLED);

    expect(z(openCard())).toBeGreaterThan(z(element));
});

describe('Jenny', () => {
    test('it is over an open card while it still morphs', () => {
        const card = openCard();
        begin({ staysOnTop: true });

        expect(z(element)).toBeGreaterThan(z(card));
    });

    test('to the tray and back, it is over everything again', async () => {
        begin({ staysOnTop: true });
        await wait(SETTLED);
        element.querySelector<HTMLButtonElement>('.title-bar button')!.click();
        await wait(SETTLED);
        expect(getForm(element)).toBe('dot');

        begin({ staysOnTop: true });
        await wait(SETTLED);

        expect(z(openCard())).toBeLessThan(z(element));
    });

    test('from the canvas into a window, it is over an open card from its first frame', async () => {
        const canvas = document.createElement('div');
        document.body.append(canvas);
        const { element: placed } = canvasPlaced({
            item: xenon({ staysOnTop: true }), className: 'xenon', defaults: { x: 0, y: 0, width: 200, height: 100 }, logLabel: 'xenon',
        });
        canvas.append(placed);
        const card = openCard();

        morphCanvasPlacedToWindow(placed, { title: 'Xenon', canvasId: 'c', onRestoreComplete: () => {} });
        expect(z(placed)).toBeGreaterThan(z(card));

        await wait(SETTLED);
        expect(z(placed)).toBeGreaterThan(z(card));
    });

    test('a tooltip said from in it is over it', async () => {
        begin({ staysOnTop: true });
        await wait(SETTLED);
        const anchor = document.createElement('span');
        element.append(anchor);
        const release = tooltipFrom(anchor, () => ({ ...xenon(), id: 'said' }), { delay: 1 });

        const Ev = (globalThis.window as unknown as { Event: typeof Event }).Event;
        anchor.dispatchEvent(new Ev('pointerenter'));
        await wait(SETTLED);

        expect(z(document.querySelector<HTMLElement>('[data-form="tooltip"]')!)).toBeGreaterThan(z(element));
        release();
    });
});

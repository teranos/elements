/**
 * Stacking order.
 *
 * Personas:
 * - Tim: a window comes forward when it is touched
 */

import { describe, test, expect, beforeEach } from 'bun:test';
import { raise, raiseOnInteract, keepOnTop, staysWith, currentTop, resetZOrder } from './z-order';
import { configureElements, getTrayZIndex } from '../config';
import { menuFrom } from '../menu';

beforeEach(() => {
    resetZOrder();
    document.body.innerHTML = '';
});

function windowEl(): HTMLElement {
    const el = document.createElement('div');
    el.dataset.elementId = `w-${currentTop()}`;
    document.body.appendChild(el);
    return el;
}

const z = (el: HTMLElement) => Number(el.style.zIndex);

describe('Tim: stacking', () => {
    // "why doesnt clicking on an element move it up its z compared to the other
    //  ones on screen?"
    test('a raised window sits above one raised before it', () => {
        const first = windowEl();
        const second = windowEl();

        raise(first);
        raise(second);

        expect(z(second)).toBeGreaterThan(z(first));
    });

    // "why doesnt clicking on an element move it up its z compared to the other
    //  ones on screen?" — the buried one is the case that was broken.
    test('raising the one underneath puts it in front', () => {
        const under = windowEl();
        const over = windowEl();

        raise(under);
        raise(over);
        expect(z(over)).toBeGreaterThan(z(under));

        raise(under);
        expect(z(under)).toBeGreaterThan(z(over));
    });

    // Same quote, through the press rather than a direct call — clicking is
    // what the sentence is about.
    test('a press raises it', () => {
        const first = windowEl();
        const second = windowEl();
        raise(first);
        raise(second);

        raiseOnInteract(first);
        // The realm's own Event: test-setup puts happy-dom's document on the
        // global but not its Event, and dispatch ignores a foreign one.
        const Ev = (globalThis.window as unknown as { Event: typeof Event }).Event;
        first.dispatchEvent(new Ev('mousedown', { bubbles: true }));

        expect(z(first)).toBeGreaterThan(z(second));
    });

    // The morph class leaves the element at morph commit, so no host rule
    // outranks a plain inline value — !important is gone from the raise.
    test('the z-index is a plain inline value', () => {
        const el = windowEl();
        raise(el);
        expect(el.style.getPropertyPriority('z-index')).toBe('');
    });
});

// "Tray ~Proximity based morph needs to happen at a higher z than where the windows reside"
describe('Spike: a window never reaches the tray', () => {
    test('however often it is raised, a window stays under the tray', () => {
        configureElements({ trayZIndex: 10010 });
        const el = windowEl();

        for (let i = 0; i < 50; i++) raise(el);

        expect(z(el)).toBeLessThan(10010);
        configureElements({ trayZIndex: 100002 });
    });
});

// "There's one problem with tweak though, it's supposed to stay at highest z-level, but it's not"
describe('「[Opus 5.6] an element that stays on top」', () => {
    test('Tim: what is raised after it stays under it', () => {
        const top = windowEl();
        const after = windowEl();
        keepOnTop(top, true);

        raise(top);
        raise(after);

        expect(z(top)).toBeGreaterThan(z(after));
    });

    test('Spike: it is over the tray, and a menu that is over the tray', () => {
        const menu = menuFrom({ id: 'menu', label: 'menu', rows: [] });
        const top = windowEl();
        keepOnTop(top, true);

        raise(top);

        expect(z(top)).toBeGreaterThan(getTrayZIndex());
        expect(z(top)).toBeGreaterThan(z(menu.element));
        menu.gone();
    });

    test('Spike: one that no longer asks is a window among windows again', () => {
        const el = windowEl();
        keepOnTop(el, true);
        raise(el);

        keepOnTop(el, false);
        raise(el);

        expect(z(el)).toBeLessThan(getTrayZIndex());
    });

    test('Jenny: of two that ask, the one touched last is in front', () => {
        const first = windowEl();
        const second = windowEl();
        keepOnTop(first, true);
        keepOnTop(second, true);
        raise(first);
        raise(second);

        raise(first);

        expect(z(first)).toBeGreaterThan(z(second));
    });

    test('Jenny: what is said from in it is over it', () => {
        const top = windowEl();
        const anchor = document.createElement('span');
        top.append(anchor);
        keepOnTop(top, true);
        raise(top);
        const said = windowEl();

        staysWith(said, anchor);
        raise(said);

        expect(z(said)).toBeGreaterThan(z(top));
    });
});

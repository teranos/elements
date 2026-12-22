// 「[Opus 5.5] An element left open is open again when the page comes back.」
// "What I think is a fair expectation is to come back where you left off"
// "Elements owns it"
//
// 「[Opus 5.5] Which elements are open is the package's to say, at the one place each opens from a」
// 「[Opus 5.5] dot and the one place each comes back to it; where it is kept is the host's」
// 「[Opus 5.5] (`persistence.getOpen`, `addOpen`, `removeOpen`), as resting is.」
//
// 「[Opus 5.5] Personas:」
// 「[Opus 5.5] - Tim: opened, the page comes back, it is open again」
// 「[Opus 5.5] - Spike: closed to a dot, or closed for good, it is not opened again; a host keeping nothing opens nothing」
// 「[Opus 5.5] - Jenny: the host adds it late, after other elements; only what was left open opens」

import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import { tray } from './tray';
import { configureElements } from '../config';
import { getForm } from '../dataset';
import { playAnimations, type Played } from '../test-animations';

// 「[Opus 5.5] A morph finishes on the next turn (test-animations.ts); this is well past it.」
const settled = () => new Promise((resolve) => setTimeout(resolve, 15));
let animations: Played;

let open: Set<string>;
let n = 0;

beforeEach(() => {
    animations = playAnimations();
    open = new Set();
    configureElements({
        persistence: {
            getResting: () => [],
            addResting() {},
            removeResting() {},
            getOpen: () => [...open],
            addOpen: (id) => { open.add(id); },
            removeOpen: (id) => { open.delete(id); },
        },
    });
    tray.init();
});

afterEach(() => {
    animations.restore();
    configureElements({ persistence: { getResting: () => [], addResting() {}, removeResting() {} } });
});

const fresh = () => `left-off-${++n}`;
const item = (id: string) => ({ id, title: id, renderContent: () => { const d = document.createElement('div'); d.textContent = id; return d; } });
const elementOf = (id: string) => document.querySelector(`[data-element-id="${id}"]`) as HTMLElement;
/** Open in a form the tray opens to; a dot fresh in the tray says no form at all. */
const isOpen = (id: string) => ['window', 'panel', 'workspace'].includes(getForm(elementOf(id)) ?? '');
const minimize = (id: string) => (elementOf(id).querySelector('[aria-label="Minimize"]') as HTMLElement).click();

describe('Tim: left open, open again', () => {
    test('opening an element tells the host it is open', async () => {
        const id = fresh();
        tray.add(item(id));
        tray.open(id);
        await settled();
        expect(open.has(id)).toBe(true);
    });

    test('an element the host keeps as open opens when the host adds it', async () => {
        const id = fresh();
        open.add(id);
        tray.add(item(id), true);
        await settled();
        expect(isOpen(id)).toBe(true);
    });
});

describe('Spike: what was not left open', () => {
    test('minimized to a dot, it is no longer open', async () => {
        const id = fresh();
        tray.add(item(id));
        tray.open(id);
        await settled();
        minimize(id);
        await settled();
        expect(isOpen(id)).toBe(false);
        expect(open.has(id)).toBe(false);
    });

    test('closed for good, it is no longer open', async () => {
        const id = fresh();
        tray.add(item(id));
        tray.open(id);
        await settled();
        tray.remove(id);
        expect(open.has(id)).toBe(false);
    });

    test('an element whose content fails as it opens is not kept as open', () => {
        const id = fresh();
        tray.add({ id, title: id, renderContent: () => { throw new Error('nothing to draw'); } });
        expect(() => tray.open(id)).toThrow('nothing to draw');
        expect(open.has(id)).toBe(false);
    });

    test('kept as open, an element whose content fails is added as a dot, and no longer kept', () => {
        const id = fresh();
        open.add(id);
        expect(() => tray.add({ id, title: id, renderContent: () => { throw new Error('nothing to draw'); } }, true)).not.toThrow();
        expect(isOpen(id)).toBe(false);
        expect(tray.has(id)).toBe(true);
        expect(open.has(id)).toBe(false);
    });

    test('a host that keeps nothing open opens nothing', () => {
        configureElements({ persistence: { getResting: () => [], addResting() {}, removeResting() {} } });
        const id = fresh();
        tray.add(item(id), true);
        expect(isOpen(id)).toBe(false);
    });
});

describe('Jenny: the host adds it late, among others', () => {
    test('only what was left open opens, whenever it is added', async () => {
        // 「[Opus 5.5] What the host kept from the last page: one element open.」
        const left = fresh();
        const other = fresh();
        open.add(left);

        // 「[Opus 5.5] This page: another is added first, the one left open later, as a host that asks the node first does.」
        tray.add(item(other), true);
        expect(isOpen(other)).toBe(false);
        await new Promise((resolve) => setTimeout(resolve, 5));
        tray.add(item(left), true);
        await settled();

        expect(isOpen(left)).toBe(true);
        expect(isOpen(other)).toBe(false);
    });
});

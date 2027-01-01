/**
 * 「[Opus 5.6] One swipe, left to right, and what it takes a person out of.」
 *
 * "Going deeper is going right. Coming out of it is swiping left to right."
 * "from there you can get to the menu by doing the same left to right swipe action."
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — the deepest goes first, then what is under it」
 * 「[Opus 5.6] - Spike: Edge cases — short, up, the other way, on a slider, on another element」
 * 「[Opus 5.6] - Jenny: Complex scenarios — it follows the finger, and two fingers are no swipe」
 */
import { afterEach, describe, expect, test } from 'bun:test';
import { wayOut, type Step } from './way-out';
import { finger } from './test-finger';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const taken: (() => void)[] = [];
function step(name: string, said: string[], more: Partial<Step> = {}): void {
    taken.push(wayOut({ follow: (dx) => said.push(`${name} ${Math.round(dx)}`), out: () => said.push(`${name} out`), stay: () => said.push(`${name} stays`), ...more }));
}
afterEach(() => { taken.splice(0).forEach((off) => off()); document.body.innerHTML = ''; });
const last = (said: string[]) => said.at(-1);

describe('Tim: out of the deepest', () => {
    test('the last one a person went into goes, and the one under it does not', async () => {
        const said: string[] = [];
        step('menu', said); step('card', said);
        await finger(document.body, 200, 0);
        expect(last(said)).toBe('card out');
        expect(said.some((s) => s.startsWith('menu'))).toBe(false);
    });
    test('once that is gone the same swipe is for what is under it', async () => {
        const said: string[] = [];
        step('menu', said);
        const off = wayOut({ follow: () => {}, out: () => {}, stay: () => {} });
        off();
        await finger(document.body, 200, 0);
        expect(last(said)).toBe('menu out');
    });
});

describe('Spike: what is no way out', () => {
    test('short and slow, it stays', async () => {
        const said: string[] = [];
        step('card', said);
        await finger(document.body, 40, 0, { slowly: true });
        expect(last(said)).toBe('card stays');
    });
    test('a flick is enough', async () => {
        const said: string[] = [];
        step('card', said);
        await finger(document.body, 40, 0);
        expect(last(said)).toBe('card out');
    });
    test('down, or right to left, is something else', async () => {
        const said: string[] = [];
        step('card', said);
        await finger(document.body, 30, 200);
        await finger(document.body, -200, 0);
        expect(said).toEqual([]);
    });
    test('a finger on a slider, a canvas, or a window that is another element moves that', async () => {
        const said: string[] = [];
        step('card', said);
        document.body.innerHTML = '<input type="range"><div data-canvas-id="c"><p></p></div><div data-element-id="tweak" data-form="panel"><b></b></div>';
        for (const on of ['input', 'p', 'b']) await finger(document.querySelector(on)!, 200, 0);
        expect(said).toEqual([]);
    });
});

describe('Jenny: under the finger', () => {
    test('taken away with the finger still down, it is told nothing more, and nor is what is under it', () => {
        const said: string[] = [];
        step('menu', said);
        const off = wayOut({ follow: (dx) => said.push(`card ${dx}`), out: () => said.push('card out'), stay: () => said.push('card stays') });
        const touch = (type: string, ...x: number[]) => document.body.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { touches: x.map((clientX) => ({ clientX, clientY: 100 })) }));
        touch('touchstart', 100);
        touch('touchmove', 150);
        off();
        touch('touchmove', 300);
        touch('touchend');
        expect(said).toEqual(['card 50']);
    });
    test('it is told how far the finger is, never less than 0', async () => {
        const said: string[] = [];
        step('card', said);
        await finger(document.body, 200, 0);
        expect(said.slice(0, -1).map((s) => Number(s.split(' ')[1])).every((n) => n >= 0 && n <= 200)).toBe(true);
        expect(said).toContain('card 200');
    });
    test('a second finger lets go of it', async () => {
        const said: string[] = [];
        step('card', said);
        await finger(document.body, 200, 0, { second: true });
        expect(last(said)).toBe('card stays');
        await wait(1);
    });
    test('a step that goes the other way is taken right to left', async () => {
        const said: string[] = [];
        step('menu', said, { towards: 'left' });
        await finger(document.body, 200, 0);
        expect(said).toEqual([]);
        await finger(document.body, -200, 0);
        expect(last(said)).toBe('menu out');
    });
});

describe('Jenny: out of what is swiped sideways itself', () => {
    test('down is a way out of what says so, and right is still where nothing is scrolled', async () => {
        const said: string[] = [];
        step('pictures', said, { towards: ['down', 'right'] });
        await finger(document.body, 0, 400);
        await finger(document.body, 200, 0);
        await finger(document.body, 0, -400);
        expect(said.filter((s) => s.endsWith('out'))).toEqual(['pictures out', 'pictures out']);
    });
    test('scrolled sideways, right is the strip and down is out; gone into, neither is', async () => {
        const said: string[] = [];
        let free = true;
        step('pictures', said, { towards: ['down', 'right'], free: () => free });
        document.body.innerHTML = '<div><i></i></div>';
        Object.defineProperty(document.body.firstElementChild!, 'scrollLeft', { value: 390 });
        const on = document.querySelector('i')!;
        await finger(on, 200, 0);
        expect(said).toEqual([]);
        await finger(on, 0, 400);
        expect(last(said)).toBe('pictures out');
        said.length = 0;
        free = false;
        await finger(on, 0, 400);
        expect(said).toEqual([]);
    });
});

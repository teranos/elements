// "it will be a private repo, it's own thing."
/**
 * 「[Opus 5.6] teranos/agentic-chat holds the bottom of an element from outside this package, in the place of the package's own」
 * 「[Opus 5.6] hold (content/say.ts): two holding one field would each pin it.」
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — a package holds the bottom of an element drawn after it said so」
 * 「[Opus 5.6] - Spike: Edge cases — nobody said so; let go; a second one; one that throws」
 * 「[Opus 5.6] - Jenny: Complex scenarios — a field declared here, in an element another package holds」
 */

import { describe, test, expect, afterEach, beforeEach } from 'bun:test';
import { holdBottom, holdBottomWith } from './bottom';
import { declareSay } from './say';
import { renderContent } from './render';
import { disarmContentWatch } from './watch';
import type { Element } from '../element';

let letGo: (() => void) | null = null;
afterEach(() => { letGo?.(); letGo = null; });
beforeEach(() => { document.body.innerHTML = ''; });

function drawn(content: () => HTMLElement): HTMLElement {
    const element = document.createElement('div');
    document.body.appendChild(element);
    const item: Element = { id: 'xenon', title: 'Xenon', renderContent: content };
    renderContent(element, item, 'Window');
    disarmContentWatch(element);
    return element;
}

function withField(): HTMLElement {
    const body = document.createElement('div');
    const row = document.createElement('div');
    const field = document.createElement('textarea');
    declareSay(field);
    row.appendChild(field);
    body.appendChild(row);
    return body;
}

describe('Tim: a package holds the bottom', () => {
    test('it is handed the element, its content in it', () => {
        const held: { element: HTMLElement; words: string | null }[] = [];
        letGo = holdBottomWith((element) => { held.push({ element, words: element.textContent }); });
        const element = drawn(() => {
            const said = document.createElement('p');
            said.textContent = 'what was said';
            return said;
        });
        expect(held.length).toBe(1);
        expect(held[0]!.element).toBe(element);
        expect(held[0]!.words).toContain('what was said');
    });
});

describe('Spike: who holds it', () => {
    test('nobody said so: the package holds its own field, as it did', () => {
        const element = drawn(withField);
        expect(element.querySelector('[data-say-pinned]')).not.toBeNull();
    });

    test('let go, the package holds it again', () => {
        const held: HTMLElement[] = [];
        holdBottomWith((element) => { held.push(element); })();
        const element = drawn(withField);
        expect(held).toEqual([]);
        expect(element.querySelector('[data-say-pinned]')).not.toBeNull();
    });

    test('a second one is refused, and the first still holds', () => {
        const held: HTMLElement[] = [];
        letGo = holdBottomWith((element) => { held.push(element); });
        expect(() => holdBottomWith(() => {})).toThrow('the bottom of an element is held already');
        const element = drawn(withField);
        expect(held).toEqual([element]);
    });

    test('letting go twice does not let go of the one after it', () => {
        const first = holdBottomWith(() => {});
        first();
        const held: HTMLElement[] = [];
        letGo = holdBottomWith((element) => { held.push(element); });
        first();
        const element = document.createElement('div');
        holdBottom(element);
        expect(held).toEqual([element]);
    });

    test('what it throws reaches who drew the element, unchanged', () => {
        const wrong = new Error('no room at the bottom');
        letGo = holdBottomWith(() => { throw wrong; });
        let caught: unknown = null;
        try { holdBottom(document.createElement('div')); } catch (e) { caught = e; }
        expect(caught).toBe(wrong);
    });
});

describe('Jenny: a field declared here, held from outside', () => {
    test('the package does not pin it as well', () => {
        letGo = holdBottomWith(() => {});
        const element = drawn(withField);
        expect(element.querySelector('[data-say]')).not.toBeNull();
        expect(element.querySelector('[data-say-pinned]')).toBeNull();
    });
});

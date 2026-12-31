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
        expect(held[0]!.element === element).toBe(true);
        expect(held[0]!.words).toContain('what was said');
    });
});

describe('Spike: who holds it', () => {
    test('nobody said so: the package holds its own field, as it did', () => {
        const element = drawn(withField);
        expect(element.querySelectorAll('[data-say-pinned]').length).toBe(1);
    });

    test('let go, the package holds it again', () => {
        const held: HTMLElement[] = [];
        holdBottomWith((element) => { held.push(element); })();
        const element = drawn(withField);
        expect(held.length).toBe(0);
        expect(element.querySelectorAll('[data-say-pinned]').length).toBe(1);
    });

    test('a second one is refused, and the first still holds', () => {
        const held: HTMLElement[] = [];
        letGo = holdBottomWith((element) => { held.push(element); });
        expect(() => holdBottomWith(() => {})).toThrow('the bottom of an element is held already');
        const element = drawn(withField);
        expect(held.map((e) => e === element)).toEqual([true]);
    });

    test('letting go twice does not let go of the one after it', () => {
        const first = holdBottomWith(() => {});
        first();
        const held: HTMLElement[] = [];
        letGo = holdBottomWith((element) => { held.push(element); });
        first();
        const element = document.createElement('div');
        holdBottom(element);
        expect(held.map((e) => e === element)).toEqual([true]);
    });

    test('what it throws reaches who drew the element, unchanged', () => {
        const wrong = new Error('no room at the bottom');
        letGo = holdBottomWith(() => { throw wrong; });
        let caught: unknown = null;
        try { holdBottom(document.createElement('div')); } catch (e) { caught = e; }
        expect(caught).toBe(wrong);
    });
});

// 「[Opus 5.6] CodeRabbit on #155: drawn before a package said it holds the bottom, then opened again, an element was held by both.」
describe('Jenny: drawn before anyone outside said so, and opened again after', () => {
    test('who held it first still holds it, alone', () => {
        const element = drawn(withField);
        const held: HTMLElement[] = [];
        letGo = holdBottomWith((e) => { held.push(e); });
        holdBottom(element);
        expect(held.length).toBe(0);
        expect(element.querySelectorAll('[data-say-pinned]').length).toBe(1);
    });

    test('the same the other way: let go, what was held from outside stays held from outside', () => {
        const held: HTMLElement[] = [];
        const off = holdBottomWith((e) => { held.push(e); });
        const element = drawn(withField);
        off();
        holdBottom(element);
        expect(held.map((e) => e === element)).toEqual([true, true]);
        expect(element.querySelectorAll('[data-say-pinned]').length).toBe(0);
    });
});

// 「[Opus 5.6] CodeRabbit on #155: a hold that threw left a window with no minimize and no close, and said so only in the log.」
describe('Spike: a hold that throws while an element is drawn', () => {
    test('what was drawn stands, with its title bar, and the element says what went wrong', () => {
        letGo = holdBottomWith(() => { throw new Error('no room at the bottom'); });
        const element = document.createElement('div');
        document.body.appendChild(element);
        const { titleBar, contentElement } = renderContent(element, { id: 'xenon', title: 'Xenon', renderContent: withField }, 'Window');
        disarmContentWatch(element);
        expect(titleBar.isConnected).toBe(true);
        expect(contentElement!.querySelectorAll('[data-say]').length).toBe(1);
        const said = element.querySelector('[role="alert"]');
        expect(said?.textContent).toContain('no room at the bottom');
        expect(element.lastElementChild === said).toBe(true);
    });

    test('drawn again, it is said once', () => {
        letGo = holdBottomWith(() => { throw new Error('no room at the bottom'); });
        const element = drawn(withField);
        renderContent(element, { id: 'xenon', title: 'Xenon', renderContent: withField }, 'Window');
        disarmContentWatch(element);
        expect(element.querySelectorAll('[role="alert"]').length).toBe(1);
    });
});

describe('Jenny: a field declared here, held from outside', () => {
    test('the package does not pin it as well', () => {
        letGo = holdBottomWith(() => {});
        const element = drawn(withField);
        expect(element.querySelectorAll('[data-say]').length).toBe(1);
        expect(element.querySelectorAll('[data-say-pinned]').length).toBe(0);
    });
});

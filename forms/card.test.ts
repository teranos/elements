/**
 * 「[Opus 5.6] A card: an element that rests as one, grows to the screen when it is pressed, and shrinks back when it is swiped.」
 *
 * "the element itself moves physically"
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — pressed it is the screen, swiped it is the card, in its place」
 * 「[Opus 5.6] - Spike: Edge cases — let go short, pressed twice, by keyboard, a page that scrolled」
 * 「[Opus 5.6] - Jenny: Complex scenarios — one DOM element and one body for its whole life; a level inside goes first」
 */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { cardFrom, type CardHandle } from './card';
import { deeper } from '../levels';
import { getForm } from '../dataset';
import { finger } from '../test-finger';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const SETTLED = 420;
let drawn = 0;
let card: CardHandle;
let page: HTMLElement;

beforeEach(() => {
    drawn = 0;
    document.body.innerHTML = '<main><p>before</p><p>after</p></main>';
    page = document.querySelector('main')!;
    card = cardFrom({
        id: 'joined', title: 'joined', className: 'card',
        face: () => Object.assign(document.createElement('b'), { textContent: 'face' }),
        renderContent: () => { drawn++; return Object.assign(document.createElement('div'), { textContent: 'body' }); },
    });
    page.insertBefore(card.element, page.lastChild);
    card.element.getBoundingClientRect = () => ({ left: 16, top: 94, width: 172, height: 106, right: 188, bottom: 200, x: 16, y: 94, toJSON: () => ({}) }) as DOMRect;
});
afterEach(async () => { card.shut(); await wait(SETTLED); });
const box = () => ['left', 'top', 'width', 'height'].map((k) => parseFloat((card.element.style as unknown as Record<string, string>)[k]!));

describe('Tim: into it and out of it', () => {
    test('at rest it is a card where the host put it, showing its face', () => {
        expect(getForm(card.element)).toBe('card');
        expect(card.element.parentElement).toBe(page);
        expect(card.element.textContent).toBe('face');
        expect(card.element.getAttribute('role')).toBe('button');
        expect(card.element.getAttribute('aria-label')).toBe('joined');
        expect(drawn).toBe(0);
    });
    test('pressed, the same element is the whole screen with what it holds in it', async () => {
        const was = card.element;
        card.element.click();
        await wait(SETTLED);
        expect(getForm(card.element)).toBe('cardOpen');
        expect(card.element).toBe(was);
        expect(box()).toEqual([0, 0, window.innerWidth, window.innerHeight]);
        expect(document.querySelectorAll('[data-element-id="joined"]').length).toBe(1);
        expect(card.element.getAttribute('role')).toBe('dialog');
    });
    test('swiped left to right, it is the card again, in its own place', async () => {
        card.element.click();
        await wait(SETTLED);
        await finger(card.element, 500, 0);
        await wait(SETTLED);
        expect(getForm(card.element)).toBe('card');
        expect([...page.children].map((c) => c.textContent!.slice(0, 6))).toEqual(['before', 'facebo', 'after']);
        expect(card.element.style.position).toBe('');
    });
    test('the page is told how far it has grown, from 0 to 1 and back to 0', async () => {
        const told: number[] = [];
        card.onGrown((part) => told.push(part));
        card.element.click();
        await wait(SETTLED);
        expect(told[told.length - 1]).toBe(1);
        card.shut();
        await wait(SETTLED);
        expect(told[told.length - 1]).toBe(0);
    });
});

// "It's like the content of the card isn't part of the transition, which is not nice."
describe('Tim: what is on the card goes with it', () => {
    const at = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
    /** 「[Opus 5.6] A picture on the card, 10 from its corner and 20 wide; on the screen the host's CSS has it at 30, 50 and 60 wide.」 */
    const picture = () => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        card.element.querySelector('b')!.replaceWith(svg);
        svg.getBoundingClientRect = () => getForm(card.element) === 'card' ? at(26, 104, 20, 20) : at(card.element.getBoundingClientRect().left + 30, card.element.getBoundingClientRect().top + 50, 60, 60);
        return svg;
    };
    test('it is on the screen still, the same node, and at no moment see-through', async () => {
        const face = card.element.querySelector('b')!;
        const seen: string[] = [];
        card.onGrown(() => { for (let n: HTMLElement | null = face; n && n !== card.element; n = n.parentElement) seen.push(n.style.opacity); });
        card.element.click();
        await wait(SETTLED);
        expect(card.element.querySelector('b')).toBe(face);
        expect(face.closest('[hidden]')).toBeNull();
        expect(card.body.contains(face)).toBe(true);
        expect(seen.every((o) => o === '')).toBe(true);
    });
    test('it starts where it was on the card and ends where the screen has it', async () => {
        const svg = picture();
        const said: string[] = [];
        card.onGrown(() => said.push(svg.style.transform));
        card.element.click();
        await wait(SETTLED);
        expect(said[0]).toBe('translate(-20px, -40px) scale(0.3333, 0.3333)');
        expect(said.at(-1)).toBe('');
        card.shut();
        await wait(SETTLED);
        expect(said.at(-1)).toBe('translate(-20px, -40px) scale(0.3333, 0.3333)');
        expect(svg.style.transform).toBe('');
    });
    test('what more it holds comes from under the edge of the card, and is not on the card', async () => {
        const said: string[] = [];
        const held = card.element.querySelector<HTMLElement>('[data-card-held]')!;
        expect(held.hidden).toBe(true);
        // 「[Opus 5.6] The screen has it at its own top; the card is 106 high.」
        held.getBoundingClientRect = () => at(0, 94, 390, 200);
        card.onGrown(() => said.push(held.style.transform));
        card.element.click();
        await wait(SETTLED);
        expect(said[0]).toBe('translateY(106px)');
        expect(said.at(-1)).toBe('');
        card.shut();
        await wait(SETTLED);
        expect(held.hidden).toBe(true);
    });
});

describe('Spike: at the edges', () => {
    test('let go short of it, it is the screen still', async () => {
        card.element.click();
        await wait(SETTLED);
        await finger(card.element, 60, 0, { slowly: true });
        await wait(SETTLED);
        expect(getForm(card.element)).toBe('cardOpen');
        expect(box()).toEqual([0, 0, window.innerWidth, window.innerHeight]);
    });
    test('while it is the screen a press on it does nothing to it', async () => {
        card.element.click();
        await wait(SETTLED);
        card.element.click();
        await wait(SETTLED);
        expect(drawn).toBe(1);
        expect(getForm(card.element)).toBe('cardOpen');
    });
    test('Enter goes in and Escape comes out', async () => {
        card.element.dispatchEvent(Object.assign(new Event('keydown', { bubbles: true }), { key: 'Enter' }));
        await wait(SETTLED);
        expect(getForm(card.element)).toBe('cardOpen');
        document.dispatchEvent(Object.assign(new Event('keydown', { bubbles: true }), { key: 'Escape' }));
        await wait(SETTLED);
        expect(getForm(card.element)).toBe('card');
    });
});

describe('Jenny: one element, one body', () => {
    test('in, out and in again: what it holds was drawn once and is the same node', async () => {
        card.element.click();
        await wait(SETTLED);
        const body = card.body.lastElementChild;
        card.shut();
        await wait(SETTLED);
        card.element.click();
        await wait(SETTLED);
        expect(drawn).toBe(1);
        expect(card.body.lastElementChild).toBe(body);
    });
    test('a level gone into goes first, and the card with the next swipe', async () => {
        card.element.click();
        await wait(SETTLED);
        let out = 0;
        deeper(card.body, Object.assign(document.createElement('div'), { textContent: 'one invitation' }), { onOut: () => { out++; } });
        await wait(SETTLED);
        expect(card.element.textContent).toContain('one invitation');
        await finger(card.element, 500, 0);
        await wait(SETTLED);
        expect(out).toBe(1);
        expect(card.element.textContent).not.toContain('one invitation');
        expect(getForm(card.element)).toBe('cardOpen');
        await finger(card.element, 500, 0);
        await wait(SETTLED);
        expect(getForm(card.element)).toBe('card');
    });
    test('Escape goes out of a level first, as the swipe does', async () => {
        const escape = () => document.dispatchEvent(Object.assign(new Event('keydown', { bubbles: true }), { key: 'Escape' }));
        card.element.click();
        await wait(SETTLED);
        deeper(card.body, document.createElement('i'));
        await wait(SETTLED);
        escape();
        await wait(SETTLED);
        expect(card.element.querySelector('i')).toBeNull();
        expect(getForm(card.element)).toBe('cardOpen');
        escape();
        await wait(SETTLED);
        expect(getForm(card.element)).toBe('card');
    });
    test('shut from inside a level, the card has its face again', async () => {
        const face = card.element.querySelector('b')!;
        card.element.click();
        await wait(SETTLED);
        deeper(card.body, document.createElement('i'));
        await wait(SETTLED);
        card.shut();
        await wait(SETTLED);
        expect(card.element.querySelector('i')).toBeNull();
        for (let n: HTMLElement | null = face; n && n !== card.element; n = n.parentElement) expect([n.style.visibility, n.style.transform]).toEqual(['', '']);
    });
});

describe('Jenny: a card its host is done with', () => {
    const resting = () => cardFrom({ id: 'left', title: 'left', face: () => document.createElement('b'), renderContent: () => document.createElement('p') });
    test('open or not, it is gone from the page at once, and its place with it', () => {
        for (const opens of [false, true]) {
            const left = resting();
            page.append(left.element);
            if (opens) left.open();
            left.dispose();
            expect(left.element.isConnected).toBe(false);
            expect(document.querySelector('[data-card-place]')).toBeNull();
        }
    });
    test('pressed or opened after, it does not come back', () => {
        const left = resting();
        page.append(left.element);
        left.dispose();
        left.open();
        left.element.click();
        expect(left.element.isConnected).toBe(false);
        expect(getForm(left.element)).toBe('card');
    });
    test('the page and the window are not listened to for it any more', () => {
        const heard: string[] = [];
        const were = [document, window].map((on) => {
            const { addEventListener: add, removeEventListener: remove } = on;
            on.addEventListener = function (type: string, tell: EventListener, how?: AddEventListenerOptions) {
                heard.push(type);
                how?.signal?.addEventListener('abort', () => heard.splice(heard.indexOf(type), 1));
                add.call(on, type, tell, how);
            } as typeof on.addEventListener;
            on.removeEventListener = function (type: string, tell: EventListener) { heard.splice(heard.indexOf(type), 1); remove.call(on, type, tell); } as typeof on.removeEventListener;
            return () => { on.addEventListener = add; on.removeEventListener = remove; };
        });
        const left = resting();
        const while_ = [...heard].sort();
        left.dispose();
        were.forEach((back) => back());
        expect(while_).toEqual(['keydown', 'resize']);
        expect(heard).toEqual([]);
    });
});

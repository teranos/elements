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
        const body = card.element.lastElementChild;
        card.shut();
        await wait(SETTLED);
        card.element.click();
        await wait(SETTLED);
        expect(drawn).toBe(1);
        expect(card.element.lastElementChild).toBe(body);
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
});

/**
 * 「[Opus 5.6] The menu at the left, moved here from QNTX Web (ts/sidebar.ts), its numbers with it.」
 *
 * "QNTX Web is owning the left side swipe menu bar", "and that should be elements, of course."
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — swiped in, swiped back, and what is pressed in it shuts it」
 * 「[Opus 5.6] - Spike: Edge cases — let go short, the page beside it, Escape」
 * 「[Opus 5.6] - Jenny: Complex scenarios — with a card open the swipe is the card's, and the next one the menu's」
 */
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { menuFrom, type MenuHandle } from './menu';
import { cardFrom } from './forms/card';
import { getForm } from './dataset';
import { finger } from './test-finger';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const SETTLED = 420;
const div = (text: string) => Object.assign(document.createElement('div'), { textContent: text });
let menu: MenuHandle;
let pressed = 0;

beforeEach(() => {
    pressed = 0;
    document.body.innerHTML = '<main>page</main>';
    menu = menuFrom({ id: 'menu', label: 'the node', head: div('who'), rows: [{ id: 'users', title: 'Users', symbol: 'U', does: () => { pressed++; } }], foot: div('door') });
});
afterEach(async () => { menu.shut(); await wait(SETTLED); menu.element.remove(); menu.gone(); });
const page = () => document.querySelector('main')!;

describe('Tim: in and back', () => {
    test('it stands out of sight, who at its head, its rows, what is at its foot', () => {
        expect(menu.isOpen()).toBe(false);
        expect(getForm(menu.element)).toBe('menu');
        expect(menu.element.getAttribute('aria-hidden')).toBe('true');
        expect([...menu.element.children].map((c) => c.textContent)).toEqual(['who', 'Users', 'door']);
        expect(menu.element.querySelector<HTMLElement>('button')!.dataset.symbol).toBe('U');
    });
    test('swiped left to right it is there, and right to left it is gone', async () => {
        await finger(page(), 250, 0);
        await wait(SETTLED);
        expect(menu.isOpen()).toBe(true);
        expect(menu.element.style.transform).toBe('');
        expect(menu.element.getAttribute('aria-hidden')).toBe('false');
        await finger(menu.element, -250, 0);
        await wait(SETTLED);
        expect(menu.isOpen()).toBe(false);
    });
    test('a row does what it is for, and the menu gets out of the way', async () => {
        menu.open();
        await wait(SETTLED);
        menu.element.querySelector('button')!.click();
        await wait(SETTLED);
        expect(pressed).toBe(1);
        expect(menu.isOpen()).toBe(false);
    });
});

describe('Spike: at the edges', () => {
    test('let go short of it, it is out of sight', async () => {
        await finger(page(), 40, 0, { slowly: true });
        await wait(SETTLED);
        expect(menu.isOpen()).toBe(false);
    });
    test('the page beside it, pressed, shuts it, and so does Escape', async () => {
        menu.open();
        await wait(SETTLED);
        document.querySelector<HTMLElement>('[data-menu-scrim]')!.click();
        await wait(SETTLED);
        expect(menu.isOpen()).toBe(false);
        menu.open();
        document.dispatchEvent(Object.assign(new Event('keydown', { bubbles: true }), { key: 'Escape' }));
        await wait(SETTLED);
        expect(menu.isOpen()).toBe(false);
    });
});

// "from there you can get to the menu by doing the same left to right swipe action."
describe('Jenny: with a card', () => {
    test('out of the card first, and then the menu', async () => {
        const card = cardFrom({ id: 'joined', title: 'joined', face: () => div('face'), renderContent: () => div('body') });
        page().append(card.element);
        card.element.click();
        await wait(SETTLED);
        await finger(card.element, 500, 0);
        await wait(SETTLED);
        expect([getForm(card.element), menu.isOpen()]).toEqual(['card', false]);
        await finger(page(), 250, 0);
        await wait(SETTLED);
        expect(menu.isOpen()).toBe(true);
    });
});

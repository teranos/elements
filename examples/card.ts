// "what I want to see before we actually get around to using it is it to be demonstrated in the examples"
// 「[Opus 5.6] Card specimens, on a phone's screen of their own (/card): Gold, Silver and Copper. Pressed, a card grows to the screen; a」
// 「[Opus 5.6] row in it goes a level deeper; the swipe from left to right goes out again, one at a time, and out of the page itself」
// 「[Opus 5.6] into the menu.」

import { configureElements } from '../config';
import { cardFrom } from '../forms/card';
import { deeper } from '../levels';
import { dividerFrom } from '../divider';
import { menuFrom } from '../menu';
import { sizeText } from '../text';
import { gapAt } from '../gap';

configureElements({ windowBorderRadius: '0' });

const made = (tag: string, kind: string, text = ''): HTMLElement => {
    const node = document.createElement(tag);
    node.className = kind;
    node.textContent = text;
    return node;
};

/** 「[Opus 5.6] Each metal's isotopes that do not decay: what there is of it.」 */
const METALS = [
    { id: 'gold', title: 'Gold', symbol: 'Au', number: 79, of: ['197'] },
    { id: 'silver', title: 'Silver', symbol: 'Ag', number: 47, of: ['107', '109'] },
    { id: 'copper', title: 'Copper', symbol: 'Cu', number: 29, of: ['63', '65'] },
];

const page = document.getElementById('cards')!;
const cards = METALS.map((metal) => {
    const card = cardFrom({
        id: `${metal.id}-specimen`,
        title: metal.title,
        className: `card ${metal.id}`,
        face: () => {
            const face = made('div', 'face');
            gapAt(face, 'sm');
            const symbol = made('span', 'symbol', metal.symbol), name = made('span', 'name', metal.title);
            sizeText(symbol, 'lg');
            face.append(symbol, name);
            return face;
        },
        renderContent: () => {
            const held = made('div', 'held');
            gapAt(held, 'none');
            metal.of.forEach((weight, i) => {
                if (i) held.append(dividerFrom());
                const row = made('div', 'row', `${metal.symbol}-${weight}`);
                sizeText(row, 'lg');
                row.setAttribute('role', 'button');
                row.tabIndex = 0;
                const into = () => {
                    const one = made('div', 'one');
                    gapAt(one, 'md');
                    for (const says of [`${metal.symbol}-${weight}`, `${metal.number} protons`, `${Number(weight) - metal.number} neutrons`]) one.append(made('span', '', says));
                    deeper(card.body, one);
                };
                row.addEventListener('click', into);
                row.addEventListener('keydown', (e) => { if (e.key === 'Enter') into(); });
                held.append(row);
            });
            return held;
        },
    });
    // 「[Opus 5.6] What is behind it gives way as it grows.」
    card.onGrown((part) => { page.style.opacity = String(1 - part); });
    page.append(card.element);
    return card;
});

const who = made('div', 'who');
gapAt(who, 'md');
who.append(made('span', 'picture'), made('span', '', 'who is looking'));
menuFrom({
    id: 'menu-specimen',
    label: 'the menu',
    className: 'menu',
    head: who,
    rows: METALS.map((metal, i) => ({ id: metal.id, title: metal.title, symbol: metal.symbol, does: () => cards[i]!.open() })),
});

/**
 * Card Form — 「[Opus 5.6] an element resting as a card, in a place of its own, that grows to the screen.」
 *
 * "A card is its own element", "so every app can use cards."
 * "it's the caller to decide what it wants to be… the element itself moves physically."
 *
 * "the content of the card" is "part of the transition".
 *
 * 「[Opus 5.6] Pressed, the card itself becomes the screen: the same DOM element, out of its place and grown. What is on it goes with it, the」
 * 「[Opus 5.6] same nodes, to where the host's CSS has them on the screen ([data-form="cardOpen"]), and what more it holds comes from under」
 * 「[Opus 5.6] its edge as it grows. Nothing on it fades or is put in another's place. Swiped left to right it shrinks back under the finger」
 * 「[Opus 5.6] into the card, in the place that waited for it. What it holds is drawn at the first press.」
 */

import { setElementId, setForm, getForm } from '../dataset';
import { holdBody } from '../content/body';
import { carryFrom } from '../carry';
import { glideFrom } from '../glide';
import { deepest, outOfAll } from '../levels';
import { wayOut } from '../way-out';
import { raise } from '../window/z-order';

export interface Card {
    id: string;
    /** What it is called: read out, and nowhere written. */
    title: string;
    /** What is on the card. It is on the screen too, above what the card holds. */
    face: () => HTMLElement;
    /** What more it holds, drawn the first time it is pressed. */
    renderContent: () => HTMLElement;
    /** The host's class: how the card looks is the host's. */
    className?: string;
    /** ms from the card to the screen. */
    ms?: number;
}

export interface CardHandle {
    /** The card, to put where it goes. */
    element: HTMLElement;
    /** What is on the card and what it holds are in here. */
    body: HTMLElement;
    open(): void;
    shut(): void;
    /** Told how far it has grown, 0 the card and 1 the screen, for a page that gives way behind it. */
    onGrown(tell: (part: number) => void): void;
    /** Shown no more: gone from the page as it is, grown or not, and deaf to it. */
    dispose(): void;
}

const CARD_MS = 320;

export function cardFrom(card: Card): CardHandle {
    const ms = card.ms ?? CARD_MS;
    const element = document.createElement('div');
    setElementId(element, card.id);
    element.className = card.className ?? '';
    // 「[Opus 5.6] The card answers a finger by growing: the browser's own flash over it says nothing more.」
    element.style.setProperty('-webkit-tap-highlight-color', 'transparent');
    const face = document.createElement('div');
    face.dataset.cardFace = '';
    face.append(card.face());
    const body = document.createElement('div');
    body.dataset.cardBody = '';
    const more = document.createElement('div');
    more.dataset.cardHeld = '';
    more.hidden = true;
    body.append(face, more);
    element.append(body);
    const carry = carryFrom(element, face);

    const told: ((part: number) => void)[] = [];
    /** 「[Opus 5.6] The page and the window, listened to until it is shown no more.」 */
    const page = new AbortController();
    let place: HTMLElement | null = null;
    let from = { left: 0, top: 0, width: 0, height: 0, round: 0 };
    let off: (() => void) | null = null;
    let held = false;
    let under = 0;

    /** 「[Opus 5.6] Where all of it stands on the screen, scrolled as it is.」 */
    const stands = () => {
        carry.to();
        more.style.transform = '';
        under = more.getBoundingClientRect().top - element.getBoundingClientRect().top;
    };

    const rest = () => {
        element.setAttribute('role', 'button');
        element.setAttribute('aria-label', card.title);
        element.removeAttribute('aria-modal');
        element.tabIndex = 0;
        setForm(element, 'card');
    };

    const glide = glideFrom(0, (part) => {
        const to = { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight, round: 0 };
        const at = (key: keyof typeof to) => `${from[key] + (to[key] - from[key]) * part}px`;
        Object.assign(element.style, { left: at('left'), top: at('top'), width: at('width'), height: at('height'), borderRadius: at('round') });
        carry.at(part);
        more.style.transform = part === 1 ? '' : `translateY(${(from.height - under) * (1 - part)}px)`;
        told.forEach((tell) => tell(part));
    });

    const measure = () => {
        const at = (place ?? element).getBoundingClientRect();
        from = { ...from, left: at.left, top: at.top, width: at.width, height: at.height };
    };

    const open = () => {
        if (page.signal.aborted || getForm(element) !== 'card') return;
        if (!held) { held = true; more.append(card.renderContent()); }
        const style = window.getComputedStyle(element);
        from.round = parseFloat(style.borderTopLeftRadius) || 0;
        measure();
        carry.from();
        // 「[Opus 5.6] Its place waits for it: as large, and nothing to see.」
        place = document.createElement('div');
        place.dataset.cardPlace = '';
        Object.assign(place.style, { boxSizing: 'border-box', width: `${from.width}px`, height: `${from.height}px`, margin: style.margin, flexShrink: '0', position: style.position, left: style.left, top: style.top, visibility: 'hidden' });
        element.before(place);
        document.body.append(element);
        Object.assign(element.style, { position: 'fixed', margin: '0', padding: '0', boxSizing: 'border-box', overflow: 'hidden', cursor: 'auto' });
        holdBody(body);
        Object.assign(body.style, { padding: '0', position: 'absolute', left: '0', top: '0', width: `${window.innerWidth}px`, height: `${window.innerHeight}px` });
        more.hidden = false;
        setForm(element, 'cardOpen');
        stands();
        element.setAttribute('role', 'dialog');
        element.setAttribute('aria-modal', 'true');
        element.tabIndex = -1;
        raise(element);
        off = wayOut({
            element,
            follow: (px) => { measure(); if (glide.part === 1) stands(); glide.at(1 - px / window.innerWidth); },
            stay: () => { void glide.to(1, ms); },
            out: () => shut(),
        });
        glide.at(0);
        void glide.to(1, ms);
    };

    const shut = () => {
        if (getForm(element) !== 'cardOpen' || !off) return;
        off();
        off = null;
        outOfAll(body);
        measure();
        if (glide.part === 1) stands();
        void glide.to(0, ms).then(() => {
            element.style.cssText = '-webkit-tap-highlight-color: transparent';
            carry.done();
            body.style.cssText = '';
            more.style.transform = '';
            more.hidden = true;
            place?.replaceWith(element);
            place = null;
            rest();
        });
    };

    element.addEventListener('click', () => open());
    element.addEventListener('keydown', (e) => {
        if (getForm(element) !== 'card' || e.target !== element || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        open();
    });
    document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !off) return; const level = deepest(body); if (level) void level.out(); else shut(); }, { signal: page.signal });
    // 「[Opus 5.6] The screen turned, or grew: it is the screen still.」
    window.addEventListener('resize', () => {
        if (getForm(element) !== 'cardOpen' || !off) return;
        Object.assign(body.style, { width: `${window.innerWidth}px`, height: `${window.innerHeight}px` });
        stands();
        glide.at(glide.part);
    }, { signal: page.signal });

    rest();
    return {
        element, body, open, shut, onGrown: (tell) => { told.push(tell); },
        dispose() {
            page.abort();
            off?.();
            off = null;
            outOfAll(body);
            // 「[Opus 5.6] On its way to the card or to the screen, it stops: nothing is put back in a place that is gone.」
            glide.at(glide.part);
            place?.remove();
            element.remove();
        },
    };
}

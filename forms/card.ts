/**
 * Card Form — 「[Opus 5.6] an element resting as a card, in a place of its own, that grows to the screen.」
 *
 * "A card is its own element", "so every app can use cards."
 * "it's the caller to decide what it wants to be… the element itself moves physically."
 *
 * 「[Opus 5.6] Pressed, the card itself becomes the screen: the same DOM element, out of its place and grown, its face giving way to what」
 * 「[Opus 5.6] it holds. Swiped left to right it shrinks back under the finger into the card, in the place that waited for it. Both the face」
 * 「[Opus 5.6] and what it holds are in it its whole life; what it holds is drawn at the first press.」
 */

import { setElementId, setForm, getForm } from '../dataset';
import { holdBody } from '../content/body';
import { glideFrom } from '../glide';
import { wayOut } from '../way-out';
import { raise } from '../window/z-order';

export interface Card {
    id: string;
    /** What it is called: read out, and nowhere written. */
    title: string;
    /** What the card shows while it is one. */
    face: () => HTMLElement;
    /** What it holds, drawn the first time it is pressed. */
    renderContent: () => HTMLElement;
    /** The host's class: how the card looks is the host's. */
    className?: string;
    /** ms from the card to the screen. */
    ms?: number;
}

export interface CardHandle {
    /** The card, to put where it goes. */
    element: HTMLElement;
    /** What it holds is in here. */
    body: HTMLElement;
    open(): void;
    shut(): void;
    /** Told how far it has grown, 0 the card and 1 the screen, for a page that gives way behind it. */
    onGrown(tell: (part: number) => void): void;
}

const CARD_MS = 320;
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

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
    body.hidden = true;
    holdBody(body);
    body.style.padding = '0';
    element.append(face, body);

    const told: ((part: number) => void)[] = [];
    let place: HTMLElement | null = null;
    let from = { left: 0, top: 0, width: 0, height: 0, round: 0 };
    let off: (() => void) | null = null;
    let held = false;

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
        face.style.opacity = String(1 - smooth(0, 0.4, part));
        body.style.opacity = String(smooth(0.25, 0.85, part));
        told.forEach((tell) => tell(part));
    });

    const measure = () => {
        const at = (place ?? element).getBoundingClientRect();
        from = { ...from, left: at.left, top: at.top, width: at.width, height: at.height };
    };

    const open = () => {
        if (getForm(element) !== 'card') return;
        if (!held) { held = true; body.append(card.renderContent()); }
        const style = window.getComputedStyle(element);
        from.round = parseFloat(style.borderTopLeftRadius) || 0;
        measure();
        // 「[Opus 5.6] Its place waits for it: as large, and nothing to see.」
        place = document.createElement('div');
        place.dataset.cardPlace = '';
        Object.assign(place.style, { boxSizing: 'border-box', width: `${from.width}px`, height: `${from.height}px`, margin: style.margin, flexShrink: '0', position: style.position, left: style.left, top: style.top, visibility: 'hidden' });
        element.before(place);
        // 「[Opus 5.6] The face stays as large as the card was, at its corner, while the card grows around it.」
        Object.assign(face.style, { position: 'absolute', left: '0', top: '0', boxSizing: 'border-box', width: `${from.width}px`, height: `${from.height}px`, padding: style.padding, pointerEvents: 'none' });
        document.body.append(element);
        Object.assign(element.style, { position: 'fixed', margin: '0', padding: '0', boxSizing: 'border-box', overflow: 'hidden', cursor: 'auto' });
        Object.assign(body.style, { position: 'absolute', left: '0', top: '0', width: `${window.innerWidth}px`, height: `${window.innerHeight}px` });
        body.hidden = false;
        setForm(element, 'cardOpen');
        element.setAttribute('role', 'dialog');
        element.setAttribute('aria-modal', 'true');
        element.tabIndex = -1;
        raise(element);
        off = wayOut({
            element,
            follow: (px) => { measure(); glide.at(1 - px / window.innerWidth); },
            stay: () => { void glide.to(1, ms); },
            out: () => shut(),
        });
        void glide.to(1, ms);
    };

    const shut = () => {
        if (getForm(element) !== 'cardOpen' || !off) return;
        off();
        off = null;
        measure();
        void glide.to(0, ms).then(() => {
            element.style.cssText = '-webkit-tap-highlight-color: transparent';
            face.style.cssText = '';
            body.hidden = true;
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
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') shut(); });
    // 「[Opus 5.6] The screen turned, or grew: it is the screen still.」
    window.addEventListener('resize', () => {
        if (getForm(element) !== 'cardOpen' || !off) return;
        Object.assign(body.style, { width: `${window.innerWidth}px`, height: `${window.innerHeight}px` });
        glide.at(glide.part);
    });

    rest();
    return { element, body, open, shut, onGrown: (tell) => { told.push(tell); } };
}

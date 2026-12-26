/**
 * Stacking order for open elements.
 *
 * prepareMorphTo writes one z-index for every window, so which window sits on
 * top is DOM order and clicking cannot change it. This hands out an
 * increasing value instead, so the last one touched is the one in front.
 */

import { getTrayZIndex } from '../config';

// Above the panel layer, below the tray (configureElements({ trayZIndex })).
const BASE = 10002;

let top = BASE;

// "it's supposed to stay at highest z-level"
// 「[Opus 5.6] Over the windows, an open card, the tray and the menu; and among those that stay, the last one touched is in front.」
const ON_TOP = 2000000000;
let topmost = ON_TOP;
const staying = new WeakSet<HTMLElement>();

/** 「[Opus 5.6] Whether an element stays over everything, as its Element asks (staysOnTop). Said before it is raised.」 */
export function keepOnTop(element: HTMLElement, asks: boolean): void {
    if (asks) staying.add(element);
    else staying.delete(element);
}

/** 「[Opus 5.6] What is said from in an element that stays, stays with it: a tooltip is on the body, not in what it is of.」 */
export function staysWith(element: HTMLElement, from: globalThis.Element): void {
    for (let at: globalThis.Element | null = from; at; at = at.parentElement) {
        if (staying.has(at as HTMLElement)) { staying.add(element); return; }
    }
}

/** 「[Opus 5.6] The level a form opens at, unless the element stays over everything.」 */
export function standAt(element: HTMLElement, zIndex: string): void {
    if (staying.has(element)) raise(element);
    else element.style.zIndex = zIndex;
}

/**
 * Bring an element to the front.
 *
 * A plain inline value is enough: the morph class leaves the element at morph
 * commit, so no host rule outranks this.
 */
export function raise(element: HTMLElement): void {
    if (staying.has(element)) { element.style.zIndex = String(++topmost); return; }
    // A window never reaches the tray, however often it is touched.
    top = Math.min(top + 1, getTrayZIndex() - 1);
    element.style.zIndex = String(top);
}

// Which elements already answer a press. An element is one element for its whole
// life (AXIOMAS.md), so it is opened, minimized and opened again on the same
// one — without this, every reopen left another pair of listeners on it.
const wired = new WeakSet<HTMLElement>();

/** Raise on press, before anything else reads the stack. Wired once per element. */
export function raiseOnInteract(element: HTMLElement): void {
    if (wired.has(element)) return;
    wired.add(element);
    element.addEventListener('mousedown', () => raise(element), { capture: true });
    element.addEventListener('touchstart', () => raise(element), { capture: true, passive: true });
}

/** The value the next raise will use. Exposed for tests. */
export function currentTop(): number {
    return top;
}

/** Back to the base. Tests only — nothing in the runtime resets the stack. */
export function resetZOrder(): void {
    top = BASE;
    topmost = ON_TOP;
}

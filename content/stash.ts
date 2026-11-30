/**
 * DOM Content Stash — preserves element identity across form morphs.
 *
 * Instead of destroying children with innerHTML = '', forms
 * stash them off-DOM in a DocumentFragment. On next maximize, the
 * stashed content is restored — same DOM nodes, same event handlers,
 * same scroll positions.
 *
 * WeakMap: stash is GC'd when the element is GC'd (page refresh, element close).
 */

import { removeWindowControls } from '../forms/title-bar-controls';
import { disarmContentWatch } from './watch';
import { openingLeft } from './opening';

const stash = new WeakMap<HTMLElement, DocumentFragment>();

/**
 * Stash all children off-DOM, stripping form chrome first.
 * After this call the element is empty (ready for tray-dot state).
 */
export function stashContent(element: HTMLElement): void {
    // 1. Disconnect ResizeObserver if present
    const resizeObserver = (element as any).__resizeObserver;
    if (resizeObserver && typeof resizeObserver.disconnect === 'function') {
        resizeObserver.disconnect();
        delete (element as any).__resizeObserver;
    }

    // 2. End any content watch: a body on its way to the tray is not a body
    //    that failed to draw, and the deadline must not fire into a stash.
    disarmContentWatch(element);
    // 「[Opus 5.5] An opening still going ends here: on its way to the tray, it was not opened (content/opening.ts).」
    openingLeft(element);

    // 3. Strip form-added window controls from any title bar
    const titleBar = element.querySelector('.title-bar') as HTMLElement | null;
    if (titleBar) {
        removeWindowControls(titleBar);
    }

    // 4. Move all children into a DocumentFragment
    const fragment = document.createDocumentFragment();
    while (element.firstChild) {
        fragment.appendChild(element.firstChild);
    }

    // 5. Store
    stash.set(element, fragment);
}

/**
 * Restore stashed children into the element.
 * Returns true if stash existed and was restored, false otherwise.
 */
export function restoreContent(element: HTMLElement): boolean {
    const fragment = stash.get(element);
    if (!fragment) return false;

    element.appendChild(fragment); // DocumentFragment empties itself on append
    stash.delete(element);
    return true;
}

/**
 * The body waiting in the stash, still in it: what a window coming back is measured by.
 * Asking the element to render again instead hands back a body that may be this one
 * (an element that builds its body once), pulled out of the stash and lost.
 */
export function stashedBody(element: HTMLElement): HTMLElement | null {
    const fragment = stash.get(element);
    if (!fragment) return null;
    return (Array.from(fragment.children).find((child) => !child.classList.contains('title-bar')) as HTMLElement | undefined) ?? null;
}

/** Check whether a stash exists for this element. */
export function hasStash(element: HTMLElement): boolean {
    return stash.has(element);
}

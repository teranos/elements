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

/** px: this near its end, a box was read to its end, for a scroller whose height is not a whole pixel. */
const AT_END = 2;

// 「[Opus 5.5] Where a scrolled box in the body stood when it was stashed. A box off the page keeps no scroll: put back,」
// 「[Opus 5.5] it stands at 0, and a chat read to its newest line opened again at its top.」
interface Stood { box: HTMLElement; top: number; left: number; atEnd: boolean }
const stoodAt = new WeakMap<HTMLElement, Stood[]>();

/** A box being put back as it grows: where to, where it has got, and how to stop. One putting back at a time, the newest. */
interface PuttingBack { stood: Stood; got: { top: number; left: number }; stop: () => void }
const puttingBack = new WeakMap<HTMLElement, PuttingBack>();

function standingOf(element: HTMLElement): Stood[] {
    const stood: Stood[] = [];
    for (const box of Array.from(element.querySelectorAll<HTMLElement>('*'))) {
        // 「[Opus 5.5] Still being put back: the newer putting back takes over from this one. Where it cannot scroll yet,」
        // 「[Opus 5.5] where it was going is where it stands; where it can, where it is now is, whoever moved it there.」
        const pending = puttingBack.get(box);
        if (pending) {
            pending.stop();
            // 「[Opus 5.6] Nobody moved it since: it is still on its way, and a window settling before the ResizeObserver」
            // 「[Opus 5.6] has said the box grew took that for the top, and a chat read to its newest line opened at its top.」
            if (!canStand(pending.stood) || !movedSince(pending)) { stood.push(pending.stood); continue; }
        }
        if (box.scrollTop === 0 && box.scrollLeft === 0) continue;
        const down = box.scrollHeight - box.clientHeight;
        // 「[Opus 5.5] At its end only if it scrolls down at all: a strip that scrolls only sideways is at no end.」
        stood.push({ box, top: box.scrollTop, left: box.scrollLeft, atEnd: down > AT_END && down - box.scrollTop <= AT_END });
    }
    return stood;
}

/** Puts a box where it stood: at its end if it was read to its end, at once (a smooth scroller would animate from 0). */
function put({ box, top, left, atEnd }: Stood): void {
    const at = { top: atEnd ? box.scrollHeight : top, left };
    if (typeof box.scrollTo === 'function') box.scrollTo({ ...at, behavior: 'instant' });
    else { box.scrollTop = at.top; box.scrollLeft = at.left; }
}

/** Whether a box can scroll on each axis it was scrolled on. */
function canStand({ box, top, left, atEnd }: Stood): boolean {
    const down = box.scrollHeight - box.clientHeight;
    const across = box.scrollWidth - box.clientWidth;
    return ((top === 0 && !atEnd) || down > AT_END) && (left === 0 || across > 0);
}

/** 「[Opus 5.6] Whether a box was moved from where putting it back got it: a box that shrank clamps, and was not moved.」 */
function movedSince({ stood: { box }, got }: PuttingBack): boolean {
    const top = Math.min(got.top, Math.max(0, box.scrollHeight - box.clientHeight));
    const left = Math.min(got.left, Math.max(0, box.scrollWidth - box.clientWidth));
    return Math.abs(box.scrollTop - top) > 1 || Math.abs(box.scrollLeft - left) > 1;
}

/** Whether a box stands where it stood, on each axis it was scrolled on: one that cannot scroll there yet stands nowhere. */
function standing({ box, top, left, atEnd }: Stood): boolean {
    const down = box.scrollHeight - box.clientHeight;
    const across = box.scrollWidth - box.clientWidth;
    const downStands = atEnd ? down > AT_END && down - box.scrollTop <= AT_END
        : top === 0 || (down > 0 && Math.abs(box.scrollTop - top) <= 1);
    const acrossStands = left === 0 || (across > 0 && Math.abs(box.scrollLeft - left) <= 1);
    return downStands && acrossStands;
}

/** What a person does in a box that is theirs, not the stash's: it stops putting the box back. */
const TAKEN = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/**
 * 「[Opus 5.5] Puts a box back where it stood. A body put back before its element is laid out as what it opens」
 * 「[Opus 5.5] as (a button's, carried into its window) cannot scroll yet: it is put back again as it grows,」
 * 「[Opus 5.5] until it stands there or the person takes it.」
 */
function standAgain(stood: Stood): void {
    const { box } = stood;
    puttingBack.get(box)?.stop();
    put(stood);
    if (standing(stood) || typeof ResizeObserver === 'undefined') return;
    const got = { top: box.scrollTop, left: box.scrollLeft };
    const growing = new ResizeObserver(() => {
        put(stood);
        got.top = box.scrollTop;
        got.left = box.scrollLeft;
        if (standing(stood)) stop();
    });
    const stop = () => {
        growing.disconnect();
        for (const kind of TAKEN) box.removeEventListener(kind, stop);
        if (puttingBack.get(box)?.stop === stop) puttingBack.delete(box);
    };
    for (const kind of TAKEN) box.addEventListener(kind, stop, { passive: true });
    puttingBack.set(box, { stood, got, stop });
    growing.observe(box);
}

/**
 * 「[Opus 5.5] Runs change, and puts each scrolled box in the element back where it stood before it. A form」
 * 「[Opus 5.5] that lays the element out again (a window settling to fit what it holds) leaves its body」
 * 「[Opus 5.5] unconstrained for a moment, and a box that cannot scroll stands at 0.」
 */
export function keepingScroll<T>(element: HTMLElement, change: () => T): T {
    const stood = standingOf(element);
    const changed = change();
    for (const box of stood) if (box.box.isConnected) standAgain(box);
    return changed;
}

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

    // 「[Opus 5.5] 4. Where each scrolled box stood, read while it is still on the page」
    stoodAt.set(element, standingOf(element));

    // 「[Opus 5.5] 5. Move all children into a DocumentFragment」
    const fragment = document.createDocumentFragment();
    while (element.firstChild) {
        fragment.appendChild(element.firstChild);
    }

    // 「[Opus 5.5] 6. Store」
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
    const stood = stoodAt.get(element) ?? [];
    stoodAt.delete(element);
    for (const box of stood) standAgain(box);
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

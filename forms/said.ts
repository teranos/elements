// 「[Opus 5.6] Said over the page: what a press could not do, where it is seen and moves nothing.」

// "The fact that things can jump from under your finger and allow you to mishit"
// 「[Opus 5.6] A line put between things pushes what is after it. This one is out of the flow, so every box stays where it is.」
// 「[Opus 5.6] Pressed, it goes, and what lies under it is not pressed.」

import { preventDrag } from '../canvas/drag';
import { sizeText } from '../text';
import { MEANS } from './press';

/** px between it and what it is said of. */
const APART = 4;

function pin(node: HTMLElement, styles: Record<string, string>): void {
    for (const [name, value] of Object.entries(styles)) node.style.setProperty(name, value, 'important');
}

/** 「[Opus 5.6] Read out, and drawn nowhere.」 */
export function unseen(node: HTMLElement): void {
    pin(node, { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', 'clip-path': 'inset(50%)', 'white-space': 'nowrap' });
}

/** 「[Opus 5.6] A failure's words, read out as they come, and not in the page yet.」 */
export function failure(err: unknown): HTMLElement {
    const line = document.createElement('div');
    line.textContent = err instanceof Error ? err.message : String(err);
    line.setAttribute('role', 'alert');
    sizeText(line, 'sm');
    return line;
}

/** 「[Opus 5.6] The part of the screen a node is seen in: the screen, less what each scroller around it cuts off.」 */
function seenIn(node: HTMLElement): { left: number; top: number; right: number; bottom: number } {
    const seen = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    for (let up = node.parentElement; up && up !== document.body && up !== document.documentElement; up = up.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(up);
        const cuts = (overflow: string) => overflow !== '' && overflow !== 'visible';
        const r = up.getBoundingClientRect();
        if (cuts(overflowX)) { seen.left = Math.max(seen.left, r.left); seen.right = Math.min(seen.right, r.right); }
        if (cuts(overflowY)) { seen.top = Math.max(seen.top, r.top); seen.bottom = Math.min(seen.bottom, r.bottom); }
    }
    return seen;
}

/** 「[Opus 5.6] What each line that is said over the page is said of.」 */
const saidOf = new Set<{ of: HTMLElement }>();

/**
 * 「[Opus 5.6] Draws a line already in the page over it: under `of`, above it where there is no room under, or across its head.」
 * 「[Opus 5.6] `gone` is called when the line itself is pressed, or Escape is while the focus is in `of`. Returns what takes the line away, and stops following the page for it.」
 */
export function sayOver(line: HTMLElement, of: HTMLElement, gone: () => void, where: 'by' | 'head' = 'by'): () => void {
    // 「[Opus 5.6] MEANS.no reads 4.5 to 1 on black and not on every ground it lies over, so it brings its own.」
    pin(line, {
        position: 'absolute',
        left: '0px',
        top: '0px',
        width: 'max-content',
        margin: '0',
        'box-sizing': 'border-box',
        'z-index': '3',
        padding: '4px 8px',
        border: `1px solid ${MEANS.no}`,
        'border-radius': '2px',
        'background-color': '#000000',
        color: MEANS.no,
        'font-family': 'var(--font-mono, monospace)',
        'overflow-wrap': 'anywhere',
        'user-select': 'text',
        cursor: 'pointer',
    });
    preventDrag(line);
    line.addEventListener('click', (e) => {
        e.stopPropagation();
        // 「[Opus 5.6] Its words picked out to copy are not a press on it.」
        const picked = typeof getSelection === 'function' ? getSelection() : null;
        if (picked && !picked.isCollapsed && line.contains(picked.anchorNode)) return;
        gone();
    });

    // 「[Opus 5.6] As a pill's (forms/pill.ts): it is the innermost thing open, and what is around it does not hear the Escape.」
    // 「[Opus 5.6] Of two said one inside the other, it is the inner one's: the other hears it at the window too, and leaves it.」
    const own = { of };
    const escape = (e: KeyboardEvent) => {
        const at = document.activeElement;
        if (e.key !== 'Escape' || !of.contains(at)) return;
        if (Array.from(saidOf).some((other) => other.of !== of && of.contains(other.of) && other.of.contains(at))) return;
        e.stopImmediatePropagation();
        e.preventDefault();
        gone();
    };

    // 「[Opus 5.6] Told at once as it is put in the page, or taken out with what held it and not by whoever said it: its size is none then.」
    const watch = typeof ResizeObserver === 'function' ? new ResizeObserver(() => follow()) : null;
    let following = false;
    const follow = () => {
        if (!line.isConnected) {
            still();
            return;
        }
        if (following) return;
        following = true;
        saidOf.add(own);
        place();
        document.addEventListener('scroll', place, { capture: true, passive: true });
        window.addEventListener('resize', place);
        window.addEventListener('keydown', escape, true);
    };
    const still = () => {
        following = false;
        saidOf.delete(own);
        document.removeEventListener('scroll', place, true);
        window.removeEventListener('resize', place);
        window.removeEventListener('keydown', escape, true);
    };
    let above: boolean | null = null;
    const place = () => {
        if (!line.isConnected) {
            still();
            return;
        }
        const seen = seenIn(line);
        // 「[Opus 5.6] In a canvas drawn at another size, a px of the style is not a px of the screen.」
        const scale = line.offsetWidth ? line.getBoundingClientRect().width / line.offsetWidth || 1 : 1;
        pin(line, { 'max-width': `${Math.max(0, seen.right - seen.left - 2 * APART) / scale}px` });
        const at = of.getBoundingClientRect();
        const is = line.getBoundingClientRect();
        const left = Math.max(seen.left + APART, Math.min(at.left, seen.right - is.width - APART));
        let top: number;
        if (where === 'head') top = Math.max(at.top, seen.top);
        else {
            above ??= at.bottom + APART + is.height > seen.bottom && at.top - APART - is.height >= seen.top;
            top = above ? at.top - APART - is.height : at.bottom + APART;
        }
        pin(line, {
            left: `${parseFloat(line.style.left) + (left - is.left) / scale}px`,
            top: `${parseFloat(line.style.top) + (top - is.top) / scale}px`,
        });
    };
    follow();
    watch?.observe(line);
    return () => {
        watch?.disconnect();
        still();
        line.remove();
    };
}

/** 「[Opus 5.6] How a red field was written, how it was once red, what it said of itself, and how many say it is wrong.」 */
interface Red { by: number; said: string | null; was: string; red: Map<string, string> }
const reds = new WeakMap<HTMLElement, Red>();

/** 「[Opus 5.6] What is written on a node itself, by its name.」 */
const written = (node: HTMLElement): Map<string, string> => new Map(Array.from(node.style, (name) =>
    [name, `${node.style.getPropertyValue(name)}!${node.style.getPropertyPriority(name)}`]));

/**
 * "If the inputfield became red border, that communicates it."
 * 「[Opus 5.6] A border it has already, so nothing under it moves. The ring of the focus stands clear of it, or it would cover it.」
 * 「[Opus 5.6] Returns what takes this one's word back. Its host and any press may each say it is wrong: it is as it was once none does.」
 */
export function reddened(field: HTMLElement): () => void {
    const red: Red = reds.get(field) ?? {
        by: 0,
        said: field.getAttribute('aria-invalid'),
        was: field.style.cssText,
        red: new Map(),
    };
    reds.set(field, red);
    red.by++;
    pin(field, { 'border-color': MEANS.no, 'outline-offset': '2px' });
    field.setAttribute('aria-invalid', 'true');
    if (red.by === 1) red.red = written(field);
    let said = true;
    return () => {
        if (!said) return;
        said = false;
        if (--red.by > 0) return;
        reds.delete(field);
        if (red.said === null) field.removeAttribute('aria-invalid');
        else field.setAttribute('aria-invalid', red.said);
        // 「[Opus 5.6] As it was written, whole: a border whose colour is a variable's says no colour when it is asked for one.」
        // 「[Opus 5.6] What was written on it since stays.」
        const now = written(field);
        const since = Array.from(new Set([...red.red.keys(), ...now.keys()])).filter((name) => now.get(name) !== red.red.get(name))
            .map((name) => [name, field.style.getPropertyValue(name), field.style.getPropertyPriority(name)] as const);
        field.style.cssText = red.was;
        for (const [name, value, priority] of since) {
            if (value) field.style.setProperty(name, value, priority);
            else field.style.removeProperty(name);
        }
    };
}

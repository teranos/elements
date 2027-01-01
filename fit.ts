import { TITLE_PRESS, TITLE_INSET } from './forms/title-sizes';
import { AX } from './forms/ax';
import { COMPACT_WIDTH } from './compact';
import { SAY_PRESS, SAY_INSET } from './content/say-sizes';
import { CHRONOGRAPH_WIDTH } from './chronograph';

// "no element should have content that isnt accesible"
// Nothing in an element is wider than what holds it: text wraps even where a host said nowrap,
// a box is no wider than its holder, a row that runs out of room wraps rather than squeezing what
// is in it, a table divides the width it has (the package's own table is a box that scrolls sideways, and
// what in it must not break does not), and a grid's tracks give way before the edge does.
// "can't you just make them side scrollable like the graphs?"
// 「[Opus 5.5] The package's own Chronograph is never drawn smaller than chronograph draws it: its place scrolls sideways.」

/** What the fit decides, which a style attribute written important would otherwise keep. */
const FIT_PROPERTIES = ['white-space', 'text-wrap-mode', 'max-width', 'min-width', 'flex-wrap', 'table-layout',
    // "elements should own gaps right? So no consumers can disagree": the space between things is the package's (gap.ts).
    'gap', 'row-gap', 'column-gap', 'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'margin-block', 'margin-block-start', 'margin-block-end', 'margin-inline', 'margin-inline-start', 'margin-inline-end'];

/** What makes a button as wide as what it says, which a style attribute written important would otherwise keep. */
const BUTTON_PROPERTIES = ['width', 'flex', 'flex-grow', 'flex-basis'];

/** Inside an element, an important style attribute saying how wide is taken off; the element's own box is the form's. */
export function takeOffFit(node: Element): void {
    if (!(node instanceof HTMLElement) || node.dataset.elementId !== undefined) return;
    // 「[Opus 5.5] A press's box is PRESS_SIZES' (forms/press.ts), a say press's SAY_PRESS (content/say.ts), not what it says.」
    if (node.tagName === 'BUTTON' && node.dataset.press === undefined && node.dataset.sayPress === undefined) {
        for (const name of BUTTON_PROPERTIES) {
            if (node.style.getPropertyPriority(name) === 'important') node.style.removeProperty(name);
        }
    }
    for (const name of FIT_PROPERTIES) {
        if (node.style.getPropertyPriority(name) !== 'important') continue;
        // A row written to wrap already gives way, as the package's own say row is (content/say.ts).
        if (name === 'flex-wrap' && node.style.getPropertyValue(name).startsWith('wrap')) continue;
        node.style.removeProperty(name);
    }
}

// "ban unstyled inputfield"
// A field a host made by hand wears the field look all the same (forms/field.ts); the chat's field is its own (content/say.ts).
// 「[Opus 5.6] The row a chat's field is pinned in lets a finger through to what was said; what is in it takes it, the strip of pills too:」
// 「[Opus 5.6] iOS scrolls nothing that has pointer-events: none. The strip is named closely enough to win over a copy of this rule that」
// 「[Opus 5.6] still says none of it, whichever is later in the page.」
/** The package's fit for the elements `element` selects, laid into its layer by text.ts. */
export function fitRule(element: string): string {
    return `${element} * { text-wrap-mode: wrap !important; max-width: 100% !important; min-width: 0 !important; }
${element} [data-fit-wrapped] { flex-wrap: wrap !important; }
${element} button:not([data-element-id]):not([data-press]):not([data-say-press]):not([data-own-box]):not(.title-bar *) { width: fit-content !important; flex: 0 0 auto !important; }
${element} .title-bar:has(button) { padding-right: ${TITLE_INSET}px !important; }
${element} .title-bar button { box-sizing: border-box !important; width: ${TITLE_PRESS}px !important; height: ${TITLE_PRESS}px !important; min-width: ${TITLE_PRESS}px !important; padding: 0 !important; margin: 0 !important; flex: none !important; display: inline-grid !important; place-items: center !important; line-height: 1 !important; }
${element} .title-bar .title-bar-presses, ${element} .title-bar .window-controls { display: inline-flex !important; align-items: center !important; gap: ${TITLE_INSET}px !important; flex: none !important; margin-left: auto !important; }
${element} .title-bar .title-bar-presses + .window-controls { margin-left: ${TITLE_INSET}px !important; }
${element} :is([data-scroller="body"], [data-scroller="declared"]) button:not([data-element-id]):not([data-press]):not([data-say-press]):not([data-own-box]) { box-sizing: border-box !important; padding: 0.5em 1em !important; }
${element} [data-say-pinned] { pointer-events: none !important; }
${element} [data-say-pinned] > *, ${element} [data-say-pinned] [data-say-pills][data-scroller="sideways"], ${element} [data-say-pinned] [data-say-pills] > *, ${element} [data-say-pinned][data-say-box], ${element} [data-say-pinned][data-say] { pointer-events: auto !important; }
${element} [data-say-box] [data-say] { color: inherit; }
${element} [data-say-box] [data-say] { outline: none; }
${element} [data-say-box]:focus-within { outline: 2px solid currentColor; outline-offset: 2px; }
${element} :is(input, textarea)::placeholder { color: color-mix(in srgb, currentColor 65%, transparent); }
${element} [data-pill-moving] { box-sizing: border-box !important; border-radius: ${SAY_PRESS / 2 + SAY_INSET}px !important; padding: ${SAY_INSET}px !important; }
${element} [data-form="pill"]:not([hidden]):not([data-pill-moving]) { display: inline-flex !important; align-items: center !important; box-sizing: border-box !important; border-radius: 9999px !important; padding: 0.5em 1em !important; cursor: pointer; }
${element} [data-say-pills] { display: flex !important; }
${element} [data-say-pills]:not(:has(> :not([hidden]))) { display: none !important; }
${element} [data-say-pills] > [data-form="pill"] { flex: 0 0 auto !important; }
${element} :where([data-say-pinned] [data-say-pills] > :is([data-form="pill"], [data-form="pillOpen"])) { background-color: var(--say-surface); }
${element} [data-form="pillOpen"]:not([data-pill-moving]) { display: block !important; box-sizing: border-box !important; width: 100% !important; border-radius: ${SAY_PRESS / 2 + SAY_INSET}px !important; padding: ${SAY_INSET}px !important; }
${element} [data-say-press] { box-sizing: border-box !important; width: ${SAY_PRESS}px !important; height: ${SAY_PRESS}px !important; padding: 0 !important; border-radius: 50% !important; flex: none !important; margin: 0 !important; display: inline-grid !important; place-items: center !important; }
${element} button[data-fit-even]:not([data-element-id]):not([data-press]):not([data-say-press]) { min-width: var(--fit-even) !important; }
${element} table:not(.element-table) { table-layout: fixed !important; width: 100% !important; }
${element} svg.chronograph { min-width: ${CHRONOGRAPH_WIDTH}px !important; max-width: none !important; }
${element} .element-table, ${element} .element-table * { overflow-wrap: break-word !important; }
@media ${COMPACT_WIDTH} {
${[1, 2, 3, 4].map((place) => `${element} .element-table[data-regular~="${place}"] > :is(thead, tbody, tfoot) > tr > :nth-child(${place}) { display: none !important; }`).join('\n')}
}
${element} .element-table :is(.element-did, .element-time, .element-pill, th) { text-wrap-mode: nowrap !important; overflow-wrap: normal !important; }
${element} input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]):not([type="hidden"]), ${element} textarea:not([data-say]), ${element} select { background-color: ${AX.ground} !important; color: ${AX.ink} !important; border: 2px solid ${AX.frame} !important; border-radius: 2px !important; }`;
}

/** A flex row whose content runs past it, or that squeezes what is in it below what that holds, wraps, once. Measured, so only on a page. */
export function wrapRows(scroller: HTMLElement): void {
    for (const node of Array.from(scroller.querySelectorAll<HTMLElement>('*'))) {
        // Once: a wrapped row would measure as fitting, and unwrapped it would not.
        if (node.dataset.fitWrapped !== undefined) continue;
        // 「[Opus 5.5] What the package says scrolls sideways (a strip of pills, a table) is dragged, not wrapped.」
        if (node.closest('[data-scroller="sideways"]')) continue;
        const style = getComputedStyle(node);
        if (!style.display.includes('flex') || !style.flexDirection.startsWith('row')) continue;
        const squeezed = Array.from(node.children).some((child) => child.scrollWidth > child.clientWidth + 1);
        if (node.scrollWidth <= node.clientWidth + 1 && !squeezed) continue;
        node.dataset.fitWrapped = '';
        // "buttons in row's should be consistnetly placed and alligned"
        // The rows of one list wrap together.
        for (const sibling of Array.from(node.parentElement?.children ?? [])) {
            if (sibling instanceof HTMLElement && sibling !== node && sameShape(sibling, node)) sibling.dataset.fitWrapped = '';
        }
    }
}

// "buttons not being the same size SUCKS"
/** The presses of one list are as wide as its widest says: buttons stacked in one holder, or the one button of each row. Measured, so only on a page. */
export function evenButtons(scroller: HTMLElement): void {
    const lists = new Map<HTMLElement, HTMLButtonElement[]>();
    for (const button of Array.from(scroller.querySelectorAll<HTMLButtonElement>('button:not([data-element-id]):not([data-press]):not([data-say-press])'))) {
        const list = listOf(button);
        if (!list) continue;
        lists.set(list, [...(lists.get(list) ?? []), button]);
    }
    for (const [list, buttons] of lists) {
        if (buttons.length < 2) continue;
        const widest = `${Math.ceil(Math.max(...buttons.map(says)))}px`;
        // Written only when it changes: the watch looks again at every style written (content/scroll.ts).
        if (list.style.getPropertyValue('--fit-even') !== widest) list.style.setProperty('--fit-even', widest);
        for (const button of buttons) if (button.dataset.fitEven === undefined) button.dataset.fitEven = '';
    }
}

/** The list a button is a press of: its holder when that stacks two or more, or the list its holder is one row of. */
function listOf(button: HTMLButtonElement): HTMLElement | undefined {
    const holder = button.parentElement;
    if (!holder) return undefined;
    const presses = Array.from(holder.children).filter((child) => child.tagName === 'BUTTON');
    if (presses.length > 1) {
        const style = getComputedStyle(holder);
        return style.display.includes('flex') && style.flexDirection.startsWith('row') ? undefined : holder;
    }
    const list = holder.parentElement;
    if (!list) return undefined;
    const rows = Array.from(list.children).filter((row) => row.tagName === holder.tagName && row.className === holder.className
        && Array.from(row.children).filter((child) => child.tagName === 'BUTTON').length === 1);
    return rows.length > 1 ? list : undefined;
}

/** How wide a button's own words make it, whatever width it was given. */
function says(button: HTMLButtonElement): number {
    const words = document.createRange();
    words.selectNodeContents(button);
    const style = getComputedStyle(button);
    return words.getBoundingClientRect().width + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight)
        + parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
}

/** A row of the same list: the same tag and classes, laid out as a row, and as many things in it when it has no class. */
function sameShape(a: HTMLElement, b: HTMLElement): boolean {
    if (a.tagName !== b.tagName || a.className !== b.className) return false;
    const style = getComputedStyle(a);
    if (!style.display.includes('flex') || !style.flexDirection.startsWith('row')) return false;
    return b.className !== '' || a.children.length === b.children.length;
}

/** How far the fit moved a placed box, to take back exactly that before it measures again. */
const SHIFTED = 'fitShifted';

// A box a host placed absolutely past the scroller's edge is moved in by as much as it reaches past,
// as a window is held on its screen; `translate` composes with whatever transform the host wrote.
export function bringInside(scroller: HTMLElement): void {
    const room = scroller.getBoundingClientRect();
    for (const node of Array.from(scroller.querySelectorAll<HTMLElement>('*'))) {
        if (getComputedStyle(node).position !== 'absolute') continue;
        // Inside the box it is placed in, as far as that box stands inside the scroller.
        const held = node.offsetParent instanceof HTMLElement && scroller.contains(node.offsetParent)
            ? node.offsetParent.getBoundingClientRect() : room;
        const edge = { left: Math.max(held.left, room.left), right: Math.min(held.right, room.right), width: 0 };
        edge.width = edge.right - edge.left;
        // Where the host placed it: where it stands, less what the fit moved it.
        const moved = Number(node.dataset[SHIFTED] ?? '0');
        const r = node.getBoundingClientRect();
        const left = r.left - moved;
        const right = r.right - moved;
        const by = r.width === 0 || r.width > edge.width ? 0
            : left < edge.left ? Math.round(edge.left - left)
            : right > edge.right ? Math.round(edge.right - right) : 0;
        // Written only when it changes: the watch looks again at every style written (content/scroll.ts).
        if (by === moved) continue;
        if (by === 0) {
            node.style.removeProperty('translate');
            delete node.dataset[SHIFTED];
        } else {
            node.style.setProperty('translate', `${by}px 0`, 'important');
            node.dataset[SHIFTED] = String(by);
        }
    }
}

/**
 * A grid wider than its holder takes its tracks as written, which no rule outranks: each track is
 * loosened to give way down to nothing, as far as the room asks. Measured, so only on a page.
 * Reports whether any was loosened.
 */
export function loosenGrids(scroller: HTMLElement): boolean {
    let loosened = false;
    for (const node of Array.from(scroller.querySelectorAll<HTMLElement>('*'))) {
        const display = getComputedStyle(node).display;
        if (!display.includes('grid')) continue;
        // Wider than its holder, or written tracks that fill it exactly and leave an auto track at nothing.
        const squeezed = Array.from(node.children).some((cell) => cell.scrollWidth > cell.clientWidth + 1);
        if (node.scrollWidth <= node.clientWidth + 1 && !squeezed) continue;
        // Once: the watch looks again at every style written (content/scroll.ts).
        if (node.dataset.fitLoosened !== undefined) continue;
        const tracks = getComputedStyle(node).gridTemplateColumns.split(' ').filter((track) => track !== '' && track !== 'none');
        if (tracks.length === 0) continue;
        // Each track keeps its share of the width as written; one the overflow squeezed to nothing has its content back.
        const loose = tracks.map((track) => parseFloat(track) > 0 ? `minmax(0, ${parseFloat(track)}fr)` : 'auto');
        node.style.setProperty('grid-template-columns', loose.join(' '), 'important');
        node.dataset.fitLoosened = '';
        loosened = true;
    }
    return loosened;
}

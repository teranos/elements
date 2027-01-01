// Press: Button Form's variation that does what it says, once or in two stages, rather than opens.
// Part of the element it sits in, never a second element in it; why it is built this way is the README's Boundary.

import { preventDrag } from '../canvas/drag';
import { sizeText, TEXT_SIZES, type TextSize } from '../text';
import type { Form } from '../form';

/** 「[Opus 5.6] What an outline says, yes, no or neither, in the colours its host gives (examples/colours.css). The approvals' options wear it too.」 */
export const MEANS: Readonly<{ yes: string; no: string; neither: string }> =
    Object.freeze({ yes: 'var(--elements-yes,#fff)', no: 'var(--elements-no,#fff)', neither: '#fff' });

/** 「[Opus 5.6] The words on it, where it is a fill.」 */
export const ON_MEANS: Readonly<{ yes: string; no: string; neither: string }> =
    Object.freeze({ yes: 'var(--elements-on-yes,#000)', no: 'var(--elements-on-no,#000)', neither: '#000' });

import { AX } from './ax';
import { failure, reddened, sayOver, unseen } from './said';
import { getWindowBorderRadius } from '../config';
export { AX };

// 「[Opus 5.5] CodeRabbit on #115: faded to 0.4, a held press read 3.32 to 1. "A colour that fails it is fixed, never excused."」
/** What a press held back, or an option not yet to be chosen, is drawn in. */
export const HELD = 'var(--elements-held,#999999)';

/** How long an armed press waits for its second press before it is at rest again. */
export const ARMED_FOR_MS = 5000;

interface Said {
    /** Its name: data-press, and what a failure beside it is said for. */
    id: string;
    /** What it says. With a mark, its name, read out and not shown. */
    title: string;
    /** Worn instead of the title's words: a drawn mark, or a glyph. */
    mark?: SVGSVGElement | string;
    /** What a press does. A throw is said beside the press. */
    does: () => void | Promise<void>;
}

/** One press does it. It cannot be irrevocable, or create: that is a second stage's to say. */
export interface OnePress extends Said {
    again?: never;
    irrevocable?: never;
    creates?: never;
    armedForMs?: never;
    square?: never;
    circle?: never;
}

// "the square buttons you know, each with their logo and so on,"

/** One press, square, wearing its mark and saying nothing: its title is its name, read out and on a hover. */
export interface SquarePress extends Said {
    square: true;
    mark: SVGSVGElement | string;
    again?: never;
    irrevocable?: never;
    creates?: never;
    armedForMs?: never;
    circle?: never;
}

// "two circle buttons could represent the respective meanings ios already uses"

/** One press, round, wearing its mark, as the circle button does (teranos/circle-button): glass, over whatever it lies on. */
export interface CirclePress extends Said {
    circle: true;
    mark: SVGSVGElement | string;
    again?: never;
    irrevocable?: never;
    creates?: never;
    armedForMs?: never;
    square?: never;
}

/** The first press arms and says what the second does; the second does it. */
interface Second extends Said {
    /** What the second press does, said beside the press once armed, after the word again. */
    again: string;
    /** Default ARMED_FOR_MS. */
    armedForMs?: number;
    square?: never;
    circle?: never;
}

/** The second press can be undone: armed, it stays white. */
export interface UndoablePress extends Second {
    irrevocable?: never;
    creates?: never;
}

/** The second press cannot be undone: armed, it is red. */
export interface IrrevocablePress extends Second {
    irrevocable: true;
    creates?: never;
}

/** The second press creates something: armed, it is green and shimmers. */
export interface CreatingPress extends Second {
    creates: true;
    irrevocable?: never;
}

export type TwoPress = UndoablePress | IrrevocablePress | CreatingPress;

export type Press = OnePress | TwoPress | SquarePress | CirclePress;

export interface PressHandle {
    element: HTMLButtonElement;
    /**
     * 「[Opus 5.6] Held back, and why: pressed, it says why beside it. null lets it be pressed again.」
     * 「[Opus 5.6] With `instead`, pressed it does that and writes nothing: what it waits for shows itself. Why is a screen reader's.」
     * 「[Opus 5.6] False from it is that nothing shows it: then why is said, as without it.」
     */
    hold: (why: string | null, instead?: () => boolean | void) => void;
}

export interface SquareHandle extends PressHandle {
    /** Picked out of the ones beside it: it keeps the colours its mark otherwise has only under a hover. */
    pick: (is: boolean) => void;
}

// "foutmeding at the inputfield makes sense for example"

/** What a press could not do because of a field: thrown from does, that field's border is red. 「[Opus 5.6] Its words are read out, and drawn nowhere.」 */
export class AtField extends Error {
    constructor(readonly field: HTMLElement, message: string) {
        super(message);
        this.name = 'AtField';
    }
}

/** Each saying's own id, for the field it is said at to point to. */
let sayings = 0;

// "I just want a preselection of sizes"
//
// A press is one of these boxes, and nothing in it decides how big it is: not its title, not what
// it is doing, not what it will say. Which box is the package's to pick, by the form the press
// stands in. Its title is held to two lines of it.

// "just generally speaking, these buttons are too big, i never liked the outline, and they can be as rounded as the other things"

/** px: every box a press can be, none shorter than a finger needs (44). */
export const PRESS_SIZES: Readonly<{
    sm: { readonly width: 104; readonly height: 44 };
    md: { readonly width: 128; readonly height: 44 };
    lg: { readonly width: 152; readonly height: 44 };
    square: { readonly width: 52; readonly height: 52 };
    circle: { readonly width: 52; readonly height: 52 };
}> = Object.freeze({
    sm: Object.freeze({ width: 104, height: 44 } as const),
    md: Object.freeze({ width: 128, height: 44 } as const),
    lg: Object.freeze({ width: 152, height: 44 } as const),
    square: Object.freeze({ width: 52, height: 52 } as const),
    circle: Object.freeze({ width: 52, height: 52 } as const),
});

/** A box from the set. */
export type PressSize = keyof typeof PRESS_SIZES;

/** Which box a press is, by the form of the element it stands in; null is no element, the bare page. */
const SIZE_IN: Readonly<Record<Form, PressSize>> = Object.freeze({
    dot: 'sm',
    proximity: 'sm',
    window: 'sm',
    panel: 'md',
    workspace: 'md',
    canvasPlaced: 'sm',
    canvasExpanded: 'md',
    cursor: 'sm',
    tooltip: 'sm',
    button: 'sm',
    pill: 'sm',
    pillOpen: 'sm',
    inputfield: 'sm',
    card: 'sm',
    cardOpen: 'md',
    menu: 'sm',
});

/** The box a press is in a form, or on the bare page. A square is square in every one. */
export function pressSizeFor(form: Form | null): PressSize {
    return form === null ? 'lg' : SIZE_IN[form];
}

const SIZE_RULE_ID = 'elements-press-size';

const boxed = (size: PressSize) =>
    `width: ${PRESS_SIZES[size].width}px !important; height: ${PRESS_SIZES[size].height}px !important;`;

/** 「[Opus 5.6] A square's outline, its ground when picked, and its ink: white, more of it or less.」 */
export const SQUARE: Readonly<{ line: string; lit: string; ground: string; hover: string; ink: string }> =
    Object.freeze({ line: 'rgba(255, 255, 255, 0.4)', lit: 'rgba(255, 255, 255, 0.53)', ground: 'rgba(255, 255, 255, 0.1)', hover: 'rgba(255, 255, 255, 0.06)', ink: 'rgba(255, 255, 255, 0.78)' });

// 「[Opus 5.6] Its look is a rule and not pinned on the node, because a hover is a rule's to say.」
// 「[Opus 5.6] A mark keeps its own colours, but it does not spend them on someone who is」
// 「[Opus 5.6] only looking. Reaching for one is what pays for it.」
function squareRule(): string {
    const it = '[data-press][data-press-square]';
    return `${it} { ${boxed('square')} padding: 0 !important; border: 1px solid ${SQUARE.line} !important; border-radius: 0 !important; cursor: pointer !important; color: ${SQUARE.ink} !important; background: transparent !important; -webkit-backdrop-filter: blur(7px) !important; backdrop-filter: blur(7px) !important; transition: border-color 160ms ease !important; }
${it}[data-picked] { border-color: ${SQUARE.lit} !important; background: ${SQUARE.ground} !important; }
${it}:hover { border-color: ${SQUARE.lit} !important; background: ${SQUARE.hover} !important; }
${it}:focus-visible { outline: 2px solid ${SQUARE.line} !important; outline-offset: 2px !important; }
${it}[aria-disabled="true"] { color: ${HELD} !important; }
${it} svg { display: block !important; filter: saturate(0) !important; opacity: 0.7 !important; transition: filter 200ms ease, opacity 200ms ease !important; }
${it}:is(:hover, :focus-visible, [data-picked]):not([aria-disabled="true"]) svg { filter: saturate(1) !important; opacity: 1 !important; }`;
}

// 「[Opus 5.6] The circle button's own (teranos/circle-button), as deep as it is once a person has come far: its mark is read on a picture too.」
function circleRule(): string {
    const it = '[data-press][data-press-circle]';
    return `${it} { ${boxed('circle')} padding: 0 !important; border: 1px solid #666666 !important; border-radius: 50% !important; cursor: pointer !important; color: #dfdfdf !important; background: rgba(6, 6, 6, 0.58) !important; -webkit-backdrop-filter: blur(7px) !important; backdrop-filter: blur(7px) !important; transition: border-color 200ms ease !important; }
${it}:hover { border-color: #fff !important; }
${it}:focus-visible { outline: 2px solid #fff !important; outline-offset: 2px !important; }
${it}[aria-disabled="true"] { color: ${HELD} !important; }
${it} svg { display: block !important; }`;
}

// Layered and important, as text sizes are: no host stylesheet or style attribute sizes a press.
// The bare page first, then the wide forms, then the narrow: a press in a window on a workspace is
// the window's, the later rule of two that both match.
const SIZE_RULE = `@layer elements {
[data-press] { box-sizing: border-box !important; ${boxed('lg')} min-height: 0 !important; max-height: none !important; padding: 0 8px !important; margin: 0 !important; flex: none !important; overflow: hidden !important; }
${(['md', 'sm'] as const).map((size) => {
    const forms = (Object.keys(SIZE_IN) as Form[]).filter((form) => SIZE_IN[form] === size);
    return `${forms.map((form) => `[data-form="${form}"] [data-press]`).join(', ')} { ${boxed(size)} }`;
}).join('\n')}
${squareRule()}
${circleRule()}
}`;

/** The boxes, in the page once. */
function holdPressSizes(): void {
    if (document.getElementById(SIZE_RULE_ID)) return;
    const style = document.createElement('style');
    style.id = SIZE_RULE_ID;
    style.textContent = SIZE_RULE;
    document.head.appendChild(style);
}

type Stage = 'rest' | 'armed' | 'doing';

const KEYS = new Set(['id', 'title', 'mark', 'does', 'again', 'irrevocable', 'creates', 'armedForMs', 'square', 'circle']);

/** 「[Opus 5.6] Armed to create: what its host fills it with, and the words on it. It shimmers lighter, whatever that is.」 */
export const CREATES: Readonly<{ fill: string; ink: string }> =
    Object.freeze({ fill: 'var(--elements-creates,#fff)', ink: 'var(--elements-on-creates,#000)' });

const SHIMMER = 'elements-press-shimmer';
const RUNS_OUT = 'elements-press-runs-out';

/** The shimmer's and the bar's keyframes, in the page once: an inline style can name an animation but not hold one. */
function holdKeyframes(): void {
    if (document.getElementById(SHIMMER)) return;
    const style = document.createElement('style');
    style.id = SHIMMER;
    style.textContent = `@keyframes ${SHIMMER} { from { background-position: 200% 0; } to { background-position: 0 0; } }`
        + ` @keyframes ${RUNS_OUT} { from { transform: scaleX(1); } to { transform: scaleX(0); } }`;
    document.head.appendChild(style);
}

const stillness = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What a caller with no types is stopped on, where the compiler stops a typed one. */
function refuse(press: Press): void {
    const said = press as unknown as Record<string, unknown>;
    const unknown = Object.keys(said).filter((key) => !KEYS.has(key));
    if (unknown.length) throw new TypeError(`a press has no ${unknown.join(', ')}; it says ${[...KEYS].join(', ')}`);
    if (typeof said.id !== 'string' || !said.id) throw new TypeError('a press has a name: its id');
    if (typeof said.title !== 'string' || !said.title) throw new TypeError(`press ${said.id} says nothing: it has no title`);
    if (typeof said.does !== 'function') throw new TypeError(`press ${said.id} does nothing`);
    if ('again' in said && (typeof said.again !== 'string' || !said.again)) {
        throw new TypeError(`press ${said.id}: a second stage says what it does`);
    }
    if (said.irrevocable !== undefined && !('again' in said)) {
        throw new TypeError(`press ${said.id}: a single press cannot be irrevocable; that is a second stage's to say`);
    }
    if (said.creates !== undefined && !('again' in said)) {
        throw new TypeError(`press ${said.id}: a single press cannot create; that is a second stage's to say`);
    }
    for (const shape of ['square', 'circle']) {
        if (!(shape in said)) continue;
        if (said[shape] !== true) throw new TypeError(`press ${said.id}: ${shape} is true, or not said`);
        if (!said.mark) throw new TypeError(`press ${said.id}: a ${shape} wears a mark`);
        if ('again' in said) throw new TypeError(`press ${said.id}: a ${shape} has one stage`);
    }
    if ('square' in said && 'circle' in said) throw new TypeError(`press ${said.id} is a square or a circle, not both`);
    if (said.creates !== undefined && said.irrevocable !== undefined) {
        throw new TypeError(`press ${said.id}: a second press creates, or cannot be undone, not both`);
    }
}

// Written important on the node itself: no stylesheet, layered or not, says otherwise.
function pin(node: HTMLElement, styles: Record<string, string>): void {
    for (const [name, value] of Object.entries(styles)) node.style.setProperty(name, value, 'important');
}

// Outside any element no rule of the package's sizes text, so a face says its size itself too.
function sized(node: HTMLElement, size: TextSize): void {
    sizeText(node, size);
    pin(node, { 'font-size': `${TEXT_SIZES[size]}px` });
}

// The title and its doing share the box's one cell; the one not shown is unseen.
function face(name: string, text: string): HTMLSpanElement {
    const span = document.createElement('span');
    span.dataset.face = name;
    span.textContent = text;
    pin(span, { display: 'block', 'grid-area': '1 / 1', margin: '0', padding: '0', 'line-height': '1.3' });
    return span;
}

/** A press, to put where a button goes. */
export function pressFrom(press: SquarePress): SquareHandle;
export function pressFrom(press: Press): PressHandle;
export function pressFrom(press: Press): SquareHandle {
    refuse(press);
    holdPressSizes();
    const two = press.again !== undefined;
    const square = press.square === true;
    /** 「[Opus 5.6] Its look is a rule's and not pinned on the node.」 */
    const shaped = square || press.circle === true;

    const element = document.createElement('button');
    element.type = 'button';
    // No form of its own: setForm would hold its text as an element's, and a press is part of one.
    element.dataset.press = press.id;
    // Rounded as a window is, with no outline, on whatever surface it stands on. Its box is PRESS_SIZES', from the page's rule.
    // Positioned, so the bar that runs out sits on its foot.
    pin(element, {
        display: 'inline-grid',
        'justify-items': 'center',
        'align-items': 'center',
        'text-align': 'center',
        'vertical-align': 'top',
        position: 'relative',
        ...(shaped ? {} : { 'border-width': '0', 'border-style': 'none', 'border-radius': getWindowBorderRadius() }),
        'font-family': 'var(--font-mono, monospace)',
        'font-weight': 'normal',
        'touch-action': 'manipulation',
    });
    if (shaped) {
        element.dataset[square ? 'pressSquare' : 'pressCircle'] = '';
        element.title = press.title;
    }
    preventDrag(element);

    const title = face('title', press.title);
    sized(title, 'md');
    // Two lines of the title at most: a box from the set is never made bigger by what it says.
    pin(title, { 'max-height': '2.6em', overflow: 'hidden', 'overflow-wrap': 'anywhere' });
    if (press.mark !== undefined) {
        title.replaceChildren(press.mark);
        element.setAttribute('aria-label', press.title);
    }
    // Drawn, not written: what the press says stays its title.
    const doing = face('doing', '');
    sized(doing, 'md');
    doing.setAttribute('aria-hidden', 'true');
    pin(doing, {
        width: '3ch',
        height: '1.3em',
        'font-family': 'var(--font-mono)',
        'background-image': 'radial-gradient(circle, currentColor 0.12em, transparent 0.14em)',
        'background-size': '1ch 100%',
        'background-repeat': 'repeat-x',
    });
    element.append(title, doing);

    // "To be clear that you're arming the button and can then press to confirm": armed, it is
    // filled, a bar runs out across its foot while it waits, and beside it is said what the second does.
    let runsOut: HTMLSpanElement | null = null;
    if (two) {
        // Out of the grid, so it never sizes the press.
        runsOut = document.createElement('span');
        runsOut.dataset.pressRunsOut = '';
        runsOut.setAttribute('aria-hidden', 'true');
        pin(runsOut, {
            position: 'absolute',
            left: '0',
            right: '0',
            bottom: '0',
            height: '3px',
            'transform-origin': 'left',
            'background-color': 'currentColor',
            'animation-duration': `${(press as TwoPress).armedForMs ?? ARMED_FOR_MS}ms`,
            'animation-timing-function': 'linear',
            'animation-fill-mode': 'forwards',
        });
        element.appendChild(runsOut);
    }

    let stage: Stage = 'rest';
    let held: string | null = null;
    let heldDoes: (() => boolean | void) | null = null;
    let disarm: ReturnType<typeof setTimeout> | undefined;
    let said: HTMLElement | null = null;
    let again: HTMLElement | null = null;

    const seen = (node: HTMLElement, shown: boolean) => pin(node, { visibility: shown ? 'visible' : 'hidden' });

    const show = () => {
        element.dataset.stage = stage;
        seen(title, stage !== 'doing');
        seen(doing, stage === 'doing');
        if (stage === 'armed' && again === null) {
            again = document.createElement('div');
            again.textContent = `again: ${(press as TwoPress).again}`;
            again.dataset.pressAgain = press.id;
            // 「[Fable 5.2] Armed, a press is filled and its bar runs out: that a second press confirms is seen. What it does is」
            // 「[Fable 5.2] said to a screen reader and written nowhere.」
            unseen(again);
            element.after(again);
        } else if (stage !== 'armed' && again !== null) {
            again.remove();
            again = null;
        }
        // 「[Opus 5.6] At rest one look whatever it does. Armed it is filled with what its outline says: its ink,」
        // 「[Opus 5.6] no's colour only when the second press cannot be undone, creates' and shimmering only when it creates.」
        const lit = stage === 'armed';
        const no = lit && press.irrevocable === true;
        const creates = lit && press.creates === true;
        const shimmers = creates && !stillness();
        if (lit && !stillness()) holdKeyframes();
        if (runsOut) {
            seen(runsOut, lit);
            pin(runsOut, { 'animation-name': lit && !stillness() ? RUNS_OUT : 'none' });
        }
        if (!shaped) pin(element, {
            'border-color': no ? MEANS.no : creates ? CREATES.fill : lit ? AX.ink : AX.frame,
            color: no ? ON_MEANS.no : creates ? CREATES.ink : lit ? '#000' : held !== null ? HELD : AX.ink,
            'background-color': no ? MEANS.no : creates ? CREATES.fill : lit ? AX.ink : AX.ground,
            'background-image': shimmers ? 'linear-gradient(110deg, transparent 0%, #ffffff66 40%, transparent 60%, #ffffff66 100%)' : 'none',
            'background-size': '200% 100%',
            'animation-name': shimmers ? SHIMMER : 'none',
            'animation-duration': '1.2s',
            'animation-timing-function': 'linear',
            'animation-iteration-count': 'infinite',
            opacity: '1',
        });
        // Never disabled: a disabled button takes no focus, and says nothing of why.
        element.setAttribute('aria-disabled', String(held !== null));
        element.setAttribute('aria-busy', String(stage === 'doing'));
    };

    // 「[Opus 5.6] What takes back all that was said of the last failure.」
    let away: (() => void) | null = null;

    // 「[Opus 5.6] Beside the press, not in it: what failed never changes the press's size.」
    // 「[Opus 5.6] Over the page, so nothing around it moves. A field's own is its red border.」
    const say = (err: unknown) => {
        said = failure(err);
        said.dataset.pressSaid = press.id;
        said.id = `elements-press-said-${++sayings}`;
        if (err instanceof AtField) {
            const { field } = err;
            const line = said;
            const unred = reddened(field);
            const described = () => (field.getAttribute('aria-describedby') ?? '').split(' ').filter((id) => id && id !== line.id);
            field.setAttribute('aria-describedby', [...described(), line.id].join(' '));
            unseen(line);
            field.after(line);
            away = () => {
                unred();
                // 「[Opus 5.6] Only its own: what else the field points to is another's.」
                const rest = described();
                if (rest.length) field.setAttribute('aria-describedby', rest.join(' '));
                else field.removeAttribute('aria-describedby');
                line.remove();
            };
        } else {
            element.after(said);
            away = sayOver(said, element, unsay);
        }
    };

    const unsay = () => {
        away?.();
        away = null;
        said = null;
    };

    const pressed = async () => {
        if (stage === 'doing') return;
        unsay();
        if (held !== null) {
            if (heldDoes !== null && heldDoes() !== false) return;
            say(held);
            // Said for the hold, so it goes when the hold does.
            said!.dataset.pressHeld = '';
            return;
        }
        if (two && stage === 'rest') {
            stage = 'armed';
            show();
            const ms = (press as TwoPress).armedForMs ?? ARMED_FOR_MS;
            disarm = setTimeout(() => {
                if (stage !== 'armed') return;
                stage = 'rest';
                show();
            }, ms);
            return;
        }
        clearTimeout(disarm);
        stage = 'doing';
        show();
        try {
            await press.does();
        } catch (err) {
            stage = 'rest';
            show();
            say(err);
            return;
        }
        stage = 'rest';
        show();
    };

    element.addEventListener('click', () => { void pressed(); });

    show();
    return {
        element,
        hold: (why, instead) => {
            held = why;
            heldDoes = why === null ? null : instead ?? null;
            if (heldDoes !== null) element.setAttribute('aria-description', why!);
            else element.removeAttribute('aria-description');
            // Why it was held is no longer so: said, it goes now, not at the next press.
            if (said?.dataset.pressHeld !== undefined) unsay();
            if (why !== null && heldDoes === null) element.title = why;
            else if (square) element.title = press.title;
            else element.removeAttribute('title');
            show();
        },
        pick: (is) => { element.toggleAttribute('data-picked', is); },
    };
}

// 「[Opus 5.6] The way out: one swipe, left to right, out of the deepest thing a person is in.」

// "Going deeper is going right. Coming out of it is swiping left to right."
// "the screen edge swipe behavior, it's all kind of like part of the same thing."
// 「[Opus 5.6] A card grown to the screen, a level gone into and the menu at the left each stand here while they are what the swipe is for;」
// 「[Opus 5.6] the last to come is the first to go. The numbers are QNTX Web's (ts/sidebar.ts), where the menu was.」

/** 「[Opus 5.6] Down is out of a picture that is the screen, as a phone's own pictures are.」 */
export type Way = 'right' | 'left' | 'down';

export interface Step {
    /** px the finger has gone, 0 and more, while it is down. */
    follow(px: number, way: Way): void;
    /** Let go far enough, or with a flick. */
    out(): void;
    /** Let go short of it. */
    stay(): void;
    /** The way it goes. Default: right. The menu, open, goes left. */
    towards?: Way | readonly Way[];
    /** What it is of. A finger on a window or a panel that does not hold this moves that. */
    element?: HTMLElement;
    /** Whether it can be gone out of now. Default: it can. */
    free?: () => boolean;
    /** px it has to go all the way. Default: the screen's width, or down it its height. */
    reach?: () => number;
}

/** Fraction of the way that, swiped past, takes a person out. */
const FAR = 1 / 3;
/** px/ms: a release this fast is a flick, and decides from shorter. */
const FLICK_SPEED = 0.5;
/** px: a flick shorter than this is a finger settling, not a flick. */
const FLICK_MIN = 24;
/** px: how far a finger moves before it is a swipe and not a tap. */
const SLOP = 6;

const steps: Step[] = [];
let listening = false;
/** 「[Opus 5.6] The one a finger is on now, and the way it goes: taken away, it is told nothing more, and that finger is for nothing else.」 */
let step: Step | null = null;
let way: Way | null = null;

/** Whether a finger set down here is this step's. A slider, a canvas and another element move themselves. */
function isFor(step: Step, on: Element | null): boolean {
    if (!on || step.free?.() === false) return false;
    if (on.closest('input, textarea, select, [data-switch], [data-canvas-id]')) return false;
    const held = on.closest<HTMLElement>('[data-form="window"], [data-form="panel"]');
    return !(held && !(step.element && held.contains(step.element)));
}

/** 「[Opus 5.6] A strip scrolled sideways moves itself, and so does what is scrolled down.」 */
function scrolled(on: Element | null, way: Way): boolean {
    for (let box = on; box && box !== document.body; box = box.parentElement) if ((way === 'down' ? box.scrollTop : box.scrollLeft) > 0) return true;
    return false;
}

const waysOf = (step: Step): readonly Way[] => (step.towards === undefined ? ['right'] : typeof step.towards === 'string' ? [step.towards] : step.towards);

function listen(): void {
    if (listening) return;
    listening = true;
    let on: Element | null = null;
    let x = 0, y = 0, at = 0, gone = 0;

    document.addEventListener('touchstart', (e) => {
        if (way && step) step.stay();
        step = null;
        way = null;
        const top = steps[steps.length - 1];
        on = e.target as Element;
        if (!top || e.touches.length !== 1 || !isFor(top, on)) return;
        step = top;
        x = e.touches[0]!.clientX;
        y = e.touches[0]!.clientY;
        at = performance.now();
        gone = 0;
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
        if (!step) return;
        if (e.touches.length !== 1) { if (way) step.stay(); step = null; way = null; return; }
        const across = e.touches[0]!.clientX - x, down = e.touches[0]!.clientY - y;
        const along = { right: across, left: -across, down };
        if (!way) {
            if (Math.abs(across) < SLOP && Math.abs(down) < SLOP) return;
            // 「[Opus 5.6] The way it goes most. Any other is what is there scrolling.」
            const most: Way | null = Math.abs(down) > Math.abs(across) ? (down > 0 ? 'down' : null) : across > 0 ? 'right' : across < 0 ? 'left' : null;
            if (!most || !waysOf(step).includes(most) || scrolled(on, most)) { step = null; return; }
            way = most;
        }
        e.preventDefault();
        gone = Math.max(0, along[way]);
        step.follow(gone, way);
    }, { passive: false });

    const end = () => {
        const was = step, went = way;
        step = null;
        way = null;
        if (!was || !went) return;
        const far = gone >= (was.reach?.() ?? (went === 'down' ? window.innerHeight : window.innerWidth)) * FAR;
        const flick = gone >= FLICK_MIN && gone / Math.max(1, performance.now() - at) >= FLICK_SPEED;
        if (far || flick) was.out(); else was.stay();
    };
    document.addEventListener('touchend', end);
    document.addEventListener('touchcancel', end);
}

/** What the next swipe is for, until what is returned is called. */
export function wayOut(mine: Step): () => void {
    listen();
    steps.push(mine);
    return () => {
        const i = steps.indexOf(mine);
        if (i >= 0) steps.splice(i, 1);
        if (step === mine) step = way = null;
    };
}

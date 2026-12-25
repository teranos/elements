// 「[Opus 5.6] The way out: one swipe, left to right, out of the deepest thing a person is in.」

// "Going deeper is going right. Coming out of it is swiping left to right."
// "the screen edge swipe behavior, it's all kind of like part of the same thing."
// 「[Opus 5.6] A card grown to the screen, a level gone into and the menu at the left each stand here while they are what the swipe is for;」
// 「[Opus 5.6] the last to come is the first to go. The numbers are QNTX Web's (ts/sidebar.ts), where the menu was.」

export interface Step {
    /** px the finger has gone, 0 and more, while it is down. */
    follow(px: number): void;
    /** Let go far enough, or with a flick. */
    out(): void;
    /** Let go short of it. */
    stay(): void;
    /** The way it goes. Default: right. The menu, open, goes left. */
    towards?: 'right' | 'left';
    /** What it is of. A finger on a window or a panel that does not hold this moves that. */
    element?: HTMLElement;
    /** px it has to go all the way. Default: the screen's width. */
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

/** Whether a finger set down here is this step's. A slider, a canvas, a strip scrolled sideways and another element move themselves. */
function isFor(step: Step, on: Element | null): boolean {
    if (!on) return false;
    if (on.closest('input, textarea, select, [data-switch], [data-canvas-id]')) return false;
    const held = on.closest<HTMLElement>('[data-form="window"], [data-form="panel"]');
    if (held && !(step.element && held.contains(step.element))) return false;
    for (let box: Element | null = on; box && box !== document.body; box = box.parentElement) if (box.scrollLeft > 0) return false;
    return true;
}

function listen(): void {
    if (listening) return;
    listening = true;
    let step: Step | null = null;
    let x = 0, y = 0, at = 0, gone = 0;
    let moving = false;

    document.addEventListener('touchstart', (e) => {
        if (moving && step) step.stay();
        step = null;
        moving = false;
        const top = steps[steps.length - 1];
        if (!top || e.touches.length !== 1 || !isFor(top, e.target as Element)) return;
        step = top;
        x = e.touches[0]!.clientX;
        y = e.touches[0]!.clientY;
        at = performance.now();
        gone = 0;
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
        if (!step) return;
        if (e.touches.length !== 1) { if (moving) step.stay(); step = null; moving = false; return; }
        const across = (e.touches[0]!.clientX - x) * (step.towards === 'left' ? -1 : 1);
        const down = Math.abs(e.touches[0]!.clientY - y);
        if (!moving) {
            if (Math.abs(across) < SLOP && down < SLOP) return;
            // 「[Opus 5.6] More down than across is what is there scrolling.」
            if (across <= 0 || down > across) { step = null; return; }
            moving = true;
        }
        e.preventDefault();
        gone = Math.max(0, across);
        step.follow(gone);
    }, { passive: false });

    const end = () => {
        const was = step;
        const swiped = moving;
        step = null;
        moving = false;
        if (!was || !swiped) return;
        const far = gone >= (was.reach?.() ?? window.innerWidth) * FAR;
        const flick = gone >= FLICK_MIN && gone / Math.max(1, performance.now() - at) >= FLICK_SPEED;
        if (far || flick) was.out(); else was.stay();
    };
    document.addEventListener('touchend', end);
    document.addEventListener('touchcancel', end);
}

/** What the next swipe is for, until what is returned is called. */
export function wayOut(step: Step): () => void {
    listen();
    steps.push(step);
    return () => {
        const i = steps.indexOf(step);
        if (i >= 0) steps.splice(i, 1);
    };
}

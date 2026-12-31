// 「[Opus 5.6] Gone into: a picture on the screen made larger where it is looked at, with two fingers, a wheel, a double tap or a key, and moved over.」

import { glideFrom } from './glide';

/** 「[Opus 5.6] How many times larger than the screen it goes.」 */
export const MOST = 8;
/** 「[Opus 5.6] How far a double tap goes in.」 */
const TAPPED = 3.5;
/** ms, and px: two taps in one place are one double tap. */
const TWICE = { within: 320, near: 40, still: 12 };
/** px an arrow moves it. */
const ARROW = 120;

export interface Zoomable {
    /** What it is moved over in: it scrolls, and says how large to its css as --zoom. */
    stage: HTMLElement;
    /** What is made larger in it. */
    picture: HTMLElement;
    /** Whether it is the screen now. */
    on(): boolean;
    /** It is larger or smaller, or moved. */
    told(): void;
}

export interface Zoom {
    /** Times as large as the screen, 1 and more. */
    readonly by: number;
    /** As large as said, and what is at a point of the screen stays at it. */
    put(next: number, x?: number, y?: number): void;
    /** As large as fits, at once. */
    back(): void;
    /** A key pressed on it. Whether it was for it. */
    key(e: KeyboardEvent): boolean;
}

const clamp = (n: number, least: number, most: number): number => Math.min(most, Math.max(least, n));

export function zoomFrom({ stage, picture, on, told }: Zoomable): Zoom {
    let zoom = 1;
    const put = (next: number, x = window.innerWidth / 2, y = window.innerHeight / 2) => {
        const was = picture.getBoundingClientRect();
        const across = clamp((x - was.left) / was.width, 0, 1), down = clamp((y - was.top) / was.height, 0, 1);
        zoom = clamp(next, 1, MOST);
        stage.style.setProperty('--zoom', String(zoom));
        const is = picture.getBoundingClientRect();
        stage.scrollLeft += is.left + across * is.width - x;
        stage.scrollTop += is.top + down * is.height - y;
        told();
    };

    // 「[Opus 5.6] A double tap goes in where it was, and out again. A mouse says a double click; a finger's two taps are counted here,」
    // 「[Opus 5.6] as not every phone says one.」
    const inOrOut = (x: number, y: number) => {
        if (!on()) return;
        const from = zoom, to = zoom > 1.5 ? 1 : TAPPED;
        void glideFrom(0, (part) => put(from * (to / from) ** part, x, y)).to(1, 260);
    };
    let by = '', tap = { at: 0, x: 0, y: 0 }, down = { x: 0, y: 0 };
    stage.addEventListener('pointerdown', (e) => { by = e.pointerType; down = { x: e.clientX, y: e.clientY }; });
    stage.addEventListener('pointerup', (e) => {
        if (e.pointerType === 'mouse' || !on() || Math.hypot(e.clientX - down.x, e.clientY - down.y) > TWICE.still) return;
        const now = { at: performance.now(), x: e.clientX, y: e.clientY };
        if (now.at - tap.at < TWICE.within && Math.hypot(now.x - tap.x, now.y - tap.y) < TWICE.near) {
            tap = { at: 0, x: 0, y: 0 };
            inOrOut(now.x, now.y);
        } else tap = now;
    });
    stage.addEventListener('dblclick', (e) => { if (by === 'mouse') inOrOut(e.clientX, e.clientY); });
    stage.addEventListener('wheel', (e) => {
        // 「[Opus 5.6] Gone into, a wheel moves it over the screen as it moves any page; pinched on a trackpad it says ctrl.」
        // 「[Opus 5.6] More across than down is not for going in: it is to the next one, where there is one.」
        if (!on() || !(e.ctrlKey || e.metaKey || (zoom === 1 && Math.abs(e.deltaY) > Math.abs(e.deltaX)))) return;
        e.preventDefault();
        put(zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), e.clientX, e.clientY);
    }, { passive: false });

    // 「[Opus 5.6] Two fingers.」
    let pinch: { far: number; zoom: number } | null = null;
    const two = (e: TouchEvent) => {
        const [a, b] = [e.touches[0]!, e.touches[1]!];
        return { far: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
    };
    stage.addEventListener('touchstart', (e) => { pinch = on() && e.touches.length === 2 ? { far: two(e).far, zoom } : null; }, { passive: true });
    stage.addEventListener('touchmove', (e) => {
        if (!pinch || e.touches.length !== 2) return;
        e.preventDefault();
        const now = two(e);
        put(pinch.zoom * (now.far / pinch.far), now.x, now.y);
    }, { passive: false });
    for (const end of ['touchend', 'touchcancel']) stage.addEventListener(end, () => { pinch = null; });

    // 「[Opus 5.6] A mouse takes hold of it; a finger scrolls it.」
    let hold: { x: number; y: number } | null = null;
    stage.addEventListener('pointerdown', (e) => {
        if (!on() || e.pointerType !== 'mouse' || zoom <= 1) return;
        hold = { x: e.clientX, y: e.clientY };
        stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', (e) => {
        if (!hold) return;
        stage.scrollLeft -= e.clientX - hold.x;
        stage.scrollTop -= e.clientY - hold.y;
        hold = { x: e.clientX, y: e.clientY };
    });
    for (const end of ['pointerup', 'pointercancel']) stage.addEventListener(end, () => { hold = null; });
    stage.addEventListener('scroll', () => told(), { passive: true });

    return {
        get by() { return zoom; },
        put,
        back() {
            if (zoom === 1) return;
            zoom = 1;
            stage.style.setProperty('--zoom', '1');
            stage.scrollTo(0, 0);
            told();
        },
        key(e) {
            const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
            if (way) { e.preventDefault(); stage.scrollBy({ left: way[0]! * ARROW, top: way[1]! * ARROW }); }
            else if (e.key === '+' || e.key === '=') put(zoom * 1.3);
            else if (e.key === '-') put(zoom / 1.3);
            else return false;
            return true;
        },
    };
}

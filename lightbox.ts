// 「[Opus 5.6] Lightbox: a picture that is the screen once pressed, gone into with two fingers, a wheel or a slider, and moved over.」

import { preventDrag } from './canvas/drag';
import { AX } from './forms/ax';
import { cardFrom, type CardHandle } from './forms/card';
import { pressFrom } from './forms/press';
import { sliderFrom } from './forms/slider';
import { glideFrom } from './glide';
import { holdTextSize } from './text';

export interface Lightbox {
    id: string;
    /** What it is called: read out. */
    title: string;
    /** The picture itself, there already: the same node on the page and on the screen. */
    picture: HTMLImageElement;
    /** How wide it is for its height. */
    ratio: number;
}

export interface LightboxHandle {
    /** The picture as it stands on the page, to put where it goes. */
    element: HTMLElement;
    retitle(title: string): void;
    /** It is shown no longer: shut, and deaf to the window. */
    dispose(): void;
}

/** 「[Opus 5.6] How many times larger than the screen it goes.」 */
const MOST = 8;
/** 「[Opus 5.6] How far a double tap goes in.」 */
const TAPPED = 3.5;
/** ms, and px: two taps in one place are one double tap. */
const TWICE = { within: 320, near: 40, still: 12 };
/** px an arrow moves it. */
const ARROW = 120;

const RULE_ID = 'elements-lightbox';

// 「[Opus 5.6] Layered and important, as the package's sizes are: the picture is wider than what holds it, which nothing else in an」
// 「[Opus 5.6] element is (fit.ts). At rest it fills its place. On the screen it is as large as fits, times how far it is gone into.」
const RULE = `@layer elements {
[data-lightbox] { display: block !important; box-sizing: border-box !important; overflow: hidden !important; }
[data-lightbox][data-form="card"] { width: 100% !important; height: 100% !important; cursor: zoom-in !important; }
[data-lightbox][data-form="card"]:focus-visible { outline: 2px solid var(--elements-focus,#fff) !important; outline-offset: -2px !important; }
[data-lightbox][data-form="card"] [data-card-body], [data-lightbox] [data-card-face], [data-lightbox] [data-lightbox-stage] { width: 100% !important; height: 100% !important; }
[data-lightbox][data-form="cardOpen"] { background-color: #000 !important; outline: none !important; }
[data-lightbox][data-form="cardOpen"] [data-lightbox-stage] { display: flex !important; overflow: auto !important; overscroll-behavior: contain !important; touch-action: pan-x pan-y !important; scrollbar-width: none !important; cursor: grab !important; }
[data-lightbox] [data-lightbox-stage]::-webkit-scrollbar { display: none !important; }
[data-lightbox][data-form="cardOpen"] [data-lightbox-stage]:active { cursor: grabbing !important; }
[data-lightbox][data-form="cardOpen"] [data-lightbox-stage] > img { flex: none !important; margin: auto !important; max-width: none !important; width: calc(var(--fits) * var(--zoom, 1)) !important; height: auto !important; }
[data-lightbox] [data-card-held] { position: absolute !important; inset: 0 !important; pointer-events: none !important; }
[data-lightbox] [data-lightbox-tools] > * { position: absolute !important; pointer-events: auto !important; box-sizing: border-box !important; }
[data-lightbox] [data-lightbox-out] { top: max(12px, env(safe-area-inset-top)) !important; right: 12px !important; background-color: #000 !important; }
[data-lightbox] [data-lightbox-over] { left: 12px !important; top: max(12px, env(safe-area-inset-top)) !important; width: clamp(110px, 16vw, 190px) !important; overflow: hidden !important; border: 1px solid #fff !important; touch-action: none !important; cursor: crosshair !important; }
[data-lightbox] [data-lightbox-over] > img { display: block !important; width: 100% !important; height: 100% !important; }
[data-lightbox] [data-lightbox-here] { position: absolute !important; box-sizing: border-box !important; border: 2px solid #fff !important; box-shadow: 0 0 0 400px #00000088 !important; }
[data-lightbox] [data-lightbox-bar] { left: 0 !important; right: 0 !important; bottom: max(12px, env(safe-area-inset-bottom)) !important; margin: 0 auto !important; width: min(420px, 100vw - 24px) !important; padding: 0 14px !important; background-color: #000 !important; border: 1px solid ${AX.frame} !important; }
}`;

function holdRule(): void {
    if (document.getElementById(RULE_ID)) return;
    // 「[Opus 5.6] After the package's own fit, in the same layer.」
    holdTextSize();
    const style = document.createElement('style');
    style.id = RULE_ID;
    style.textContent = RULE;
    document.head.appendChild(style);
}

const clamp = (n: number, least: number, most: number): number => Math.min(most, Math.max(least, n));

const cross = (): SVGSVGElement => {
    const mark = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [name, says] of Object.entries({ width: '18', height: '18', viewBox: '0 0 18 18', 'aria-hidden': 'true' })) mark.setAttribute(name, says);
    mark.innerHTML = '<path d="M2 2l14 14M16 2 2 16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>';
    return mark;
};

/** A picture in its place, that a press makes the screen. */
export function lightboxFrom({ id, title, picture, ratio }: Lightbox): LightboxHandle {
    holdRule();
    const stage = document.createElement('div');
    stage.dataset.lightboxStage = '';
    // 「[Opus 5.6] It scrolls both ways, itself (content/scroll.ts).」
    stage.append(picture);

    let zoom = 1;
    /** 「[Opus 5.6] Says anew where in the picture the screen is.」 */
    let after = () => {};
    const fits = () => stage.style.setProperty('--fits', `${Math.min(window.innerWidth, window.innerHeight * ratio)}px`);
    /** 「[Opus 5.6] As large as said, and what is at a point of the screen stays at it.」 */
    const put = (next: number, x = window.innerWidth / 2, y = window.innerHeight / 2) => {
        const was = picture.getBoundingClientRect();
        const across = clamp((x - was.left) / was.width, 0, 1), down = clamp((y - was.top) / was.height, 0, 1);
        zoom = clamp(next, 1, MOST);
        stage.style.setProperty('--zoom', String(zoom));
        const is = picture.getBoundingClientRect();
        stage.scrollLeft += is.left + across * is.width - x;
        stage.scrollTop += is.top + down * is.height - y;
        after();
    };
    fits();

    const tools = (): HTMLElement => {
        const made = document.createElement('div');
        made.dataset.lightboxTools = '';
        // 「[Opus 5.6] A press says its own position: it stands in a corner that says where.」
        const corner = document.createElement('div');
        corner.dataset.lightboxOut = '';
        corner.append(pressFrom({ id: `${id}-out`, title: 'Back', square: true, mark: cross(), does: () => card.shut() }).element);

        const over = document.createElement('div');
        over.dataset.lightboxOver = '';
        over.style.aspectRatio = String(ratio);
        const little = document.createElement('img');
        little.src = picture.src;
        little.alt = '';
        little.setAttribute('referrerpolicy', 'no-referrer');
        little.draggable = false;
        const here = document.createElement('div');
        here.dataset.lightboxHere = '';
        over.append(little, here);
        preventDrag(over);
        const go = (e: PointerEvent) => {
            const at = over.getBoundingClientRect(), whole = picture.getBoundingClientRect();
            stage.scrollLeft = ((e.clientX - at.left) / at.width) * whole.width - window.innerWidth / 2;
            stage.scrollTop = ((e.clientY - at.top) / at.height) * whole.height - window.innerHeight / 2;
        };
        over.addEventListener('pointerdown', (e) => { over.setPointerCapture(e.pointerId); go(e); });
        over.addEventListener('pointermove', (e) => { if (over.hasPointerCapture(e.pointerId)) go(e); });

        const bar = document.createElement('div');
        bar.dataset.lightboxBar = '';
        const slider = sliderFrom({ id: `${id}-zoom`, label: 'zoom', min: 1, max: MOST, value: 1, oneLine: true });
        slider.input.addEventListener('input', () => put(slider.value()));
        bar.append(slider.element);
        made.append(corner, over, bar);

        after = () => {
            slider.set(zoom);
            const whole = picture.getBoundingClientRect();
            const part = (n: number) => `${clamp(n, 0, 1) * 100}%`;
            const left = clamp(-whole.left / whole.width, 0, 1), top = clamp(-whole.top / whole.height, 0, 1);
            const right = clamp((window.innerWidth - whole.left) / whole.width, 0, 1), bottom = clamp((window.innerHeight - whole.top) / whole.height, 0, 1);
            Object.assign(here.style, { left: part(left), top: part(top), width: part(right - left), height: part(bottom - top) });
            over.style.visibility = zoom > 1.02 ? 'visible' : 'hidden';
        };
        after();
        return made;
    };

    const says = { id, title, face: () => stage, renderContent: tools };
    const card: CardHandle = cardFrom(says);
    const element = card.element;
    element.dataset.lightbox = id;
    const grown = () => element.dataset.form === 'cardOpen';
    card.onGrown((part) => {
        if (part !== 0 || zoom === 1) return;
        zoom = 1;
        stage.style.setProperty('--zoom', '1');
        stage.scrollTo(0, 0);
        after();
    });
    stage.addEventListener('scroll', () => after(), { passive: true });
    const turned = () => { fits(); after(); };
    window.addEventListener('resize', turned);

    // 「[Opus 5.6] A double tap goes in where it was, and out again. A mouse says a double click; a finger's two taps are counted here,」
    // 「[Opus 5.6] as not every phone says one.」
    const inOrOut = (x: number, y: number) => {
        if (!grown()) return;
        const from = zoom, to = zoom > 1.5 ? 1 : TAPPED;
        void glideFrom(0, (part) => put(from * (to / from) ** part, x, y)).to(1, 260);
    };
    let by = '', tap = { at: 0, x: 0, y: 0 }, down = { x: 0, y: 0 };
    stage.addEventListener('pointerdown', (e) => { by = e.pointerType; down = { x: e.clientX, y: e.clientY }; });
    stage.addEventListener('pointerup', (e) => {
        if (e.pointerType === 'mouse' || !grown() || Math.hypot(e.clientX - down.x, e.clientY - down.y) > TWICE.still) return;
        const now = { at: performance.now(), x: e.clientX, y: e.clientY };
        if (now.at - tap.at < TWICE.within && Math.hypot(now.x - tap.x, now.y - tap.y) < TWICE.near) {
            tap = { at: 0, x: 0, y: 0 };
            inOrOut(now.x, now.y);
        } else tap = now;
    });
    stage.addEventListener('dblclick', (e) => { if (by === 'mouse') inOrOut(e.clientX, e.clientY); });
    stage.addEventListener('wheel', (e) => {
        // 「[Opus 5.6] Gone into, a wheel moves it over the screen as it moves any page; pinched on a trackpad it says ctrl.」
        if (!grown() || !(e.ctrlKey || e.metaKey || zoom === 1)) return;
        e.preventDefault();
        put(zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), e.clientX, e.clientY);
    }, { passive: false });

    // 「[Opus 5.6] Two fingers.」
    let pinch: { far: number; zoom: number } | null = null;
    const two = (e: TouchEvent) => {
        const [a, b] = [e.touches[0]!, e.touches[1]!];
        return { far: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 };
    };
    stage.addEventListener('touchstart', (e) => { pinch = grown() && e.touches.length === 2 ? { far: two(e).far, zoom } : null; }, { passive: true });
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
        if (!grown() || e.pointerType !== 'mouse' || zoom <= 1) return;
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

    element.addEventListener('keydown', (e) => {
        if (!grown() || e.target !== element) return;
        const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (way) { e.preventDefault(); stage.scrollBy({ left: way[0]! * ARROW, top: way[1]! * ARROW }); }
        if (e.key === '+' || e.key === '=') put(zoom * 1.3);
        if (e.key === '-') put(zoom / 1.3);
    });

    return {
        element,
        retitle(next) { says.title = next; element.setAttribute('aria-label', next); },
        dispose() { window.removeEventListener('resize', turned); card.shut(); },
    };
}

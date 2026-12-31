// 「[Opus 5.6] Lightbox: a picture that is the screen once pressed, gone into with two fingers, a wheel or a slider, and moved over.」

import { getTrayZIndex } from './config';
import { preventDrag } from './canvas/drag';
import { AX } from './forms/ax';
import { cardFrom, type CardHandle } from './forms/card';
import { pressFrom } from './forms/press';
import { sliderFrom } from './forms/slider';
import { holdTextSize } from './text';
import { MOST, zoomFrom } from './zoom';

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

const clamp = (n: number): number => Math.min(1, Math.max(0, n));

/** The mark of the way back. */
export const cross = (): SVGSVGElement => {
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

    /** 「[Opus 5.6] Says anew where in the picture the screen is.」 */
    let after = () => {};
    const zoom = zoomFrom({ stage, picture, on: () => grown(), told: () => after() });
    const fits = () => stage.style.setProperty('--fits', `${Math.min(window.innerWidth, window.innerHeight * ratio)}px`);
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
        slider.input.addEventListener('input', () => zoom.put(slider.value()));
        bar.append(slider.element);
        made.append(corner, over, bar);

        after = () => {
            slider.set(zoom.by);
            const whole = picture.getBoundingClientRect();
            const part = (n: number) => `${clamp(n) * 100}%`;
            const left = clamp(-whole.left / whole.width), top = clamp(-whole.top / whole.height);
            const right = clamp((window.innerWidth - whole.left) / whole.width), bottom = clamp((window.innerHeight - whole.top) / whole.height);
            Object.assign(here.style, { left: part(left), top: part(top), width: part(right - left), height: part(bottom - top) });
            over.style.visibility = zoom.by > 1.02 ? 'visible' : 'hidden';
        };
        after();
        return made;
    };

    const says = { id, title, face: () => stage, renderContent: tools };
    const card: CardHandle = cardFrom(says);
    const element = card.element;
    element.dataset.lightbox = id;
    const grown = () => element.dataset.form === 'cardOpen';
    // 「[Opus 5.6] Over the tray as well, while it is the screen.」
    card.onGrown((part) => { if (part === 0) zoom.back(); else element.style.zIndex = String(getTrayZIndex() + 1); });
    const turned = () => { fits(); after(); };
    window.addEventListener('resize', turned);

    element.addEventListener('keydown', (e) => { if (grown() && e.target === element) zoom.key(e); });

    return {
        element,
        retitle(next) { says.title = next; element.setAttribute('aria-label', next); },
        dispose() { window.removeEventListener('resize', turned); card.shut(); },
    };
}

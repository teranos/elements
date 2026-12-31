// 「[Opus 5.6] Several pictures, and going through them on the whole screen, as a phone goes through its own.」

// "So you're like swiping left and right, two circle buttons could represent the respective meanings ios already uses,
// with delete being a soft delete, server keeps what it has"
//
// 「[Opus 5.6] Pressed, a picture becomes the screen and the others stand beside it: the same nodes, out of their places and into a strip」
// 「[Opus 5.6] the browser itself scrolls and stops at each. Down is back, and so is left to right on the first (way-out.ts). What sharing」
// 「[Opus 5.6] and deleting do is the host's, and what is deleted is gone from here and from nowhere else.」

import { preventDrag } from './canvas/drag';
import { getTrayZIndex } from './config';
import { AX } from './forms/ax';
import { pressFrom } from './forms/press';
import { sliderFrom } from './forms/slider';
import { glideFrom } from './glide';
import { hosted, imageFrom, type ImageHandle, type ImageHost } from './image';
import { cross } from './lightbox';
import { holdTextSize } from './text';
import { wayOut } from './way-out';
import { MOST, zoomFrom, type Zoom } from './zoom';

/** One of them. */
export interface Picture {
    /** Which: `sha256:<hex>`, or whatever else its host knows it by. Said twice, it is one picture. */
    url: string;
    /** What is on it, in words. */
    description?: string;
}

export interface Pictures {
    /** Its name: data-pictures. */
    id: string;
    /** In the order they are gone through. */
    pictures: readonly Picture[];
    /** Who fetches them. Each is fetched once it is near the screen. */
    images: Omit<ImageHost, 'grows'>;
    /** The circle at the start: hands the one that is looked at on, with what was brought of it. */
    shares?(picture: Picture, brought: Blob | string): void | Promise<void>;
    /** The circle at the end: the one that is looked at is shown no more, once this is done. A throw is said, and it stays. */
    deletes?(picture: Picture): void | Promise<void>;
    /** The circle at the end, among deleted ones: puts the one that is looked at back where it was. */
    restores?(picture: Picture): void | Promise<void>;
}

export interface PicturesHandle {
    /** One node for its whole life, whichever pictures are in it. */
    element: HTMLElement;
    /** These, from now on. One that was there already is the same node, and is not fetched again. */
    say(pictures: readonly Picture[]): void;
    /** They are shown no longer. */
    dispose(): void;
}

const KEYS = new Set(['id', 'pictures', 'images', 'shares', 'deletes', 'restores']);

/** What a caller with no types is stopped on, where the compiler stops a typed one. */
function refuse(pictures: Pictures): void {
    const said = pictures as unknown as Record<string, unknown>;
    const unknown = Object.keys(said).filter((key) => !KEYS.has(key));
    if (unknown.length) throw new TypeError(`pictures have no ${unknown.join(', ')}; they say ${[...KEYS].join(', ')}`);
    if (typeof said.id !== 'string' || !said.id) throw new TypeError('pictures has a name: its id');
    if (typeof (said.images as ImageHost | undefined)?.get !== 'function') throw new TypeError(`pictures ${said.id} are fetched by their host: images has no get`);
    if (said.deletes && said.restores) throw new TypeError(`pictures ${said.id}: one is deleted, or put back, not both`);
}

/** px: how high each is among the others, and between two on the screen. */
const HIGH = 100;
const BETWEEN = 16;
/** ms from its place to the screen. */
const MS = 300;
/** 「[Opus 5.6] While its shape is not known.」 */
const SHAPE: readonly [number, number] = [3, 2];
/** 「[Opus 5.6] Of the screen's width: a mouse that drew it this far goes to the next.」 */
const DRAWN = 1 / 6;

const RULE_ID = 'elements-pictures';
const EDGE = '16px';
const RULE = `@layer elements {
[data-pictures] { display: flex !important; flex-wrap: wrap !important; align-items: flex-start !important; }
[data-pictures] > [data-pictures-place] { position: relative !important; flex: none !important; box-sizing: border-box !important; overflow: hidden !important; cursor: zoom-in !important; -webkit-tap-highlight-color: transparent !important; }
[data-pictures] > [data-pictures-place]:focus-visible { outline: 2px solid var(--elements-focus,#fff) !important; outline-offset: -2px !important; }
[data-pictures-screen] { position: fixed !important; overflow: hidden !important; background-color: #000 !important; color: #fff !important; outline: none !important; overscroll-behavior: contain !important; }
[data-pictures-strip] { position: absolute !important; left: 0 !important; top: 0 !important; width: var(--wide) !important; height: var(--high) !important; display: flex !important; gap: ${BETWEEN}px !important; overflow-x: auto !important; overflow-y: hidden !important; scroll-snap-type: x mandatory !important; scrollbar-width: none !important; overscroll-behavior: contain !important; }
[data-pictures-strip][data-held] { scroll-snap-type: none !important; }
[data-pictures-strip]::-webkit-scrollbar, [data-pictures-slot]::-webkit-scrollbar { display: none !important; }
[data-pictures-slot] { flex: none !important; width: 100% !important; height: 100% !important; display: flex !important; overflow: hidden !important; scroll-snap-align: center !important; scroll-snap-stop: always !important; touch-action: pan-x !important; scrollbar-width: none !important; }
[data-pictures-slot][data-gone-into] { overflow: auto !important; touch-action: pan-x pan-y !important; cursor: grab !important; }
[data-pictures-slot] > [data-image] { flex: none !important; margin: auto !important; max-width: none !important; width: calc(var(--fits) * var(--zoom, 1)) !important; height: auto !important; }
[data-pictures-corner] { position: absolute !important; right: 12px !important; top: max(12px, env(safe-area-inset-top)) !important; }
[data-pictures-corner] > [data-press] { background-color: #000 !important; }
[data-pictures-foot] { position: absolute !important; left: 0 !important; bottom: 0 !important; width: var(--wide) !important; box-sizing: border-box !important; padding: 0 ${EDGE} max(${EDGE}, env(safe-area-inset-bottom)) !important; display: flex !important; align-items: center !important; justify-content: space-between !important; pointer-events: none !important; }
[data-pictures-foot] > * { position: relative !important; pointer-events: auto !important; }
[data-pictures-zoom] { display: none !important; box-sizing: border-box !important; width: min(420px, var(--wide) - 180px) !important; margin: 0 auto !important; padding: 0 14px !important; background-color: #000 !important; border: 1px solid ${AX.frame} !important; }
@media (hover: hover) and (pointer: fine) { [data-pictures-zoom] { display: block !important; } }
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

/** 「[Opus 5.6] The marks a phone has for these, drawn in the line the circle button's own are.」 */
const MARKS = {
    share: 'M12 15V3.5M8.2 7.1 12 3.3l3.8 3.8M8.5 10H6.8A1.8 1.8 0 0 0 5 11.8v7A1.8 1.8 0 0 0 6.8 20.6h10.4A1.8 1.8 0 0 0 19 18.8v-7A1.8 1.8 0 0 0 17.2 10H15.5',
    delete: 'M4.5 6.4h15M9.3 6.2V4.6a1.2 1.2 0 0 1 1.2-1.2h3a1.2 1.2 0 0 1 1.2 1.2v1.6M6.3 6.6l.8 12.5a1.7 1.7 0 0 0 1.7 1.6h6.4a1.7 1.7 0 0 0 1.7-1.6l.8-12.5M10 10v7M14 10v7',
    restore: 'M8.4 4.2 4.6 8l3.8 3.8M4.9 8h9.3a5.4 5.4 0 0 1 0 10.8H8.6',
} as const;
function mark(of: keyof typeof MARKS): SVGSVGElement {
    const drawn = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    for (const [name, says] of Object.entries({ viewBox: '0 0 24 24', width: '26', height: '26', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) drawn.setAttribute(name, says);
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', MARKS[of]);
    drawn.append(path);
    return drawn;
}

/** 「[Opus 5.6] One picture: its place among the others, where it stands on the screen, and itself, in the one or the other.」 */
interface One {
    picture: Picture;
    place: HTMLElement;
    slot: HTMLElement;
    image: ImageHandle;
    zoom: Zoom;
    ratio: number;
}

/** Several pictures, to put where they go. */
export function picturesFrom(says: Pictures): PicturesHandle {
    refuse(says);
    holdRule();
    const { id } = says;
    const element = document.createElement('div');
    element.dataset.pictures = id;

    let all: One[] = [];
    /** 「[Opus 5.6] The one looked at, while there is one.」 */
    let at: One | null = null;
    let screen: HTMLElement | null = null;
    let strip: HTMLElement | null = null;
    let named = 0;
    /** 「[Opus 5.6] Lets go of the window, once it is shut.」 */
    let off: (() => void) | null = null;
    let slider: ReturnType<typeof sliderFrom> | null = null;

    const wide = () => window.innerWidth + BETWEEN;
    const fits = (one: One) => one.slot.style.setProperty('--fits', `${Math.min(window.innerWidth, window.innerHeight * one.ratio)}px`);
    const looked = () => {
        if (!screen || !at) return;
        screen.setAttribute('aria-label', `${at.picture.description || 'Picture'}, ${all.indexOf(at) + 1} of ${all.length}`);
        slider?.set(at.zoom.by);
        for (const way of [0, 1, -1]) all[all.indexOf(at) + way]?.image.come();
    };
    /** 「[Opus 5.6] Looked at now, with nothing moving.」 */
    const lookAt = (one: One) => {
        if (at && at !== one) at.zoom.back();
        at = one;
        strip!.scrollLeft = all.indexOf(one) * wide();
        looked();
    };
    const goTo = (nth: number) => {
        const to = Math.min(all.length - 1, Math.max(0, nth));
        strip?.scrollTo?.({ left: to * wide(), behavior: 'smooth' });
    };
    /** 「[Opus 5.6] The others stand beside it only while it is the screen whole: until then each is where it was.」 */
    const beside = (are: boolean) => { for (const one of all) if (one !== at) (are ? one.slot : one.place).append(one.image.element); };

    let from = { left: 0, top: 0, width: 0, height: 0 };
    let final = { left: 0, top: 0, width: 1, height: 1 };
    const measure = () => {
        const box = at!.place.getBoundingClientRect();
        from = { left: box.left, top: box.top, width: box.width, height: box.height };
        at!.image.element.style.transform = '';
        const [w, h] = [window.innerWidth, window.innerHeight];
        const width = Math.min(w, h * at!.ratio), height = width / at!.ratio;
        final = { left: (w - width) / 2, top: (h - height) / 2, width, height };
    };
    const glide = glideFrom(0, (part) => {
        if (!screen || !at) return;
        const between = (a: number, b: number) => a + (b - a) * part;
        const left = between(from.left, 0), top = between(from.top, 0);
        Object.assign(screen.style, { left: `${left}px`, top: `${top}px`, width: `${between(from.width, window.innerWidth)}px`, height: `${between(from.height, window.innerHeight)}px` });
        const picture = at.image.element;
        // 「[Opus 5.6] Its place has its own shape, so it grows and is never pulled out of it.」
        picture.style.transformOrigin = '0 0';
        picture.style.transform = part === 1 ? '' : `translate(${between(from.left, final.left) - left - final.left}px, ${between(from.top, final.top) - top - final.top}px) scale(${between(from.width, final.width) / final.width})`;
        const [corner, foot] = [screen.querySelector<HTMLElement>('[data-pictures-corner]'), screen.querySelector<HTMLElement>('[data-pictures-foot]')];
        // 「[Opus 5.6] The presses come in from past the edge they stand at.」
        if (corner) corner.style.transform = part === 1 ? '' : `translateY(${-120 * (1 - part)}px)`;
        if (foot) foot.style.transform = part === 1 ? '' : `translateY(${120 * (1 - part)}px)`;
    });

    /** 「[Opus 5.6] Gone from the page, each where it was.」 */
    const down = () => {
        if (!screen) return;
        off?.();
        off = null;
        if (at) {
            at.zoom.back();
            at.image.element.style.transform = '';
            at.image.element.style.transformOrigin = '';
            beside(false);
            at.place.append(at.image.element);
        }
        for (const one of all) one.slot.remove();
        screen.remove();
        const was = at;
        screen = strip = at = slider = null;
        return was;
    };
    const shut = async (): Promise<void> => {
        if (!screen || !at) return;
        off?.();
        off = null;
        if (glide.part === 1) at.zoom.back();
        beside(false);
        at.place.scrollIntoView?.({ block: 'nearest' });
        measure();
        glide.at(glide.part);
        if (!await glide.to(0, MS)) return;
        down()?.place.focus({ preventScroll: true });
    };

    /** 「[Opus 5.6] Shown no more. The one after it is looked at then, or the one before the last.」 */
    const gone = (one: One) => {
        const nth = all.indexOf(one);
        if (nth < 0) return;
        const lookedAt = one === at;
        all.splice(nth, 1);
        one.image.dispose();
        one.place.remove();
        one.slot.remove();
        if (!screen) return;
        if (!lookedAt) { lookAt(at!); return; }
        at = null;
        const next = all[nth] ?? all[nth - 1];
        if (!next) { down(); return; }
        lookAt(next);
        if (typeof matchMedia !== 'function' || !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            // 「[Opus 5.6] The picture and not where it stands: the strip stops where that is, and would go one further.」
            next.image.element.animate?.([{ transform: `translateX(${all[nth] ? 100 : -100}vw)` }, { transform: 'none' }], { duration: 240, easing: 'ease-out' });
        }
    };

    const foot = (): HTMLElement => {
        const made = document.createElement('div');
        made.dataset.picturesFoot = '';
        const { shares, deletes, restores } = says;
        const start = document.createElement('div'), end = document.createElement('div');
        if (shares) {
            start.append(pressFrom({
                id: `${id}-share`, title: 'Share', circle: true, mark: mark('share'),
                does: () => {
                    const brought = at?.image.brought();
                    if (!at || !brought) throw new Error('It is not here yet');
                    return shares.call(says, at.picture, brought);
                },
            }).element);
        }
        const away = deletes ?? restores;
        if (away) {
            end.append(pressFrom({
                id: `${id}-${deletes ? 'delete' : 'restore'}`, title: deletes ? 'Delete' : 'Put back', circle: true, mark: mark(deletes ? 'delete' : 'restore'),
                does: async () => {
                    const one = at;
                    if (!one) return;
                    await away.call(says, one.picture);
                    gone(one);
                },
            }).element);
        }
        const middle = document.createElement('div');
        middle.dataset.picturesZoom = '';
        slider = sliderFrom({ id: `${id}-zoom`, label: 'zoom', min: 1, max: MOST, value: 1, oneLine: true });
        const by = slider;
        by.input.addEventListener('input', () => at?.zoom.put(by.value()));
        middle.append(by.element);
        made.append(start, middle, end);
        return made;
    };

    const open = (one: One) => {
        if (screen) return;
        at = one;
        const on = screen = document.createElement('div');
        on.dataset.picturesScreen = id;
        on.setAttribute('role', 'dialog');
        on.setAttribute('aria-modal', 'true');
        on.tabIndex = -1;
        const through = strip = document.createElement('div');
        through.dataset.picturesStrip = '';
        const corner = document.createElement('div');
        corner.dataset.picturesCorner = '';
        corner.append(pressFrom({ id: `${id}-out`, title: 'Back', square: true, mark: cross(), does: () => { void shut(); } }).element);
        const sized = () => {
            on.style.setProperty('--wide', `${window.innerWidth}px`);
            on.style.setProperty('--high', `${window.innerHeight}px`);
            all.forEach(fits);
        };
        sized();
        measure();
        through.append(...all.map((each) => each.slot));
        one.slot.append(one.image.element);
        on.append(through, corner, foot());
        document.body.append(on);
        // 「[Opus 5.6] Over the tray as well: a dot beside the circle that deletes is pressed for it.」
        on.style.zIndex = String(getTrayZIndex() + 1);
        lookAt(one);

        through.addEventListener('scroll', () => {
            const now = all[Math.min(all.length - 1, Math.max(0, Math.round(through.scrollLeft / wide())))];
            if (!now || now === at || glide.part !== 1) return;
            at?.zoom.back();
            at = now;
            looked();
        }, { passive: true });
        // 「[Opus 5.6] A finger scrolls the strip itself. A mouse has nothing to scroll sideways with, and draws it.」
        let drawn: { x: number; left: number; nth: number } | null = null;
        through.addEventListener('pointerdown', (e) => {
            if (e.pointerType !== 'mouse' || e.button !== 0 || !at || at.zoom.by > 1) return;
            drawn = { x: e.clientX, left: through.scrollLeft, nth: all.indexOf(at) };
        });
        through.addEventListener('pointermove', (e) => {
            if (!drawn) return;
            // 「[Opus 5.6] Taken hold of once it moves: a press that does not is one of two, and goes in.」
            if (through.dataset.held === undefined) {
                if (Math.abs(e.clientX - drawn.x) < 4) return;
                through.dataset.held = '';
                through.setPointerCapture(e.pointerId);
            }
            through.scrollLeft = drawn.left - (e.clientX - drawn.x);
        });
        for (const end of ['pointerup', 'pointercancel'] as const) through.addEventListener(end, (e) => {
            if (!drawn) return;
            const { x, nth } = drawn, gone = e.clientX - x;
            drawn = null;
            if (through.dataset.held === undefined) return;
            goTo(Math.abs(gone) > window.innerWidth * DRAWN ? nth - Math.sign(gone) : nth);
            // 「[Opus 5.6] It is held to stop at each again once it stands there, or it would jump.」
            setTimeout(() => { if (!drawn) delete through.dataset.held; }, 600);
        });

        const key = (e: KeyboardEvent) => {
            if (e.key === 'Escape') { void shut(); return; }
            if (!at || !on.contains(e.target as Node) || (e.target as Element).closest?.('input')) return;
            const way = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
            if (way && at.zoom.by === 1) { e.preventDefault(); goTo(all.indexOf(at) + way); return; }
            at.zoom.key(e);
        };
        document.addEventListener('keydown', key);
        const turned = () => { sized(); if (at && glide.part === 1) { glide.at(1); lookAt(at); } };
        window.addEventListener('resize', turned);
        let followed = false;
        const step = wayOut({
            element: on,
            towards: ['down', 'right'],
            free: () => at?.zoom.by === 1,
            follow(px, way) {
                if (!followed) { followed = true; beside(false); measure(); }
                glide.at(1 - px / (way === 'down' ? window.innerHeight : window.innerWidth));
            },
            stay() { followed = false; void glide.to(1, MS).then((there) => { if (there && screen) beside(true); }); },
            out() { void shut(); },
        });
        off = () => { step(); document.removeEventListener('keydown', key); window.removeEventListener('resize', turned); };
        glide.at(0);
        on.focus({ preventScroll: true });
        void glide.to(1, MS).then((there) => { if (there && screen === on) beside(true); });
    };

    const make = (picture: Picture): One => {
        const place = document.createElement('div');
        place.dataset.picturesPlace = '';
        place.setAttribute('role', 'button');
        place.tabIndex = 0;
        const slot = document.createElement('div');
        slot.dataset.picturesSlot = '';
        const one = { picture, place, slot, ratio: 1 } as Pick<One, 'picture' | 'place' | 'slot' | 'ratio'> as One;
        const shaped = ([w, h]: readonly [number, number]) => {
            one.ratio = w / h;
            Object.assign(place.style, { width: `${Math.round(HIGH * one.ratio)}px`, height: `${HIGH}px` });
            fits(one);
        };
        shaped(says.images.shape?.(picture.url) ?? SHAPE);
        one.image = imageFrom({
            ...hosted(says.images), id: `${id}-${++named}`, url: picture.url, description: picture.description ?? '',
            size: 'smallFeature', grows: false, later: true, onThere: (w, h) => shaped([w, h]),
        });
        one.zoom = zoomFrom({
            stage: slot, picture: one.image.element, on: () => screen !== null && one === at && glide.part === 1,
            told() {
                if (one.zoom.by > 1) slot.dataset.goneInto = ''; else delete slot.dataset.goneInto;
                if (one === at) slider?.set(one.zoom.by);
            },
        });
        place.append(one.image.element);
        preventDrag(place);
        place.addEventListener('click', () => open(one));
        place.addEventListener('keydown', (e) => { if (e.target === place && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(one); } });
        return one;
    };

    const say = (pictures: readonly Picture[]) => {
        const said = new Map(pictures.map((picture) => [picture.url, picture]));
        for (const one of [...all]) if (!said.has(one.picture.url)) gone(one);
        const were = new Map(all.map((one) => [one.picture.url, one]));
        all = [...said.values()].map((picture) => {
            const one = were.get(picture.url);
            if (!one) return make(picture);
            one.picture = picture;
            one.image.say(picture.url, picture.description ?? '');
            return one;
        });
        for (const one of all) one.place.setAttribute('aria-label', one.picture.description || 'Picture');
        element.append(...all.map((one) => one.place));
        if (!strip || !at) return;
        all.forEach(fits);
        strip.append(...all.map((one) => one.slot));
        if (glide.part === 1) beside(true);
        lookAt(at);
    };
    say(says.pictures);

    return {
        element,
        say,
        dispose() {
            down();
            for (const one of all) one.image.dispose();
            all = [];
            element.replaceChildren();
        },
    };
}

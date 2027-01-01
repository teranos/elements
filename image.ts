// 「[Opus 5.6] Image: a picture by its name. The host fetches it; how it is drawn, and what is said where it is not there, is the package's.」

// "i never wanted twelvelabs to be the source of truth"
// 「[Opus 5.6] A picture is named by its bytes (`sha256:<hex>`, QNTX ADR-058) or by an address. The package asks the network for nothing:」
// 「[Opus 5.6] the name goes to the host as it was said, and the host brings the bytes, from whoever holds them.」

import { preventDrag } from './canvas/drag';
import { AX } from './forms/ax';
import { gapAt } from './gap';
import { lightboxFrom, type LightboxHandle } from './lightbox';
import { sizeText } from './text';

const FITS = { contain: 'contain', cover: 'cover', fill: 'fill', none: 'none', scaleDown: 'scale-down' } as const;
const SIZES = ['icon', 'avatar', 'smallFeature', 'mediumFeature', 'largeFeature', 'header'] as const;

/** How a picture is cut to its place, by A2UI's names. */
export type ImageFit = keyof typeof FITS;
/** How large it is, by A2UI's names. */
export type ImageSize = typeof SIZES[number];

export const isImageFit = (said: unknown): said is ImageFit => typeof said === 'string' && Object.prototype.hasOwnProperty.call(FITS, said);
export const isImageSize = (said: unknown): said is ImageSize => (SIZES as readonly unknown[]).includes(said);

/** The host's side of a picture. */
export interface ImageHost {
    /**
     * 「[Opus 5.6] Brings it: its bytes, or an address the browser is to load it from. After a throw it is asked again, by itself, until it」
     * 「[Opus 5.6] comes. The signal says it is waited for no longer.」
     */
    get(url: string, signal: AbortSignal): Promise<Blob | string>;
    /** How wide and how high it is, where the host knows before it is there: its place is then its own from the start. */
    shape?(url: string): readonly [wide: number, high: number] | null;
    /** Why it is not to be fetched at all, or null. */
    refuses?(url: string): string | null;
    /** Whether a press makes it the screen, to go into. An icon and an avatar never do. */
    grows?: boolean;
}

export interface Image extends ImageHost {
    /** Its name: data-image. */
    id: string;
    /** Which picture: `sha256:<hex>`, an address, or whatever else its host knows it by. */
    url: string;
    /** What is on it, in words: read out, and shown while it is not there. */
    description?: string;
    /** Default: mediumFeature. */
    size?: ImageSize;
    /** How it is cut where its place has a shape of its own: an icon, an avatar, a header. Elsewhere its place is its own shape. */
    fit?: ImageFit;
    /** Its place is given it: it is as wide and as high as what holds it, which it is laid over (canvas/image.ts). */
    fills?: boolean;
    /** Not fetched until it is near the screen, or is told to come. */
    later?: boolean;
    /** Told how wide and high it is, once it is there. */
    onThere?(wide: number, high: number): void;
}

export interface ImageHandle {
    /** One node for its whole life, whatever is in it. */
    element: HTMLElement;
    /** Another picture, or other words for this one: only another is fetched. */
    say(url: string, description?: string): void;
    /** It is wanted now: one that waited to be near the screen is fetched. */
    come(): void;
    /** What its host brought, while it is there: its bytes, or its address. */
    brought(): Blob | string | null;
    /** It is shown no longer: what is under way is stopped, and what it held is given back. */
    dispose(): void;
}

const KEYS = new Set(['id', 'url', 'description', 'size', 'fit', 'get', 'shape', 'refuses', 'grows', 'fills', 'later', 'onThere']);

/** What a caller with no types is stopped on, where the compiler stops a typed one. */
function refuse(image: Image): void {
    const said = image as unknown as Record<string, unknown>;
    const unknown = Object.keys(said).filter((key) => !KEYS.has(key));
    if (unknown.length) throw new TypeError(`an image has no ${unknown.join(', ')}; it says ${[...KEYS].join(', ')}`);
    if (typeof said.id !== 'string' || !said.id) throw new TypeError('an image has a name: its id');
    if (typeof said.url !== 'string' || !said.url) throw new TypeError(`image ${said.id} is of nothing: it has no url`);
    if (typeof said.get !== 'function') throw new TypeError(`image ${said.id} is fetched by its host: it has no get`);
    if (said.size !== undefined && !isImageSize(said.size)) throw new TypeError(`image ${said.id}: ${String(said.size)} is no size; the sizes are ${SIZES.join(', ')}`);
    if (said.fit !== undefined && !isImageFit(said.fit)) throw new TypeError(`image ${said.id}: ${String(said.fit)} is no fit; they are ${Object.keys(FITS).join(', ')}`);
}

/** A host's side, with its own `this`, for what draws several with it. */
export const hosted = (of: ImageHost): ImageHost => ({
    get: of.get.bind(of),
    ...(of.shape ? { shape: of.shape.bind(of) } : {}), ...(of.refuses ? { refuses: of.refuses.bind(of) } : {}), ...(of.grows === undefined ? {} : { grows: of.grows }),
});

type State = 'waiting' | 'refused' | 'undrawable' | 'there';

/** 「[Opus 5.6] Until its shape is known: the shape most pictures have.」 */
const SHAPE: readonly [number, number] = [3, 2];

/** 「[Opus 5.6] How large each size is. Where it is not cut to one, its place has the picture's own shape: nothing is stretched, or lost.」 */
function sized(box: HTMLElement, size: ImageSize, [wide, high]: readonly [number, number]): ImageFit | null {
    const ratio = wide / high;
    const own = (width: string) => { Object.assign(box.style, { width, height: '', aspectRatio: String(ratio) }); return null; };
    const cut = (width: string, height: string, borderRadius = '') => { Object.assign(box.style, { width, height, aspectRatio: '', borderRadius }); };
    switch (size) {
        case 'icon': cut('24px', '24px'); return 'contain';
        case 'avatar': cut('44px', '44px', '50%'); return 'cover';
        case 'header': cut('100%', '200px'); return 'cover';
        case 'smallFeature': return own(`${100 * ratio}px`);
        case 'mediumFeature': return own('300px');
        case 'largeFeature': return own(`${400 * ratio}px`);
    }
}

/** 「[Opus 5.6] ms until what did not come is asked for again, and the longest between two times.」 */
const FIRST = 1000;
const LONGEST = 60_000;

const stillness = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const words = (text: string): HTMLElement => {
    const node = document.createElement('div');
    node.textContent = text;
    node.style.setProperty('overflow-wrap', 'anywhere');
    sizeText(node, 'md');
    return node;
};

/** A picture, to put where one goes. */
export function imageFrom(image: Image): ImageHandle {
    refuse(image);
    const { id, get, shape, refuses, grows = false, fills = false, onThere } = image;
    const size = image.size ?? 'mediumFeature';
    const tiny = size === 'icon' || size === 'avatar';
    let url = image.url;
    let description = image.description ?? '';

    const element = document.createElement('div');
    element.dataset.image = id;
    Object.assign(element.style, { position: 'relative', overflow: 'hidden', boxSizing: 'border-box', flexShrink: '0', maxWidth: '100%' });
    const lie = (own: readonly [number, number]): ImageFit | null => (fills ? null : sized(element, size, own));
    if (fills) Object.assign(element.style, { position: 'absolute', inset: '0' });

    let under: AbortController | null = null;
    /** 「[Opus 5.6] What is held of the browser for it, given back once it is shown no longer.」 */
    let held: string | null = null;
    let grown: LightboxHandle | null = null;
    let here: Blob | string | null = null;
    /** 「[Opus 5.6] Whether it is to be fetched yet.」 */
    let due = image.later !== true || typeof IntersectionObserver === 'undefined';
    /** 「[Opus 5.6] Says anew what it says, in the words it has now.」 */
    let anew = () => {};

    const letGo = () => {
        clearTimeout(wait);
        wait = undefined;
        under?.abort();
        under = null;
        grown?.dispose();
        grown = null;
        if (held !== null) URL.revokeObjectURL(held);
        held = null;
        here = null;
    };

    const is = (state: State) => {
        element.dataset.imageState = state;
        element.setAttribute('aria-busy', String(state === 'waiting'));
    };

    /** 「[Opus 5.6] It is not there: what it is of, and why where that will not change. A place too small for words says them in its name.」 */
    const says = (state: Exclude<State, 'there'>, why: string | null) => {
        is(state);
        element.style.setProperty('background-color', AX.ground);
        element.style.setProperty('box-shadow', `inset 0 0 0 1px ${AX.frame}`);
        element.style.setProperty('color', AX.ink);
        anew = () => {
            if (tiny) {
                element.setAttribute('role', 'img');
                element.setAttribute('aria-label', [description || 'Image', ...(why === null ? [] : [why])].join(': '));
                element.replaceChildren();
                return;
            }
            // 「[Opus 5.6] Why it is not there is read whole, however small its place. What it is of is only its name: nothing scrolls for it.」
            const over = document.createElement('div');
            over.dataset.imageSays = '';
            Object.assign(over.style, { position: 'absolute', inset: '0', boxSizing: 'border-box', padding: '12px', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', overflow: why === null ? 'hidden' : 'auto' });
            gapAt(over, 'md');
            if (description) over.append(words(description));
            if (why !== null) {
                const because = words(why);
                because.setAttribute('role', 'status');
                over.append(because);
            }
            element.replaceChildren(over);
            if (state !== 'waiting' || !due) return;
            const track = document.createElement('div');
            track.dataset.imageTrack = '';
            Object.assign(track.style, { position: 'absolute', left: '0', right: '0', bottom: '0', height: '3px', overflow: 'hidden' });
            const run = document.createElement('div');
            Object.assign(run.style, { width: '30%', height: '100%', backgroundColor: AX.ink });
            track.append(run);
            element.append(track);
            if (!stillness()) run.animate?.([{ transform: 'translateX(-100%)' }, { transform: 'translateX(334%)' }], { duration: 1400, iterations: Infinity, easing: 'ease-in-out' });
        };
        anew();
    };

    // "I never agreed with like broken image loading and then clicking a button to retry."
    // 「[Opus 5.6] What did not come is asked for again by itself, each time after twice as long, and at once when the network is back.」
    let wait: ReturnType<typeof setTimeout> | undefined;
    let tries = 0;
    const again = () => {
        // 「[Opus 5.6] It may be long: its place is still, and says what it is of.」
        element.querySelector('[data-image-track]')?.remove();
        wait = setTimeout(() => { void fetched(); }, Math.min(LONGEST, FIRST * 2 ** tries++));
    };
    const back = () => { if (wait !== undefined) void fetched(); };
    window.addEventListener('online', back);

    const fetched = async (): Promise<void> => {
        letGo();
        const mine = under = new AbortController();
        const late = () => mine.signal.aborted;
        // 「[Opus 5.6] Asked again, its place says what it said: nothing flickers.」
        if (element.dataset.imageState !== 'waiting') says('waiting', null);
        let brought: Blob | string;
        try {
            brought = await get(url, mine.signal);
        } catch (err) {
            if (late()) return;
            // 「[Opus 5.6] Why is its developer's to read: a person is not shown a fault they can do nothing about.」
            console.warn(`image ${id} (${url}) did not come:`, err);
            again();
            return;
        }
        if (late()) return;
        const kind = typeof brought === 'string' ? '' : brought.type;
        if (kind && !kind.startsWith('image/')) {
            says('undrawable', `What came is ${kind}, and no picture`);
            return;
        }
        if (typeof brought !== 'string') held = URL.createObjectURL(brought);

        const picture = document.createElement('img');
        picture.dataset.imagePicture = '';
        picture.alt = description || 'Image';
        picture.setAttribute('referrerpolicy', 'no-referrer');
        Object.assign(picture.style, { display: 'block', width: '100%', height: '100%' });
        // 「[Opus 5.6] A press on it is its own only where one does something.」
        if (grows && !tiny) preventDrag(picture);
        picture.draggable = false;
        picture.addEventListener('load', () => {
            if (late() || element.dataset.imageState === 'there') return;
            tries = 0;
            const own: readonly [number, number] = picture.naturalWidth && picture.naturalHeight ? [picture.naturalWidth, picture.naturalHeight] : shape?.(url) ?? SHAPE;
            const cut = lie(own);
            picture.style.objectFit = FITS[image.fit ?? cut ?? 'fill'];
            for (const name of ['background-color', 'box-shadow', 'color']) element.style.removeProperty(name);
            element.removeAttribute('role');
            element.removeAttribute('aria-label');
            is('there');
            here = brought;
            if (grows && !tiny) grown = lightboxFrom({ id: `${id}-grown`, title: description || 'Image', picture, ratio: own[0] / own[1] });
            element.replaceChildren(grown?.element ?? picture);
            onThere?.(own[0], own[1]);
            anew = () => { picture.alt = description || 'Image'; grown?.retitle(description || 'Image'); };
        });
        picture.addEventListener('error', () => {
            if (late() || element.dataset.imageState === 'there') return;
            if (typeof brought === 'string') { again(); return; }
            // 「[Opus 5.6] The bytes are here, and asked for again would be the same.」
            says('undrawable', `This browser does not draw ${kind || 'this kind of picture'}`);
        });
        // 「[Opus 5.6] Not in the page until it is there, and measured: in it, WebKit says of an SVG that it is as large as its box.」
        picture.src = held ?? brought as string;
    };

    const begin = () => {
        letGo();
        tries = 0;
        delete element.dataset.imageState;
        lie(shape?.(url) ?? SHAPE);
        const why = refuses?.(url) ?? null;
        if (why !== null) { says('refused', why); return; }
        if (due) void fetched(); else says('waiting', null);
    };
    begin();

    const come = () => {
        if (due) return;
        due = true;
        near?.disconnect();
        if (element.dataset.imageState === 'waiting') begin();
    };
    const near = due ? null : new IntersectionObserver((seen) => { if (seen.some((one) => one.isIntersecting)) come(); }, { rootMargin: '50%' });
    near?.observe(element);

    return {
        element,
        say(next, saying = description) {
            if (typeof next !== 'string' || !next) throw new TypeError(`image ${id} is of nothing: it has no url`);
            if (next === url && saying === description) return;
            description = saying;
            if (next === url) { anew(); return; }
            url = next;
            begin();
        },
        come,
        brought: () => here,
        dispose() { window.removeEventListener('online', back); near?.disconnect(); letGo(); },
    };
}

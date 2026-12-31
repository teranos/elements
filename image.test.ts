/**
 * 「[Opus 5.6] Image: a picture by its name, fetched by its host (image.ts).」
 *
 * "i never wanted twelvelabs to be the source of truth"
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — the host is asked for it by name, and it is there; pressed, it is the screen」
 * 「[Opus 5.6] - Spike: Edge cases — not there, not a picture, not one this browser draws, not to be fetched」
 * 「[Opus 5.6] - Jenny: Complex scenarios — another picture said before the first came, and an image let go of」
 */

import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import { imageFrom, type Image, type ImageHandle } from './image';

const HASH = `sha256:${'ab'.repeat(32)}`;
const svg = () => new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="8" height="5"/>'], { type: 'image/svg+xml' });
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

const placed = (image: Partial<Image> = {}): ImageHandle => {
    const made = imageFrom({ id: 'harbour', url: HASH, description: 'A harbour', get: async () => svg(), ...image });
    document.body.appendChild(made.element);
    all.push(made);
    return made;
};
const state = (of: ImageHandle) => of.element.dataset.imageState;
/** 「[Opus 5.6] The pictures that were begun, the last one last: until one is there it is not in the page.」 */
const begun: HTMLImageElement[] = [];
const make = document.createElement.bind(document);
beforeEach(() => {
    begun.length = 0;
    document.createElement = ((tag: string) => { const made = make(tag); if (tag === 'img') begun.push(made as HTMLImageElement); return made; }) as typeof document.createElement;
});
afterEach(() => { document.createElement = make; });
const trying = (of: ImageHandle) => of.element.querySelector<HTMLImageElement>('img[data-image-picture]');
/** 「[Opus 5.6] No test DOM draws a picture: what the browser would say of it is said here.」 */
const browserSays = async (of: ImageHandle, what: 'load' | 'error') => { await settled(); begun.at(-1)!.dispatchEvent(new Event(what)); await settled(); };

const all: ImageHandle[] = [];
afterEach(() => { all.splice(0).forEach((one) => one.dispose()); document.body.replaceChildren(); });

describe('Tim: a picture, by its name', () => {
    test('the host is asked for exactly the name the agent said, and what it brings is drawn', async () => {
        const asked: string[] = [];
        const image = placed({ get: async (url) => { asked.push(url); return svg(); } });
        expect(state(image)).toBe('waiting');
        expect(image.element.getAttribute('aria-busy')).toBe('true');
        expect(image.element.textContent).toContain('A harbour');
        await browserSays(image, 'load');
        expect(asked).toEqual([HASH]);
        expect(state(image)).toBe('there');
        expect(trying(image)!.alt).toBe('A harbour');
        expect(trying(image)!.src).toStartWith('blob:');
    });

    // 「[Opus 5.6] In the page, WebKit says of an SVG that it is as large as the box it is in: every picture was 3 by 2 on an iPhone.」
    test('it is measured before it is in the page', async () => {
        const image = placed();
        await settled();
        expect(begun).toHaveLength(1);
        expect(begun[0]!.isConnected).toBe(false);
        await browserSays(image, 'load');
        expect(begun[0]!.isConnected).toBe(true);
    });

    test('an address the host answers with is the browser\'s to load, and is not told where from', async () => {
        const image = placed({ url: 'https://pictures.example/a.png', get: async (url) => url });
        await browserSays(image, 'load');
        expect(trying(image)!.src).toBe('https://pictures.example/a.png');
        expect(trying(image)!.getAttribute('referrerpolicy')).toBe('no-referrer');
    });

    test('pressed, one that grows is the screen, and it is the same picture', async () => {
        const image = placed({ grows: true });
        await browserSays(image, 'load');
        const picture = trying(image)!;
        const card = image.element.querySelector<HTMLElement>('[data-lightbox]')!;
        expect(card.getAttribute('aria-label')).toBe('A harbour');
        card.click();
        expect(card.dataset.form).toBe('cardOpen');
        expect(card.contains(picture)).toBe(true);
    });
});

describe('Spike: a picture that is not there', () => {
    // "broken image loading and then clicking a button to retry. That is really hateful UX."
    test('it is asked for again by itself until it comes, with nothing broken on screen and nothing to press', async () => {
        const quiet = console.warn;
        const warned: unknown[] = [];
        console.warn = (...said: unknown[]) => { warned.push(said); };
        let there = false, asked = 0;
        const image = placed({ get: async () => { asked++; if (!there) throw new Error('nobody holds it'); return svg(); } });
        await settled();
        const says = image.element.innerHTML;
        expect(state(image)).toBe('waiting');
        expect(image.element.textContent).toBe('A harbour');
        expect(image.element.querySelector('button')).toBeNull();
        there = true;
        await new Promise((done) => setTimeout(done, 1050));
        expect(asked).toBe(2);
        expect(warned).toHaveLength(1);
        await browserSays(image, 'load');
        expect(state(image)).toBe('there');
        expect(says).not.toContain('nobody holds it');
        console.warn = quiet;
    });

    test('the network back, it is asked for at once', async () => {
        const quiet = console.warn;
        console.warn = () => {};
        let asked = 0;
        placed({ get: async () => { asked++; throw new Error('offline'); } });
        await settled();
        window.dispatchEvent(new Event('online'));
        await settled();
        console.warn = quiet;
        expect(asked).toBe(2);
    });

    test('a kind this browser does not draw is said, and not asked for again', async () => {
        const image = placed({ get: async () => new Blob(['....ftypheic'], { type: 'image/heic' }) });
        await browserSays(image, 'error');
        expect(state(image)).toBe('undrawable');
        expect(image.element.textContent).toContain('image/heic');
    });

    test('what is no picture is said to be none, whatever the browser would make of it', async () => {
        const image = placed({ get: async () => new Blob(['<p>sign in</p>'], { type: 'text/html' }) });
        await settled();
        expect(state(image)).toBe('undrawable');
        expect(image.element.textContent).toContain('text/html');
    });

    test('what the host refuses is never asked for, and why is said', async () => {
        let asked = 0;
        const image = placed({ get: async () => { asked++; return svg(); }, refuses: () => 'pictures.example is not one of your hosts' });
        await settled();
        expect([asked, state(image)]).toEqual([0, 'refused']);
        expect(image.element.textContent).toContain('not one of your hosts');
    });

    test('an icon says what is wrong with it in its name: words have no room in it', async () => {
        const image = placed({ size: 'icon', refuses: () => 'not one of your hosts' });
        expect(image.element.getAttribute('role')).toBe('img');
        expect(image.element.getAttribute('aria-label')).toBe('A harbour: not one of your hosts');
        expect(image.element.textContent).toBe('');
    });

    test('a caller with no types is stopped on what it says wrong', () => {
        const bad = (said: object) => () => imageFrom({ id: 'a', url: HASH, get: async () => svg(), ...said } as Image);
        expect(bad({ id: '' })).toThrow('has a name');
        expect(bad({ url: '' })).toThrow('of nothing');
        expect(bad({ get: undefined })).toThrow('get');
        expect(bad({ size: 'huge' })).toThrow('huge');
        expect(bad({ fit: 'squash' })).toThrow('squash');
        expect(bad({ src: 'x' })).toThrow('src');
    });
});

describe('Jenny: said again, and let go of', () => {
    test('while it waits it is no scroller in an element that has its own (content/scroll.ts)', async () => {
        const { element, dispose } = imageFrom({ id: 'shed', url: 'sha256:0a', description: 'The shed', get: () => new Promise(() => {}) });
        const says = element.querySelector<HTMLElement>('[data-image-says]')!;
        expect(says.textContent).toBe('The shed');
        expect(says.style.overflow).toBe('hidden');
        dispose();
    });

    test('the first that comes late is not drawn over the second', async () => {
        const waits = new Map<string, (b: Blob) => void>();
        const left: string[] = [];
        const image = placed({ url: 'one', get: (url, signal) => new Promise((bring) => { signal.addEventListener('abort', () => left.push(url)); waits.set(url, bring); }) });
        image.say('two');
        expect(left).toEqual(['one']);
        waits.get('one')!(svg());
        await settled();
        expect(begun).toEqual([]);
        waits.get('two')!(svg());
        await browserSays(image, 'load');
        expect(state(image)).toBe('there');
    });

    test('described anew it is not fetched anew', async () => {
        let asked = 0;
        const image = placed({ get: async () => { asked++; return svg(); } });
        await browserSays(image, 'load');
        const picture = trying(image);
        image.say(HASH, 'The harbour at noon');
        expect(trying(image)).toBe(picture);
        expect([asked, picture!.alt]).toEqual([1, 'The harbour at noon']);
    });

    test('let go of, what it held is given back and what is under way is stopped', async () => {
        const given: string[] = [];
        const was = URL.revokeObjectURL;
        URL.revokeObjectURL = (url) => { given.push(url); was.call(URL, url); };
        const image = placed();
        await browserSays(image, 'load');
        const held = trying(image)!.src;
        image.dispose();
        URL.revokeObjectURL = was;
        expect(given).toEqual([held]);
        let stopped = false;
        const other = placed({ get: (_, signal) => new Promise(() => { signal.addEventListener('abort', () => { stopped = true; }); }) });
        other.dispose();
        expect(stopped).toBe(true);
    });
});

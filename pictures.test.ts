/**
 * 「[Opus 5.6] Several pictures, and going through them on the whole screen (pictures.ts).」
 *
 * "So you're like swiping left and right, two circle buttons could represent the respective meanings ios already uses,
 * with delete being a soft delete, server keeps what it has"
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — pressed, one is the screen; the next is beside it; shared, deleted」
 * 「[Opus 5.6] - Spike: Edge cases — a host that shares and deletes nothing, a delete that fails, the last one deleted, none at all」
 * 「[Opus 5.6] - Jenny: Complex scenarios — other pictures said while one is the screen」
 */

import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import { getTrayZIndex } from './config';
import { picturesFrom, type Picture, type Pictures, type PicturesHandle } from './pictures';

const PIER: Picture = { url: 'sha256:01', description: 'The pier' };
const SHED: Picture = { url: 'sha256:02', description: 'The shed' };
const GATE: Picture = { url: 'sha256:03', description: 'The gate' };
const bytes = () => new Blob(['<svg/>'], { type: 'image/svg+xml' });
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

/** 「[Opus 5.6] No test DOM loads a picture: that each is there is said here.」 */
const begun: HTMLImageElement[] = [];
const make = document.createElement.bind(document);
const media = globalThis.matchMedia;
let made: PicturesHandle[] = [];
beforeEach(() => {
    begun.length = 0;
    document.createElement = ((tag: string) => { const one = make(tag); if (tag === 'img') begun.push(one as HTMLImageElement); return one; }) as typeof document.createElement;
    // 「[Opus 5.6] Still: what glides is there at once.」
    globalThis.matchMedia = ((query: string) => ({ matches: query.includes('reduce') })) as unknown as typeof matchMedia;
});
afterEach(() => {
    made.splice(0).forEach((one) => one.dispose());
    document.createElement = make;
    globalThis.matchMedia = media;
    document.body.replaceChildren();
});

async function shown(says: Partial<Pictures> = {}) {
    const asked: string[] = [];
    const pictures = picturesFrom({ id: 'shore', pictures: [PIER, SHED, GATE], images: { get: async (url) => { asked.push(url); return bytes(); } }, ...says });
    made.push(pictures);
    document.body.appendChild(pictures.element);
    await settled();
    begun.forEach((one) => one.dispatchEvent(new Event('load')));
    return { ...pictures, asked };
}
const places = (of: PicturesHandle) => Array.from(of.element.querySelectorAll<HTMLElement>('[data-pictures-place]'));
const screen = () => document.querySelector<HTMLElement>('[data-pictures-screen]');
const strip = () => screen()!.querySelector<HTMLElement>('[data-pictures-strip]')!;
/** 「[Opus 5.6] The same nodes, in the same order. Said as yes or no: a node that differs prints the whole page.」 */
const same = (a: Iterable<unknown>, b: readonly unknown[]) => { const all = Array.from(a); return all.length === b.length && all.every((one, i) => one === b[i]); };
const alts = (of: ParentNode) => Array.from(of.querySelectorAll<HTMLImageElement>('img[data-image-picture]')).map((one) => one.alt);
const press = (name: string) => screen()!.querySelector<HTMLButtonElement>(`[data-press="shore-${name}"]`);
/** 「[Opus 5.6] As a finger that swiped to it leaves the strip.」 */
const swipedTo = async (nth: number) => {
    strip().scrollLeft = nth * (window.innerWidth + 16);
    strip().dispatchEvent(new Event('scroll'));
    await settled();
};

describe('Tim: through them', () => {
    test('each is there, in the order said, and each is asked of the host once', async () => {
        const all = await shown();
        expect(alts(all.element)).toEqual(['The pier', 'The shed', 'The gate']);
        expect(all.asked).toEqual([PIER.url, SHED.url, GATE.url]);
        expect(screen() === null).toBe(true);
    });

    test('pressed, one is the screen, and the others are beside it: the same pictures, and none is fetched again', async () => {
        const all = await shown();
        const were = Array.from(all.element.querySelectorAll('img[data-image-picture]'));
        places(all)[1]!.click();
        await settled();
        expect(screen()!.getAttribute('role')).toBe('dialog');
        expect(screen()!.getAttribute('aria-label')).toBe('The shed, 2 of 3');
        expect(same(strip().querySelectorAll('img[data-image-picture]'), were)).toBe(true);
        expect(alts(all.element)).toEqual([]);
        expect(all.asked).toHaveLength(3);
    });

    test('it lies over the tray: no dot is on it, or beside the circle that deletes', async () => {
        const all = await shown();
        places(all)[0]!.click();
        await settled();
        expect(Number(screen()!.style.zIndex)).toBeGreaterThan(getTrayZIndex());
    });

    test('back, each is in its place again', async () => {
        const all = await shown();
        const were = Array.from(all.element.querySelectorAll('img[data-image-picture]'));
        places(all)[1]!.click();
        await settled();
        press('out')!.click();
        await settled();
        expect(screen() === null).toBe(true);
        expect(same(all.element.querySelectorAll('img[data-image-picture]'), were)).toBe(true);
    });

    test('its two circles are for the one that is looked at: shared with its bytes at the start, deleted at the end', async () => {
        const said: unknown[] = [];
        const all = await shown({ shares: (one, brought) => { said.push(['shared', one, brought instanceof Blob]); }, deletes: async (one) => { said.push(['deleted', one]); } });
        places(all)[0]!.click();
        await settled();
        await swipedTo(1);
        const circles = Array.from(screen()!.querySelectorAll<HTMLElement>('[data-press-circle]')).map((one) => one.getAttribute('aria-label'));
        expect(circles).toEqual(['Share', 'Delete']);
        press('share')!.click();
        await settled();
        press('delete')!.click();
        await settled();
        expect(said).toEqual([['shared', SHED, true], ['deleted', SHED]]);
        // 「[Opus 5.6] And the one after it is there.」
        expect(screen()!.getAttribute('aria-label')).toBe('The gate, 2 of 2');
        expect(alts(strip())).toEqual(['The pier', 'The gate']);
        expect(places(all)).toHaveLength(2);
    });

    test('where they were deleted, the circle puts one back', async () => {
        const said: Picture[] = [];
        const all = await shown({ restores: (one) => { said.push(one); } });
        places(all)[2]!.click();
        await settled();
        expect(press('restore')!.getAttribute('aria-label')).toBe('Put back');
        press('restore')!.click();
        await settled();
        expect(said).toEqual([GATE]);
        expect(places(all)).toHaveLength(2);
    });
});

describe('Spike: less than all of it', () => {
    test('a host that shares and deletes nothing has no circles', async () => {
        const all = await shown();
        places(all)[0]!.click();
        await settled();
        expect(screen()!.querySelector('[data-press-circle]') === null).toBe(true);
    });

    test('a delete that fails is said, and the picture stays', async () => {
        const all = await shown({ deletes: async () => { throw new Error('nothing was written'); } });
        places(all)[0]!.click();
        await settled();
        press('delete')!.click();
        await settled();
        expect(screen()!.textContent).toContain('nothing was written');
        expect(alts(strip())).toHaveLength(3);
    });

    test('the last one deleted, there is nothing to look at: it is shut', async () => {
        const all = await shown({ pictures: [PIER], deletes: () => {} });
        places(all)[0]!.click();
        await settled();
        press('delete')!.click();
        await settled();
        expect(screen() === null).toBe(true);
        expect(places(all)).toHaveLength(0);
    });

    test('one named twice is one picture; none at all is none', async () => {
        expect(places(await shown({ pictures: [PIER, PIER] }))).toHaveLength(1);
        expect(places(await shown({ pictures: [] }))).toHaveLength(0);
    });

    test('a caller with no types is stopped on what it says wrong', () => {
        const bad = (said: object) => () => picturesFrom({ id: 'a', pictures: [], images: { get: async () => bytes() }, ...said } as Pictures);
        expect(bad({ id: '' })).toThrow('has a name');
        expect(bad({ images: undefined })).toThrow('images');
        expect(bad({ deletes: () => {}, restores: () => {} })).toThrow('not both');
        expect(bad({ shows: 1 })).toThrow('shows');
    });

    test('Escape is a way back', async () => {
        const all = await shown();
        places(all)[0]!.click();
        await settled();
        document.dispatchEvent(Object.assign(new Event('keydown', { bubbles: true }), { key: 'Escape' }));
        await settled();
        expect(screen() === null).toBe(true);
    });
});

describe('Jenny: while one is the screen', () => {
    test('a new one said first, what is looked at is looked at still', async () => {
        const all = await shown();
        places(all)[1]!.click();
        await settled();
        const node = strip().querySelectorAll('img[data-image-picture]')[1];
        all.say([{ url: 'sha256:04', description: 'The quay' }, PIER, SHED, GATE]);
        await settled();
        expect(screen()!.getAttribute('aria-label')).toBe('The shed, 3 of 4');
        expect(strip().children[2]!.contains(node!)).toBe(true);
        expect(all.asked).toEqual([PIER.url, SHED.url, GATE.url, 'sha256:04']);
    });

    test('let go of while it is the screen, nothing is left of it', async () => {
        const all = await shown();
        places(all)[1]!.click();
        await settled();
        all.dispose();
        expect(screen() === null).toBe(true);
    });
});

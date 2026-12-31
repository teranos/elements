/**
 * 「[Opus 5.6] A picture on a canvas: the picture is the element (canvas/image.ts).」
 *
 * "nowhere do I see anything about putting an image on a canvas."
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — the element is as large as its picture, and that is kept」
 * 「[Opus 5.6] - Spike: Edge cases — one that had a size keeps it; resized, it is its own shape still」
 * 「[Opus 5.6] - Jenny: Complex scenarios — taken off the canvas before its picture came」
 */

import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import { configureElements, type CanvasElementData, type CanvasHost } from '../config';
import type { Element } from '../element';
import { runCleanup } from './cleanup';
import { imagePlaced } from './image';

const HASH = `sha256:${'ef'.repeat(32)}`;
let kept: CanvasElementData[] = [];
const host: CanvasHost = {
    saveCanvasElement: (item) => { kept = [...kept.filter((one) => one.id !== item.id), item]; },
    getCanvasElements: () => kept,
    getTransform: () => ({ panX: 0, panY: 0, scale: 1 }),
    getSelectedElementIds: () => [],
    isElementSelected: () => false,
    saveComposition() {},
    removeComposition() {},
    findCompositionByElement: () => null,
    flushSync() {},
};
const settled = () => new Promise((resolve) => setTimeout(resolve, 0));
const placed: HTMLElement[] = [];

/** 「[Opus 5.6] The pictures that were begun, the last one last: until one is there it is not in the page.」 */
const begun: HTMLImageElement[] = [];
const make = document.createElement.bind(document);
beforeEach(() => {
    begun.length = 0;
    document.createElement = ((tag: string) => { const made = make(tag); if (tag === 'img') begun.push(made as HTMLImageElement); return made; }) as typeof document.createElement;
});
afterEach(() => { document.createElement = make; });

/** 「[Opus 5.6] A picture 1600 by 1000, on a canvas. No test DOM draws one: that it is there is said here.」 */
async function put(says: Partial<Element> = {}, get = async (): Promise<Blob> => new Blob(['<svg/>'], { type: 'image/svg+xml' })) {
    const item: Element = { id: 'quay', title: 'The quay', symbol: 'img', x: 40, y: 30, renderContent: () => document.createElement('div'), ...says };
    const made = imagePlaced({ item, className: 'canvas-image-element', url: HASH, description: 'The quay', images: { get }, logLabel: 'Quay' });
    placed.push(made.element);
    document.body.appendChild(made.element);
    await settled();
    const picture = begun.at(-1);
    if (picture) {
        Object.defineProperty(picture, 'naturalWidth', { value: 1600 });
        Object.defineProperty(picture, 'naturalHeight', { value: 1000 });
        picture.dispatchEvent(new Event('load'));
    }
    return { ...made, item, picture };
}

beforeEach(() => { kept = []; configureElements({ canvasHost: host }); });
afterEach(() => { placed.splice(0).forEach(runCleanup); document.body.replaceChildren(); });

describe('Tim: the picture is the element', () => {
    test('no bar over it: it stands where it was put, in its own shape', async () => {
        const { element, picture } = await put();
        expect(element.dataset.elementId).toBe('quay');
        expect(element.dataset.form).toBe('canvasPlaced');
        expect(element.querySelector('.title-bar')).toBeNull();
        expect([element.style.left, element.style.top]).toEqual(['40px', '30px']);
        expect([element.style.width, element.style.height]).toEqual(['480px', '300px']);
        expect(element.contains(picture!)).toBe(true);
    });

    test('how large it turned out is kept, with what the canvas already keeps of it', async () => {
        kept = [{ id: 'quay', symbol: 'img', x: 40, y: 30, content: HASH }];
        await put();
        expect(kept).toEqual([{ id: 'quay', symbol: 'img', x: 40, y: 30, content: HASH, width: 480, height: 300 }]);
    });

    test('it is taken hold of by the picture itself', async () => {
        const { element, picture } = await put();
        // 「[Opus 5.6] No test DOM lays out: where it stands is said here.」
        Object.defineProperty(element, 'offsetLeft', { value: 40 });
        Object.defineProperty(element, 'offsetTop', { value: 30 });
        picture!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 100, clientY: 100 }));
        document.dispatchEvent(new MouseEvent('mousemove', { clientX: 160, clientY: 120 }));
        document.dispatchEvent(new MouseEvent('mouseup', { clientX: 160, clientY: 120 }));
        expect([element.style.left, element.style.top]).toEqual(['100px', '50px']);
    });
});

describe('Spike: its size', () => {
    test('one the canvas kept a size of has it, before its picture is there and after', async () => {
        const { element } = await put({ width: 160, height: 100 });
        expect([element.style.width, element.style.height]).toEqual(['160px', '100px']);
        expect(kept).toEqual([]);
    });

    test('pulled by its corner, whichever way, it is its own shape still', async () => {
        const { element } = await put();
        Object.defineProperty(element, 'offsetWidth', { get: () => parseFloat(element.style.width) });
        Object.defineProperty(element, 'offsetHeight', { get: () => parseFloat(element.style.height) });
        const corner = element.querySelector('.resize-handle')!;
        const pull = (dx: number, dy: number) => {
            corner.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 0, clientY: 0 }));
            document.dispatchEvent(new MouseEvent('mousemove', { clientX: dx, clientY: dy }));
            document.dispatchEvent(new MouseEvent('mouseup', { clientX: dx, clientY: dy }));
            return [parseFloat(element.style.width), parseFloat(element.style.height)];
        };
        expect(pull(320, 0)).toEqual([800, 500]);
        expect(pull(0, 100)).toEqual([960, 600]);
        expect(pull(-5000, -5000)).toEqual([48, 30]);
        expect(kept.at(-1)).toMatchObject({ width: 48, height: 30 });
    });
});

describe('Jenny: off the canvas before it came', () => {
    test('it is waited for no longer, and nothing is kept of it', async () => {
        let bring: (b: Blob) => void = () => {};
        const { element } = await put({}, () => new Promise((resolve) => { bring = resolve; }));
        runCleanup(element);
        element.remove();
        bring(new Blob(['<svg/>'], { type: 'image/svg+xml' }));
        await settled();
        expect(begun).toEqual([]);
        expect(kept).toEqual([]);
    });
});

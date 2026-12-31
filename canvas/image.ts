// 「[Opus 5.6] A picture on a canvas. The picture is the element: no bar over it, taken hold of by itself, and in its own shape however large.」

// "nowhere do I see anything about putting an image on a canvas."

import { getCanvasHost } from '../config';
import type { Element } from '../element';
import { imageFrom, type ImageHandle, type ImageHost } from '../image';
import { storeCleanup } from './cleanup';
import type { MakeDraggableOptions } from './element-ui';
import { canvasPlaced } from './placed';

export interface ImagePlacedConfig {
    item: Element;
    /** Type-specific CSS class, as canvasPlaced's. */
    className: string;
    /** Which picture: `sha256:<hex>`, or whatever its host knows it by. */
    url: string;
    /** What is on it, in words. */
    description?: string;
    /** Who fetches it. On a canvas a press takes hold of it, and does not make it the screen. */
    images: Omit<ImageHost, 'grows'>;
    /** Label for drag/resize log messages. */
    logLabel: string;
    draggableOptions?: Partial<MakeDraggableOptions>;
}

export interface ImagePlacedResult {
    element: HTMLElement;
    image: ImageHandle;
}

/** px: how wide one is put down, unless it is less wide itself. */
const WIDE = 480;
/** px: the least it is pulled to, either way. */
const LEAST = 30;
/** 「[Opus 5.6] While its shape is not known.」 */
const SHAPE: readonly [number, number] = [3, 2];

const fitted = ([wide, high]: readonly [number, number]) => {
    const width = Math.min(WIDE, wide);
    return { width: Math.round(width), height: Math.round(width * high / wide) };
};

/** A picture, put on a canvas. The canvas keeps its size as soon as its picture says what it is. */
export function imagePlaced({ item, className, url, description, images, logLabel, draggableOptions }: ImagePlacedConfig): ImagePlacedResult {
    let shape = images.shape?.(url) ?? null;
    // 「[Opus 5.6] One that had a size on the canvas keeps it.」
    const had = item.width !== undefined && item.height !== undefined;
    const { element } = canvasPlaced({
        item,
        className,
        defaults: { x: 0, y: 0, ...fitted(shape ?? [WIDE, WIDE * SHAPE[1] / SHAPE[0]]) },
        resizable: { minWidth: LEAST, minHeight: LEAST, ratio: () => (shape ? shape[0] / shape[1] : null) },
        logLabel,
        ...(draggableOptions ? { draggableOptions } : {}),
    });

    const { get, refuses } = images;
    const image = imageFrom({
        id: item.id, url, get: get.bind(images), fills: true,
        ...(description === undefined ? {} : { description }),
        ...(images.shape ? { shape: images.shape.bind(images) } : {}),
        ...(refuses ? { refuses: refuses.bind(images) } : {}),
        onThere(wide, high) {
            shape = [wide, high];
            if (had) return;
            Object.assign(item, fitted(shape));
            element.style.width = `${item.width}px`;
            element.style.height = `${item.height}px`;
            if (!item.symbol) return;
            const canvasHost = getCanvasHost();
            canvasHost.saveCanvasElement({
                ...canvasHost.getCanvasElements().find((one) => one.id === item.id),
                id: item.id, symbol: item.symbol,
                x: item.x ?? 0, y: item.y ?? 0, width: item.width, height: item.height,
            });
        },
    });
    // 「[Opus 5.6] Under the corner that resizes it.」
    element.prepend(image.element);
    storeCleanup(element, () => image.dispose());
    return { element, image };
}

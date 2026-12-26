/**
 * Canvas-Placed Form — shared wrapper for elements on the canvas workspace.
 *
 * Every canvas-placed element needs:  container, position, drag, and (usually)
 * a title bar and resize handle.  This module provides all of that so each
 * element factory only has to supply its content.
 *
 * Usage:
 *   const { element, titleBar } = canvasPlaced({ element, className, ... });
 *   element.appendChild(myContent);        // factory adds its content
 *   titleBar?.appendChild(extraButton);    // optional: extend the title bar
 */

import { keepOnTop } from '../window/z-order';
import type { Element } from '../element';
import { DEFAULT_COLOR, DEFAULT_TEXT_COLOR } from '../element';
import { setForm, setSymbol } from '../dataset';
import { wearIdentity, wearShadow } from '../paint';
import { holdable } from '../hold';
import { createSymbolSpan, settleSymbolSpan } from '../symbol-span';
import { applyCanvasElementLayout, makeDraggable, preventDrag } from './drag';
import { makeResizable } from './resize';
import { storeCleanup } from './cleanup';
import { createCorner } from '../corner';
import { watchScroll } from '../content/scroll';
import type { MakeDraggableOptions } from './element-ui';

// ── Config ──────────────────────────────────────────────────────────

export interface CanvasPlacedConfig {
    item: Element;
    /** Type-specific CSS class, the one a host's meldability table names. Joined with 'canvas-element'. */
    className: string;
    /** Default position and size when element has no saved layout. */
    defaults: { x: number; y: number; width: number; height: number };
    /** Title bar with label and optional action buttons. Omit for no title bar. */
    titleBar?: { label: string; actions?: HTMLElement[] };
    /** Custom drag handle. Falls back to title bar, then element. */
    dragHandle?: HTMLElement;
    /** Extra options forwarded to makeDraggable. */
    draggableOptions?: Partial<MakeDraggableOptions>;
    /** Enable resize handle. Pass object for custom min dimensions. */
    resizable?: boolean | { minWidth?: number; minHeight?: number };
    /** Extra CSS class(es) for how the resize handle looks (e.g. 'resize-handle--small'). */
    resizeHandleClass?: string;
    /** Size of the resize handle in pixels. Default: CORNER_SIZE. */
    resizeHandleSize?: number;
    /** Label for drag/resize log messages (e.g. 'PyElement'). */
    logLabel: string;
    /** Use minHeight instead of height (for auto-sizing elements). */
    useMinHeight?: boolean;
    /** Existing element to populate (for conversion support). Creates new div if omitted. */
    element?: HTMLElement;
}

export interface CanvasPlacedResult {
    element: HTMLElement;
    titleBar: HTMLElement | null;
}

// ── Factory ─────────────────────────────────────────────────────────

export function canvasPlaced(config: CanvasPlacedConfig): CanvasPlacedResult {
    const { item, className, defaults, logLabel } = config;

    // Container — reuse cursor element from placement mode if available
    const element = config.element ?? item.cursorElement ?? document.createElement('div');
    element.className = `${className} canvas-element`;
    element.dataset.elementId = item.id;
    keepOnTop(element, item.staysOnTop === true);
    // Placed on the canvas, and it says so from birth, as a morph back from a window does (canvas/window.ts).
    // setForm holds its text at the package's sizes, as in every other form (text.ts).
    setForm(element, 'canvasPlaced');
    setSymbol(element, item.symbol);
    element.style.backgroundColor = item.color ?? DEFAULT_COLOR;
    element.style.color = item.textColor ?? DEFAULT_TEXT_COLOR;
    wearIdentity(element, item);
    wearShadow(element, '');
    holdable(element);
    element.style.backdropFilter = 'blur(2px)';

    // Layout
    applyCanvasElementLayout(element, {
        x: item.x ?? defaults.x,
        y: item.y ?? defaults.y,
        width: item.width ?? defaults.width,
        height: item.height ?? defaults.height,
        useMinHeight: config.useMinHeight,
    });

    // Title bar
    let titleBar: HTMLElement | null = null;
    if (config.titleBar) {
        titleBar = document.createElement('div');
        titleBar.className = 'title-bar';

        // Symbol — reuse the span carried across the cursor morph, or render
        // item.symbol natively
        if (item.symbolElement) {
            titleBar.appendChild(settleSymbolSpan(item.symbolElement));
        } else if (item.symbol) {
            titleBar.appendChild(createSymbolSpan(item.symbol));
        }

        const label = document.createElement('span');
        label.textContent = config.titleBar.label;
        titleBar.appendChild(label);

        if (config.titleBar.actions?.length) {
            // 「[Opus 5.5] The host's presses stand together at the bar's end, as the window's controls do (fit.ts).」
            const presses = document.createElement('span');
            presses.className = 'title-bar-presses';
            for (const action of config.titleBar.actions) {
                preventDrag(action);
                presses.appendChild(action);
            }
            titleBar.appendChild(presses);
        }

        element.appendChild(titleBar);
    }

    // Drag
    const dragHandle = config.dragHandle ?? titleBar ?? element;
    const cleanupDrag = makeDraggable(element, dragHandle, item, {
        logLabel,
        ...config.draggableOptions,
    });
    storeCleanup(element, cleanupDrag);

    // Resize
    if (config.resizable) {
        const handle = createCorner(config.resizeHandleSize);
        if (config.resizeHandleClass) {
            handle.classList.add(...config.resizeHandleClass.split(' ').filter(name => name !== ''));
        }
        element.appendChild(handle);

        const resizeOpts = typeof config.resizable === 'object' ? config.resizable : {};
        const cleanupResize = makeResizable(element, handle, item, {
            logLabel,
            ...resizeOpts,
        });
        storeCleanup(element, cleanupResize);
    }

    // What the factory adds after this scrolls where it declares (content/scroll.ts).
    watchScroll(element, item.title);

    return { element, titleBar };
}

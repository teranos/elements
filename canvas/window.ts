/**
 * Canvas-Window Form — morph a canvas-placed element into a floating window and back.
 *
 * Unlike the tray→window path (window/window.ts) which clears the element
 * and rebuilds via renderContent(), this path wraps/unwraps existing children so
 * DOM state (scroll position, textarea content, rendered markdown) is preserved.
 *
 * Canvas coordinate transforms are injected via configureElements({ canvas }).
 */

import { standAt } from '../window/z-order';
import { getLogger, getLogSegment, getCanvasBridge } from '../config';
import { findPlacement, occupiedRects, clampToViewport } from '../window/placement';
import { safeArea } from '../safe-area';
import {
    setCanvasOrigin,
    getCanvasOrigin,
    clearCanvasOrigin,
    setForm,
    getForm,
    getLastPosition,
    setLastPosition,
    getSymbol,
    getElementId,
} from '../dataset';
import { settleWindow } from '../window/settle';
import { watchContent, disarmContentWatch } from '../content/watch';
import { createSymbolSpan } from '../symbol-span';
import { beginMorphToBox, beginMorphToDot, beginMorphToCanvasPlaced } from '../morph-transaction';
import {
    getOpenDuration,
    getRestDuration,
} from '../element';
import { addWindowControls, removeWindowControls } from '../forms/title-bar-controls';
import { setupWindowDrag, teardownWindowDrag } from '../window/drag';
import { setupWindowResize, teardownWindowResize } from '../window/resize';
import { calculateTrayTarget } from '../forms/morphology';
import { readPaint, wearPaint, wearShadow } from '../paint';
import { stashContent } from '../content/stash';
import { holdBody } from '../content/body';
import { watchScroll } from '../content/scroll';

/**
 * The size a lifted element had on the canvas, which is the size its window keeps (Element Axioma).
 */
export function liftedSize(element: HTMLElement): { width: number, height: number } {
    return { width: element.offsetWidth, height: element.offsetHeight };
}

// Key for storing original canvas parent on the element
const CANVAS_PARENT_KEY = '__canvasParent';

/**
 * Inline styles applied during window state that must be cleared on restore.
 *
 * Exported so the settle can be held to it: settle-window.test.ts asserts that
 * every property `settleWindow` writes is a property this list takes back off.
 * A style the window adds and the canvas never removes rides home with the
 * element and changes what it is on the canvas.
 */
export const WINDOW_STYLE_PROPS: (keyof CSSStyleDeclaration)[] = [
    'position', 'left', 'top', 'width', 'height',
    'maxWidth', 'maxHeight',
    'zIndex', 'borderRadius', 'boxShadow',
    'display', 'flexDirection', 'overflow',
];

// The element's own inline styles — border, background — are inherently part
// of the element and the window state never touches them: a note expanded to
// a window is a window that still wears the note's border, the same way it
// keeps the note's background color. Only minHeight is suspended — the
// window owns its box, and a canvas minHeight would override the window's
// explicit height — and it is given back on return.
const SUPPRESSED_STYLE_KEY = '__canvasInlineStyles';
const SUPPRESSED_STYLE_PROPS = ['minHeight'] as const;

/** Exported for tests — the morph paths call this pair. */
export function suppressElementStyles(element: HTMLElement): void {
    const suppressed: Record<string, string> = {};
    for (const prop of SUPPRESSED_STYLE_PROPS) {
        suppressed[prop] = element.style[prop];
        element.style[prop] = '';
    }
    (element as any)[SUPPRESSED_STYLE_KEY] = suppressed;
}

/** Exported for tests — the morph paths call this pair. */
export function restoreElementStyles(element: HTMLElement): void {
    const suppressed = (element as any)[SUPPRESSED_STYLE_KEY] as Record<string, string> | undefined;
    delete (element as any)[SUPPRESSED_STYLE_KEY];
    if (!suppressed) return;
    for (const [prop, value] of Object.entries(suppressed)) {
        // Empty means the element had nothing inline — already the state after
        // suppression.
        if (value) (element.style as any)[prop] = value;
    }
}

// ── Public API ───────────────────────────────────────────────────────

export interface CanvasWindowConfig {
    title: string;
    canvasId: string;
    onClose?: () => void;
    /** When provided, the − button minimizes to tray instead of returning to canvas. Receives the element for adoption. */
    onMinimize?: (element: HTMLElement) => void;
    /** Called after restore completes. Drag/resize handlers persist through morphs — use this for UI updates only. */
    onRestoreComplete: (element: HTMLElement) => void;
}

/**
 * Morph a canvas-placed element into a draggable floating window.
 * Wraps existing children into a scrollable content div — no rebuild.
 */
export function morphCanvasPlacedToWindow(
    element: HTMLElement,
    config: CanvasWindowConfig,
): void {
    // What isInWindowState() answered here: a window, or a canvas-placed element
    // filling the viewport. Both are already off the canvas.
    const form = getForm(element);
    if (form === 'window' || form === 'canvasExpanded') return;

    const log = getLogger();
    const seg = getLogSegment();
    const { title, canvasId, onClose } = config;

    // 1. Save canvas-local position for morph-back, and the size the window keeps
    const kept = liftedSize(element);
    setCanvasOrigin(element, {
        x: element.offsetLeft,
        y: element.offsetTop,
        width: kept.width,
        height: kept.height,
        canvasId,
    });

    // 2. Capture screen rect and original parent before detaching
    const fromRect = element.getBoundingClientRect();
    const originalParent = element.parentElement;

    // 3. Detect existing element title bar (belongs to the element, not the form)
    const existingTitleBar = element.querySelector(':scope > .title-bar') as HTMLElement | null;

    // 4. Wrap non-title-bar children into a scrollable content div
    const contentDiv = document.createElement('div');
    contentDiv.className = 'canvas-window-content content-area';
    contentDiv.style.padding = '0';
    holdBody(contentDiv);
    const children = Array.from(element.childNodes);
    for (const child of children) {
        if (child === existingTitleBar) continue;
        contentDiv.appendChild(child);
    }

    // 5. Reuse existing title bar or create a generic one
    let titleBar: HTMLElement;
    if (existingTitleBar) {
        titleBar = existingTitleBar;
    } else {
        titleBar = document.createElement('div');
        titleBar.className = 'title-bar';
        titleBar.dataset.windowCreated = 'true'; // Mark for removal on restore
        const symbol = getSymbol(element);
        if (symbol) {
            titleBar.appendChild(createSymbolSpan(symbol));
        }
        const titleText = document.createElement('span');
        titleText.textContent = title;
        titleText.style.flex = '1';
        titleBar.appendChild(titleText);
    }

    // 6. Add window controls (minimize/close) to the title bar
    addWindowControls(titleBar, {
        onMinimize: config.onMinimize
            ? () => minimizeCanvasWindowToTray(element, config)
            : () => morphWindowToCanvasPlaced(element, config),
        onClose,
    });

    // 7. Assemble: title bar + content
    element.appendChild(titleBar);
    element.appendChild(contentDiv);
    watchScroll(element, title);

    // 8. Save original parent, detach from canvas, reparent to body as fixed
    (element as any)[CANVAS_PARENT_KEY] = originalParent;
    element.remove();
    element.style.position = 'fixed';
    standAt(element, '1000');
    document.body.appendChild(element);

    // 9. Mark window state
    setForm(element, 'window');

    // 10. Calculate target window rect — the kept size answers to the
    //     viewport (a phone may be the screen), and a remembered position
    //     must not park the controls off-screen
    // Inside the safe area, where its controls can be pressed (safe-area.ts).
    const viewport = safeArea();
    const sized = clampToViewport({ x: 0, y: 0, width: kept.width, height: kept.height }, viewport);
    const targetW = sized.width;
    const targetH = sized.height;
    const remembered = getLastPosition(element);
    const chosen = remembered ? null : findPlacement(
        { width: targetW, height: targetH },
        occupiedRects(element),
        { width: viewport.width, height: viewport.height },
    );
    const { x: targetX, y: targetY } = clampToViewport({
        x: remembered?.x ?? viewport.x + chosen!.x,
        y: remembered?.y ?? viewport.y + chosen!.y,
        width: targetW,
        height: targetH,
    }, viewport);

    // 11. Animate
    beginMorphToBox(
        element,
        fromRect,
        { x: targetX, y: targetY, width: targetW, height: targetH },
        getOpenDuration(),
    ).then(() => {
        // What a window is, wherever it came from (window/settle.ts).
        // This path used to write its own version of that block, and the two
        // drifted: no cap on the box, and a z-index sitting at the base that no
        // press ever raised, so an element lifted off the canvas opened under every
        // window the tray had ever opened and could not be brought forward.
        settleWindow(element, { x: targetX, y: targetY, width: targetW, height: targetH });

        // The window owns its box — suspend minHeight, given back on return.
        // Everything else the element wrote on itself (border, background) is
        // inherently part of the element and stays untouched.
        suppressElementStyles(element);

        // Set up window dragging
        setupWindowDrag(element, titleBar);
        // Every window has a corner a person can size it by.
        setupWindowResize(element);

        // The body is the children this element already had, so it usually draws
        // at once. It is watched all the same: an element lifted off the canvas
        // holding nothing is the same silence as one opened from the tray
        // holding nothing (content/watch.ts).
        watchContent(element, contentDiv, { id: getElementId(element) ?? canvasId, title }, 'CanvasWindow');

        log.debug(seg, `[CanvasWindow] Morphed to window at ${targetX},${targetY}`);
    }).catch(err => {
        log.warn(seg, `[CanvasWindow] Maximize animation failed: ${err}`);
    });
}

/** Shared unwrap logic: remove content div wrapper and window controls from title bar. */
function unwrapWindowContent(element: HTMLElement): void {
    // The body is leaving this wrapper. Whatever it was waiting for, it is not
    // waiting here any more, and a deadline must not fire into a removed div.
    disarmContentWatch(element);

    const contentDiv = element.querySelector('.canvas-window-content');
    const titleBar = element.querySelector('.title-bar');

    if (titleBar) {
        if ((titleBar as HTMLElement).dataset.windowCreated) {
            titleBar.remove(); // Form-created: remove entirely
        } else {
            removeWindowControls(titleBar as HTMLElement); // Element-owned: just strip controls
        }
    }
    if (contentDiv) {
        while (contentDiv.firstChild) {
            element.appendChild(contentDiv.firstChild);
        }
        contentDiv.remove();
    }
}

/**
 * Morph a floating window back to its canvas-placed position.
 * Unwraps children from content div — preserving DOM state.
 */
export function morphWindowToCanvasPlaced(
    element: HTMLElement,
    config: Pick<CanvasWindowConfig, 'onRestoreComplete'>,
): void {
    const form = getForm(element);
    if (form !== 'window' && form !== 'canvasExpanded') return;

    const log = getLogger();
    const seg = getLogSegment();
    const bridge = getCanvasBridge();
    const { onRestoreComplete } = config;

    // 1. Remember window position for next expand
    const windowRect = element.getBoundingClientRect();
    setLastPosition(element, windowRect.left, windowRect.top);

    // 2. Tear down window drag
    teardownWindowDrag(element);
    teardownWindowResize(element);

    // 3. Read canvas origin, convert to current screen coords
    const origin = getCanvasOrigin(element);
    if (!origin) {
        log.warn(seg, `[CanvasWindow] No canvas origin stored, aborting restore`);
        return;
    }

    // canvasToScreen returns coords relative to the canvas container's content layer,
    // not the viewport. Add the container's viewport offset for the fixed-position animation.
    const canvasContainer = document.querySelector(`[data-canvas-id="${origin.canvasId}"]`) as HTMLElement | null;
    const canvasRect = canvasContainer?.getBoundingClientRect() ?? { left: 0, top: 0 };
    const screenPos = bridge
        ? bridge.toScreen(origin.canvasId, origin.x, origin.y)
        : { x: origin.x, y: origin.y };
    const scale = bridge ? bridge.getScale(origin.canvasId) : 1;
    const toRect = {
        x: screenPos.x + canvasRect.left,
        y: screenPos.y + canvasRect.top,
        width: origin.width * scale,
        height: origin.height * scale,
    };

    // 4. Animate back to canvas rect
    beginMorphToCanvasPlaced(element, windowRect, toRect, getRestDuration())
        .then(() => {
            // 5. Unwrap window content
            unwrapWindowContent(element);

            // 6. Back on the canvas, and the element now says so
            setForm(element, 'canvasPlaced');
            clearCanvasOrigin(element);

            // 7. Remove from body, clear window-specific inline styles,
            //    give back the element-owned styles the window suppressed
            element.remove();
            for (const prop of WINDOW_STYLE_PROPS) {
                (element.style as any)[prop] = '';
            }
            restoreElementStyles(element);
            // The window's shadow went with its styles; the element's own glow did not.
            wearShadow(element, '');

            // 8. Restore canvas layout from origin
            element.style.position = 'absolute';
            element.style.left = `${origin.x}px`;
            element.style.top = `${origin.y}px`;
            element.style.width = `${origin.width}px`;
            element.style.height = `${origin.height}px`;

            // 9. Reparent to original canvas container
            const savedParent = (element as any)[CANVAS_PARENT_KEY] as HTMLElement | undefined;
            delete (element as any)[CANVAS_PARENT_KEY];
            if (savedParent && savedParent.isConnected) {
                savedParent.appendChild(element);
            }

            // 10. Notify caller (drag/resize handlers persist through morph)
            onRestoreComplete(element);

            log.debug(seg, `[CanvasWindow] Restored to canvas at ${origin.x},${origin.y}`);
        })
        .catch(err => {
            log.warn(seg, `[CanvasWindow] Restore animation failed: ${err}`);
        });
}

/**
 * Minimize a canvas-morphed window to the tray.
 * Animates toward the tray, cleans up the element, then calls onMinimize.
 */
function minimizeCanvasWindowToTray(
    element: HTMLElement,
    config: CanvasWindowConfig,
): void {
    const form = getForm(element);
    if (form !== 'window' && form !== 'canvasExpanded') return;

    const log = getLogger();
    const seg = getLogSegment();

    // 1. Remember window position for next expand
    const windowRect = element.getBoundingClientRect();
    setLastPosition(element, windowRect.left, windowRect.top);

    // 2. Tear down window drag
    teardownWindowDrag(element);
    teardownWindowResize(element);

    // 3. Find tray target position
    const trayTarget = calculateTrayTarget(element.dataset.elementId);

    // 4. Animate toward tray
    beginMorphToDot(element, windowRect, trayTarget, getRestDuration())
        .then(() => {
            // 5. Stash content, clear state, pass element through
            stashContent(element);
            setForm(element, 'dot');
            clearCanvasOrigin(element);
            element.remove();
            // The wipe takes the window's layout. What the element is painted is
            // not the window's, so it goes on again (Element Axioma) — the tray
            // adopts this element and does not repaint what it arrives wearing.
            const was = readPaint(element);
            element.style.cssText = '';
            wearPaint(element, was);
            delete (element as any)[SUPPRESSED_STYLE_KEY]; // dot state — the record is stale

            // 6. Pass element to caller for tray adoption (same element, no new creation)
            config.onMinimize!(element);

            log.debug(seg, `[CanvasWindow] Minimized to tray`);
        })
        .catch(err => {
            log.warn(seg, `[CanvasWindow] Minimize to tray animation failed: ${err}`);
        });
}

/**
 * Place a canvas-morphed window back onto the currently visible canvas
 * at the screen position where the window is — not at its original origin.
 */
export function placeWindowOnCanvas(
    element: HTMLElement,
    config: Pick<CanvasWindowConfig, 'onRestoreComplete'>,
): void {
    const form = getForm(element);
    if (form !== 'window' && form !== 'canvasExpanded') return;

    const log = getLogger();
    const seg = getLogSegment();
    const bridge = getCanvasBridge();
    const { onRestoreComplete } = config;

    // 1. Find the visible canvas
    const canvasEl = document.querySelector<HTMLElement>('[data-canvas-id]');
    const canvasId = canvasEl?.dataset.canvasId;
    if (!canvasEl || canvasId === undefined) {
        log.warn(seg, `[CanvasWindow] No [data-canvas-id] canvas in the document, aborting place`);
        return;
    }
    const canvasRect = canvasEl.getBoundingClientRect();
    const contentLayer = canvasEl.querySelector('.canvas-content-layer') as HTMLElement | null;
    if (!contentLayer) {
        log.warn(seg, `[CanvasWindow] No content layer in canvas ${canvasId}`);
        return;
    }

    // 2. Remember window position
    const windowRect = element.getBoundingClientRect();
    setLastPosition(element, windowRect.left, windowRect.top);

    // 3. Tear down window drag
    teardownWindowDrag(element);
    teardownWindowResize(element);

    // 4. Convert window position to canvas-local coordinates
    const relX = windowRect.left - canvasRect.left;
    const relY = windowRect.top - canvasRect.top;
    const canvasPos = bridge
        ? bridge.fromScreen(canvasId, relX, relY)
        : { x: relX, y: relY };

    // 5. Element dimensions (from stored origin or default)
    const origin = getCanvasOrigin(element);
    const originW = origin?.width ?? 400;
    const originH = origin?.height ?? 250;

    // 6. Animation target: same screen position, element size scaled by canvas zoom
    const scale = bridge ? bridge.getScale(canvasId) : 1;
    const toRect = {
        x: windowRect.left,
        y: windowRect.top,
        width: originW * scale,
        height: originH * scale,
    };

    // 7. Animate
    beginMorphToCanvasPlaced(element, windowRect, toRect, getRestDuration())
        .then(() => {
            // 8. Unwrap window content
            unwrapWindowContent(element);

            // 9. Back on the canvas, and the element now says so
            setForm(element, 'canvasPlaced');
            clearCanvasOrigin(element);

            // 10. Remove from body, clear window-specific inline styles,
            //     give back the element-owned styles the window suppressed
            element.remove();
            for (const prop of WINDOW_STYLE_PROPS) {
                (element.style as any)[prop] = '';
            }
            restoreElementStyles(element);
            // The window's shadow went with its styles; the element's own glow did not.
            wearShadow(element, '');

            // 11. Place at computed canvas-local position
            element.style.position = 'absolute';
            element.style.left = `${Math.round(canvasPos.x)}px`;
            element.style.top = `${Math.round(canvasPos.y)}px`;
            element.style.width = `${originW}px`;
            element.style.height = `${originH}px`;

            // 12. Reparent to canvas content layer
            contentLayer.appendChild(element);

            // 13. Notify caller
            onRestoreComplete(element);

            log.debug(seg, `[CanvasWindow] Placed on canvas ${canvasId} at ${Math.round(canvasPos.x)},${Math.round(canvasPos.y)}`);
        })
        .catch(err => {
            log.warn(seg, `[CanvasWindow] Place on canvas animation failed: ${err}`);
        });
}

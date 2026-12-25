/**
 * Panel Form - Full-width resizable workspace panel
 *
 * The element morphs from its tray dot into a full-width panel
 * via beginMorphToBox. The panel's target position is the OPPOSITE
 * edge of the system drawer (#system-drawer):
 * - Desktop: system drawer at bottom -> panel anchored to top
 * - Mobile: system drawer at top -> panel anchored to bottom
 *
 * The panel is the primary interaction surface for sustained work.
 * It opens at full viewport height, can be resized by dragging the
 * edge, and snaps to fullscreen when dragged past 90% height.
 * No overlay — the panel is a workspace, not a modal.
 *
 * Same single DOM element axiom — the element itself
 * becomes the panel, no cloning.
 */

import { getLogger, getLogSegment } from '../config';
import { safeAreaInsets } from '../safe-area';
import { applyRestingDotGeometry } from '../tray/proximity';
import { type Element, DEFAULT_COLOR, DEFAULT_TEXT_COLOR } from '../element';
import { wearIdentity, wearShadow } from '../paint';
import { addWindowControls } from './title-bar-controls';
import { homeOf } from './home';
import { disarmContentWatch } from '../content/watch';
import { stashContent } from '../content/stash';
import { renderContent } from '../content/render';
import { keepClearOfKeyboard, backFromKeyboard } from '../window/keyboard';
import { raise, raiseOnInteract } from '../window/z-order';
import {
    setForm,
    setElementId,
    getForm
} from '../dataset';
import { prepareMorphTo, calculateTrayTarget, resetElement } from './morphology';
import { SAY_HELD } from '../content/say';
import { beganOpening, openingAbandoned, openingLeft } from '../content/opening';
import { beginMorphToBox, beginMorphToDot } from '../morph-transaction';
import {
    getOpenDuration,
    getRestDuration,
    getSwipeReturnDuration,
    PANEL_Z_INDEX
} from '../element';

// Type-safe element state — avoids `as any` on DOM elements
const escapeHandlers = new WeakMap<HTMLElement, (e: KeyboardEvent) => void>();
const minimizing = new WeakSet<HTMLElement>();
const resizeCleanups = new WeakMap<HTMLElement, () => void>();
const swipeCleanups = new WeakMap<HTMLElement, () => void>();

/** Fraction of viewport height at which panel snaps to fullscreen */
const FULLSCREEN_SNAP_THRESHOLD = 0.9;
/** Minimum panel height as fraction of viewport */
const MIN_PANEL_HEIGHT_FRACTION = 0.3;

// Swiped down by its title bar, a panel goes back to the tray (Apple Human
// Interface Guidelines, Sheets: "Support swiping to dismiss a sheet"). How far
// is far enough the HIG does not say; these are the package's.
/** Fraction of the screen's height that, dragged past, sends a panel to the tray */
const SWIPE_DISMISS_FRACTION = 0.25;
/** px: the grabber's size, and how far below the panel's top edge it sits */
const GRABBER_WIDTH = 36;
const GRABBER_HEIGHT = 5;
const GRABBER_INSET = 5;
// "No its too hard, too difficult, unforgiving, you expect me to place my finger perfectly": the strip is 16px, and a
// finger is not. Apple Human Interface Guidelines, Layout: a control a finger takes is at least 44 by 44 points.
/** px: how far down from the top of the panel's strip a finger may land and still swipe it */
const SWIPE_ZONE = 44;
/** px: how far a finger moves before it is a swipe and not a tap on what it landed on */
const SWIPE_SLOP = 8;
/** px/ms: a release this fast is a flick, and sends it to the tray from shorter */
const SWIPE_FLICK_SPEED = 0.5;
/** px: a flick shorter than this is a finger settling, not a flick */
const SWIPE_FLICK_MIN = 24;

const grabberTop = (panel: HTMLElement): string => `${(parseFloat(panel.style.paddingTop) || 0) + GRABBER_INSET}px`;

/**
 * A grabber at the top of a panel on a touch screen (Apple Human Interface
 * Guidelines, Sheets: a grabber shows a sheet can be swiped). It is the bar's
 * sign, not a target of its own: touches pass through it to the title bar, and
 * the minimize button is what a screen reader is given. How it looks beyond its
 * place and size is the page's: `.panel-grabber`.
 */
function showGrabber(panel: HTMLElement): void {
    if (typeof window.matchMedia !== 'function' || !window.matchMedia('(pointer: coarse)').matches) return;
    if (panel.querySelector(':scope > .panel-grabber')) return;
    const grabber = document.createElement('div');
    grabber.className = 'panel-grabber';
    grabber.setAttribute('aria-hidden', 'true');
    grabber.style.position = 'absolute';
    grabber.style.left = '50%';
    grabber.style.transform = 'translateX(-50%)';
    // Below the device's own edge, which the panel's top padding keeps clear (keepInsideSafeArea).
    grabber.style.top = grabberTop(panel);
    grabber.style.width = `${GRABBER_WIDTH}px`;
    grabber.style.height = `${GRABBER_HEIGHT}px`;
    grabber.style.borderRadius = `${GRABBER_HEIGHT / 2}px`;
    grabber.style.background = 'currentColor';
    grabber.style.opacity = '0.4';
    grabber.style.pointerEvents = 'none';
    grabber.style.zIndex = '1';
    panel.appendChild(grabber);
}

/** px: a panel's title bar on a touch screen: the grabber's strip, the grabber centred in it */
const STRIP_HEIGHT = GRABBER_INSET * 2 + GRABBER_HEIGHT + 1;

// Hidden from sight and kept for a screen reader: the minimize button is still what one is given.
const UNSEEN: Record<string, string> = {
    position: 'absolute', width: '1px', height: '1px', margin: '0', padding: '0',
    border: '0', overflow: 'hidden', clip: 'rect(0 0 0 0)', 'white-space': 'nowrap',
};

/**
 * "Inefficient use of space." On a touch screen a panel has no title bar row:
 * its title and minimize button said nothing the grabber and the swipe do not.
 * The bar is the grabber's strip, and the swipe is still taken there. Written
 * important, so no page makes it a row again.
 */
function foldToStrip(titleBar: HTMLElement): void {
    if (typeof window.matchMedia !== 'function' || !window.matchMedia('(pointer: coarse)').matches) return;
    for (const name of ['height', 'min-height', 'max-height']) titleBar.style.setProperty(name, `${STRIP_HEIGHT}px`, 'important');
    titleBar.style.setProperty('padding', '0', 'important');
    titleBar.style.setProperty('overflow', 'hidden', 'important');
    titleBar.dataset.strip = '';
    for (const child of Array.from(titleBar.children) as HTMLElement[]) {
        for (const [name, value] of Object.entries(UNSEEN)) child.style.setProperty(name, value, 'important');
    }
}

/** Out of a panel, the bar is a row again: what the strip wrote comes off. */
function unfoldStrip(panel: HTMLElement): void {
    const titleBar = panel.querySelector<HTMLElement>(':scope > .title-bar[data-strip]');
    if (!titleBar) return;
    for (const name of ['height', 'min-height', 'max-height', 'padding', 'overflow']) titleBar.style.removeProperty(name);
    delete titleBar.dataset.strip;
    for (const child of Array.from(titleBar.children) as HTMLElement[]) {
        for (const name of Object.keys(UNSEEN)) child.style.removeProperty(name);
    }
}

/**
 * "currently it only allows me to drag down. But what if we could drag it up? So it covers the top half of the screen."
 * 「[Opus 5.6] A panel over half the screen has another half to go to: up from the lower one, down from the upper one.」
 */
interface Halves {
    /** 「[Opus 5.6] px from where it stands to the other half: less than 0 is up.」 */
    away(): number;
    /** 「[Opus 5.6] It stands in the other half.」 */
    cross(): void;
}

/**
 * A finger on the title bar drags the panel down after it. Let go far enough,
 * or with a flick, and it goes to the tray as its minimize button sends it;
 * short of that, it comes back. A press on a button in the bar is the button's.
 * The mouse is left to the bar as it was. Returns the listeners' removal.
 */
function attachSwipeToTray(panel: HTMLElement, titleBar: HTMLElement, toTray: () => void, halves?: Halves): () => void {
    const controller = new AbortController();
    const { signal } = controller;
    let startY = 0;
    let startAt = 0;
    let dy = 0;
    let swiping = false;

    const back = () => {
        const from = dy;
        swiping = false;
        dy = 0;
        glide(from);
    };
    // 「[Opus 5.6] From `from` px off where it stands, to there.」
    const glide = (from: number) => {
        panel.style.transform = '';
        // With Reduce Motion on, it is simply back (getSwipeReturnDuration).
        const duration = getSwipeReturnDuration();
        if (from !== 0 && duration > 0 && typeof panel.animate === 'function') {
            panel.animate([{ transform: `translateY(${from}px)` }, { transform: 'none' }], { duration, easing: 'ease-out' });
        }
    };

    // Landed in the top SWIPE_ZONE of the panel, on the strip or on what is just under it, a finger may swipe it.
    // It is a swipe once it has moved down SWIPE_SLOP: until then a tap is the tap of what it landed on.
    let landed = false;
    let startX = 0;
    panel.addEventListener('touchstart', (e: TouchEvent) => {
        landed = false;
        if (e.touches.length !== 1) return;
        // A finger on the bar's own button is a press of it, not a swipe.
        if (titleBar.contains(e.target as Node) && (e.target as HTMLElement | null)?.closest?.('button')) return;
        const touch = e.touches[0]!;
        const top = titleBar.getBoundingClientRect().top;
        if (touch.clientY < top || touch.clientY > top + SWIPE_ZONE) return;
        landed = true;
        swiping = false;
        startX = touch.clientX;
        startY = touch.clientY;
        startAt = performance.now();
        dy = 0;
    }, { signal, passive: true });

    panel.addEventListener('touchmove', (e: TouchEvent) => {
        if (!landed) return;
        if (e.touches.length !== 1) { landed = false; if (swiping) back(); return; }
        const touch = e.touches[0]!;
        const down = touch.clientY - startY;
        if (!swiping) {
            if (Math.abs(down) < SWIPE_SLOP && Math.abs(touch.clientX - startX) < SWIPE_SLOP) return;
            // 「[Opus 5.6] Up with no half up there, or more sideways than down: the finger is doing something else.」
            const upToo = halves !== undefined && halves.away() < 0;
            if ((down <= 0 && !upToo) || Math.abs(touch.clientX - startX) > Math.abs(down)) { landed = false; return; }
            swiping = true;
        }
        // The finger is moving the panel, not the page behind it.
        e.preventDefault();
        // 「[Opus 5.6] No further than the other half, which from the upper one is down.」
        const away = halves?.away() ?? 0;
        dy = away > 0 ? Math.min(away, Math.max(0, down)) : Math.max(away, down);
        panel.style.transform = `translateY(${dy}px)`;
    }, { signal, passive: false });

    panel.addEventListener('touchend', () => {
        landed = false;
        if (!swiping) return;
        const elapsed = Math.max(1, performance.now() - startAt);
        const moved = Math.abs(dy);
        const far = moved >= window.innerHeight * SWIPE_DISMISS_FRACTION;
        const flick = moved >= SWIPE_FLICK_MIN && moved / elapsed >= SWIPE_FLICK_SPEED;
        if (!far && !flick) { back(); return; }
        const away = halves?.away() ?? 0;
        if (halves && away !== 0 && Math.sign(dy) === Math.sign(away)) {
            const from = dy - away;
            swiping = false;
            dy = 0;
            // 「[Opus 5.6] It is measured where it stands, not where the finger has it.」
            panel.style.transform = '';
            halves.cross();
            glide(from);
            return;
        }
        // Where the finger left it is where it leaves from.
        swiping = false;
        panel.style.transform = '';
        panel.style.top = `${(parseFloat(panel.style.top) || 0) + dy}px`;
        dy = 0;
        toTray();
    }, { signal });

    panel.addEventListener('touchcancel', () => { landed = false; if (swiping) back(); }, { signal });

    return () => {
        controller.abort();
        panel.style.transform = '';
    };
}

/**
 * Determine panel anchor edge — opposite of system drawer position.
 * The element morphs to this target; there is no separate slide animation.
 */
function detectSlideDirection(): 'from-top' | 'from-bottom' {
    const drawer = document.getElementById('system-drawer');
    if (!drawer) return 'from-top'; // Default: desktop layout

    const rect = drawer.getBoundingClientRect();
    const viewportMid = window.innerHeight / 2;
    // If drawer center is below viewport midpoint, it's at the bottom -> slide from top
    return (rect.top + rect.height / 2) > viewportMid ? 'from-top' : 'from-bottom';
}

/** Panels already listening for their field. */
const heldSays = new WeakSet<HTMLElement>();

/**
 * The panel's background fills the screen; what is in it stays inside the
 * safe area (Apple Human Interface Guidelines, Layout: "place foreground
 * elements like interactive controls within the safe area"). Its edge is
 * pulled in with it, so the edge stays something a finger can take.
 */
function keepInsideSafeArea(panel: HTMLElement): void {
    const insets = safeAreaInsets();
    const at = panel.getBoundingClientRect();
    const top = Math.max(0, insets.top - at.top);
    const bottom = Math.max(0, at.bottom - (window.innerHeight - insets.bottom));
    panel.style.boxSizing = 'border-box';
    panel.style.paddingTop = `${top}px`;
    panel.style.paddingBottom = `${bottom}px`;
    nothingUnderSay(panel);
    panel.style.paddingLeft = `${insets.left}px`;
    panel.style.paddingRight = `${insets.right}px`;
    const handle = panel.querySelector<HTMLElement>(':scope > .panel-resize-handle');
    if (handle?.classList.contains('panel-resize-handle--top')) handle.style.top = `${top}px`;
    if (handle?.classList.contains('panel-resize-handle--bottom')) handle.style.bottom = `${bottom}px`;
}

/**
 * "missed opportunity", in red, under a chat's field; then "This i want", "I want this only": the Claude app's
 * 「[Opus 5.5] composer, a pill, and under it the home bar's strip and nothing else (measured: 34.7pt on a 34pt home bar). A panel」
 * 「[Opus 5.5] that says from a field keeps the strip under it, and its body keeps nothing of its own there.」
 */
function nothingUnderSay(panel: HTMLElement): void {
    const field = panel.querySelector<HTMLElement>('[data-say]');
    const body = panel.querySelector<HTMLElement>(':scope > [data-scroller="body"]');
    if (!body) return;
    if (field) {
        body.dataset.sayOwnPadding ??= body.style.paddingBottom;
        body.style.setProperty('padding-bottom', '0px');
    } else if (body.dataset.sayOwnPadding !== undefined) {
        // 「[Opus 5.5] The body has its own padding under it again, as it was before (render.ts writes it as a shorthand).」
        body.style.paddingBottom = body.dataset.sayOwnPadding;
        delete body.dataset.sayOwnPadding;
    }
}

/**
 * Attach a resize handle to the panel's bottom (from-top) or top (from-bottom) edge.
 * Dragging adjusts panel height. Snaps to fullscreen past 90% viewport height.
 * Returns a cleanup function.
 */
function attachResizeHandle(
    panelElement: HTMLElement,
    direction: 'from-top' | 'from-bottom'
): () => void {
    const log = getLogger();
    const seg = getLogSegment();
    const handle = document.createElement('div');
    handle.className = direction === 'from-top'
        ? 'panel-resize-handle panel-resize-handle--bottom'
        : 'panel-resize-handle panel-resize-handle--top';
    panelElement.appendChild(handle);

    const controller = new AbortController();
    let isDragging = false;
    let startY = 0;
    let startHeight = 0;
    let dragController: AbortController | null = null;

    const onMouseMove = (e: MouseEvent) => {
        if (!isDragging) return;

        const delta = direction === 'from-top'
            ? e.clientY - startY    // Dragging bottom edge down = taller
            : startY - e.clientY;   // Dragging top edge up = taller

        let newHeight = startHeight + delta;
        const vh = window.innerHeight;
        const minHeight = Math.round(vh * MIN_PANEL_HEIGHT_FRACTION);

        newHeight = Math.max(minHeight, Math.min(vh, newHeight));

        // Snap to fullscreen
        const isFullscreen = newHeight / vh >= FULLSCREEN_SNAP_THRESHOLD;
        if (isFullscreen) {
            newHeight = vh;
        }

        panelElement.style.height = `${newHeight}px`;
        panelElement.classList.toggle('panel--fullscreen', isFullscreen);

        // For from-bottom panels, also adjust top position
        if (direction === 'from-bottom') {
            panelElement.style.top = `${vh - newHeight}px`;
        }
        keepInsideSafeArea(panelElement);
    };

    const onMouseUp = () => {
        if (!isDragging) return;
        isDragging = false;
        panelElement.classList.remove('panel--resizing');
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        dragController?.abort();
        dragController = null;

        log.debug(seg, `[Panel] Resized to ${panelElement.offsetHeight}px`);
    };

    handle.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        isDragging = true;
        startY = e.clientY;
        startHeight = panelElement.offsetHeight;

        panelElement.classList.add('panel--resizing');
        document.body.style.cursor = 'ns-resize';
        document.body.style.userSelect = 'none';

        dragController = new AbortController();
        document.addEventListener('mousemove', onMouseMove, { signal: dragController.signal });
        document.addEventListener('mouseup', onMouseUp, { signal: dragController.signal });
    }, { signal: controller.signal });

    return () => {
        controller.abort();
        dragController?.abort();
        handle.remove();
    };
}

/**
 * Morph an element to a full-width panel (no overlay)
 */
export function morphDotToPanel(
    element: HTMLElement,
    item: Element,
    verifyElement: (id: string, element: HTMLElement) => void,
    onRemove: (id: string) => void,
    onMinimize: (element: HTMLElement, item: Element) => void,
    // Content already rendered by a caller that measured it before deciding
    // this is a panel. Rendering again would build the element's content twice.
    preRenderedContent?: HTMLElement,
): void {
    const log = getLogger();
    const seg = getLogSegment();
    // 「[Opus 5.5] The press, unless this is a window that turned out a panel: then it began there (content/opening.ts).」
    beganOpening(element, item);
    let morph: ReturnType<typeof prepareMorphTo>;
    try {
        morph = prepareMorphTo(element, item, verifyElement, 'panel', PANEL_Z_INDEX);
    } catch (error) {
        // 「[Opus 5.5] No morph began: the next press is an opening of its own (content/opening.ts).」
        openingAbandoned(element);
        throw error;
    }
    const fromRect = morph.rect;

    // "when I open Tweak on the phone, it opens for the bottom half of the phone screen"
    // 「[Opus 5.6] Asked by the element (element.ts, opensHalf), and only where a finger is what points.」
    const half = item.opensHalf === true && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    const direction = half ? 'from-bottom' : detectSlideDirection();

    // 「[Opus 5.6] Panel dimensions: full viewport width, full viewport height unless it asked for half」
    const panelWidth = window.innerWidth;
    const panelHeight = half ? Math.round(window.innerHeight / 2) : window.innerHeight;

    // Target position based on slide direction
    const targetX = 0;
    const targetY = direction === 'from-top' ? 0 : window.innerHeight - panelHeight;

    // 「[Opus 5.5] Where it goes when it is minimized, swiped away or left by Escape: the tray.」
    const toRest = () => morphPanelToDot(element, item, verifyElement, onMinimize);

    // Close on Escape
    const escapeHandler = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
            document.removeEventListener('keydown', escapeHandler);
            toRest();
        }
    };
    document.addEventListener('keydown', escapeHandler);
    escapeHandlers.set(element, escapeHandler);

    beginMorphToBox(
        element,
        fromRect,
        { x: targetX, y: targetY, width: panelWidth, height: panelHeight },
        getOpenDuration()
    ).then(() => {
        log.debug(seg, `[Panel] Animation committed for ${item.id}`);

        const directionClass = direction === 'from-top' ? 'panel--from-top' : 'panel--from-bottom';
        // Morph class leaves with the morph; the element's own classes survive
        morph.commitClass(`panel ${half ? '' : 'panel--fullscreen '}${directionClass}`);
        element.style.cssText = '';
        element.style.position = 'fixed';
        element.style.left = `${targetX}px`;
        element.style.top = `${targetY}px`;
        element.style.width = `${panelWidth}px`;
        element.style.height = `${panelHeight}px`;
        // In front on arrival, and in front again whenever it is touched, as a window is.
        raise(element);
        raiseOnInteract(element);
        // A title bar over a body, in a box that clips, as a window is (window/settle.ts):
        // the body has the height left under the title bar and scrolls in it.
        element.style.display = 'flex';
        element.style.flexDirection = 'column';
        element.style.overflow = 'hidden';
        element.style.backgroundColor = item.color ?? DEFAULT_COLOR;
        element.style.color = item.textColor ?? DEFAULT_TEXT_COLOR;
        wearIdentity(element, item);
        wearShadow(element, '');

        // Restore stashed content or render fresh (shared with window.ts)
        const { titleBar } = renderContent(element, item, 'Panel', preRenderedContent);

        // Add window controls (minimize/close) to the title bar
        addWindowControls(titleBar, {
            onMinimize: toRest,
            onReturn: homeOf(element),
            onClose: item.onClose ? () => {
                const handler = escapeHandlers.get(element);
                if (handler) {
                    document.removeEventListener('keydown', handler);
                    escapeHandlers.delete(element);
                }
                cleanupResize(element);
                // 「[Opus 5.5] A closed element is not an element that failed to draw, nor one that opened.」
                disarmContentWatch(element);
                openingLeft(element);
                onRemove(item.id);
                element.remove();
                try { item.onClose!(); } catch (error) {
                    log.error(seg, `[Panel ${item.id}] Error in onClose: ${error instanceof Error ? error.message : String(error)}`);
                }
            } : undefined,
        });

        // Swiped down by its title bar, it goes where the minimize button sends it.
        swipeCleanups.set(element, attachSwipeToTray(element, titleBar, toRest, half ? {
            away: () => (element.classList.contains('panel--from-top') ? 1 : -1) * (window.innerHeight - (parseFloat(element.style.height) || panelHeight)),
            cross: () => {
                const up = !element.classList.contains('panel--from-top');
                element.classList.toggle('panel--from-top', up);
                element.classList.toggle('panel--from-bottom', !up);
                element.style.top = `${up ? 0 : window.innerHeight - (parseFloat(element.style.height) || panelHeight)}px`;
                // 「[Opus 5.6] The edge that is pulled is the one that faces the page.」
                cleanupResize(element);
                resizeCleanups.set(element, attachResizeHandle(element, up ? 'from-top' : 'from-bottom'));
                keepInsideSafeArea(element);
                const grabber = element.querySelector<HTMLElement>(':scope > .panel-grabber');
                if (grabber) grabber.style.top = grabberTop(element);
            },
        } : undefined));

        // Attach resize handle
        const cleanupFn = attachResizeHandle(element, direction);
        resizeCleanups.set(element, cleanupFn);
        keepInsideSafeArea(element);
        // 「[Opus 5.5] A field the host draws later, or takes away, is answered when it does (content/say.ts).」
        if (!heldSays.has(element)) {
            heldSays.add(element);
            // 「[Opus 5.5] Only while it is a panel: the same element told about its field as a window or a dot is not a panel's.」
            element.addEventListener(SAY_HELD, () => {
                if (element.isConnected && getForm(element) === 'panel') keepInsideSafeArea(element);
            });
        }

        // On a touch screen, the title bar is the grabber's strip, and the grabber shows it can be
        // swiped down to the tray.
        foldToStrip(titleBar);
        showGrabber(element);

        // Seen whole, title bar first, while a field in it has the keyboard up (window/keyboard.ts).
        keepClearOfKeyboard(element);
    }).catch(error => {
        log.warn(seg, `[Panel] Animation failed for ${item.id}: ${error instanceof Error ? error.message : String(error)}`);
        // 「[Opus 5.5] The next press is an opening of its own (content/opening.ts).」
        openingAbandoned(element);
        const handler = escapeHandlers.get(element);
        if (handler) {
            document.removeEventListener('keydown', handler);
            escapeHandlers.delete(element);
        }
        // Reattach to tray so the element isn't orphaned — with the classes it had
        setForm(element, 'dot');
        element.remove();
        element.style.cssText = '';
        morph.rollbackClass();
        applyRestingDotGeometry(element);
        setElementId(element, item.id);
        onMinimize(element, item);
    });
}

/** Clean up resize handler for a panel element */
function cleanupResize(element: HTMLElement): void {
    const cleanup = resizeCleanups.get(element);
    if (cleanup) {
        cleanup();
        resizeCleanups.delete(element);
    }
}

/**
 * What a panel takes with it when it goes, wherever it goes: its Escape, its
 * edge, and its content into the stash. Returns where it was, for the road out.
 */
export function leavePanel(panelElement: HTMLElement): DOMRect {
    // It leaves from where it stood before a keyboard came.
    backFromKeyboard(panelElement);
    // The grabber is the panel's, not what it holds: it does not go to the stash.
    panelElement.querySelector(':scope > .panel-grabber')?.remove();
    // And so is the strip: the bar goes to the stash a row.
    unfoldStrip(panelElement);
    const currentRect = panelElement.getBoundingClientRect();

    // Clean up escape handler
    const handler = escapeHandlers.get(panelElement);
    if (handler) {
        document.removeEventListener('keydown', handler);
        escapeHandlers.delete(panelElement);
    }

    // Clean up resize handle
    cleanupResize(panelElement);

    // And the swipe on its title bar: the bar goes to the stash, and comes back to a new panel.
    swipeCleanups.get(panelElement)?.();
    swipeCleanups.delete(panelElement);

    // Stash content (strips window controls, preserves element identity off-DOM)
    stashContent(panelElement);
    return currentRect;
}

/**
 * Morph a panel back into an element (dot)
 */
export function morphPanelToDot(
    panelElement: HTMLElement,
    item: Element,
    verifyElement: (id: string, element: HTMLElement) => void,
    onMorphComplete: (element: HTMLElement, item: Element) => void
): void {
    const log = getLogger();
    const seg = getLogSegment();
    // Re-entrance guard: Escape can fire in quick succession
    if (minimizing.has(panelElement)) return;
    minimizing.add(panelElement);

    verifyElement(item.id, panelElement);
    log.debug(seg, `[Panel] Minimizing ${item.id}`);

    const currentRect = leavePanel(panelElement);

    const trayTarget = calculateTrayTarget(item.id);

    beginMorphToDot(panelElement, currentRect, trayTarget, getRestDuration())
        .then(() => {
            minimizing.delete(panelElement);
            resetElement(panelElement, item, 'Panel', onMorphComplete);
        })
        .catch(error => {
            log.warn(seg, `[Panel] Animation failed for ${item.id}: ${error instanceof Error ? error.message : String(error)}`);
            minimizing.delete(panelElement);
        });
}

/**
 * Element - The universal primitive
 *
 * An element is exactly ONE DOM element for its entire lifetime.
 * It morphs between forms through smooth animations, but the element
 * identity never changes. The forms are named in ./form.ts.
 *
 * All elements are container elements - they can hold child elements in various layout strategies.
 *
 * This file contains just the Element interface and shared constants.
 * Form logic lives in ./forms/*
 */

import type { TrayDestination } from './form';

export interface Element {
    id: string;
    title: string;                       // Plain text — strip any markup before passing
    symbol?: string;                     // Symbol — rendered natively by title bars and the proximity engine
    renderContent: () => HTMLElement;    // Function to render content
    renderTitleBar?: () => HTMLElement;   // Element-specific title bar, enhanced by forms with window controls

    // Form configuration
    opensAs?: TrayDestination;  // What this opens as from the tray. Default: 'window'
    // "should not start at top when opening requiring user to scroll down every single time":
    // 'end' opens scrolled to what was said last, and follows what is said after, unless scrolled up.
    opensAt?: 'end';
    // "I can open Tweak, but I can't see what I'm adjusting":
    // 「[Opus 5.6] on a touch screen its panel is the lower half of the screen, and what is above it stays the page's.」
    opensHalf?: true;
    // "it's supposed to stay at highest z-level, but it's not":
    // 「[Opus 5.6] open, it is over everything else, whatever opens or is touched after it.」
    staysOnTop?: true;
    // TODO: Add 'programmature' form type for full code editor that can minimize to tray
    // No size: an element never declares how big it is. A window measures its content.
    defaultX?: number;                   // Default position
    defaultY?: number;

    // Lifecycle hooks
    onClose?: () => void;

    // Fractal container support - all elements can contain children
    children?: Element[];                  // Child elements this element contains
    layoutStrategy?: 'flow' | 'grid' | 'custom';  // How to layout children (default: flow)
    onSpawnMenu?: () => string[];        // Symbols that can be spawned inside (right-click)

    // Position metadata (pixel coordinates)
    x?: number;                          // X position in pixels
    y?: number;                          // Y position in pixels

    // Size metadata (for resizable elements)
    width?: number;                      // Custom width in pixels
    height?: number;                     // Custom height in pixels

    // Element content: source code, markdown, template, or JSON result
    content?: string;

    // Visual identity — every form (dot, window, panel) reads these.
    // Like color, border is never lost to a morph: the dot a note minimizes
    // into wears the note's border.
    color?: string;      // Background color (default: DEFAULT_COLOR)
    textColor?: string;  // Text color (default: DEFAULT_TEXT_COLOR)
    border?: string;     // CSS border shorthand (default: the form's own border)
    glow?: string;       // CSS box-shadow of the element's own light, worn beside a form's shadow
    heldGlow?: string;   // The glow while it is held (hold.ts). Absent, a held element keeps its glow.

    // Pre-existing DOM element from cursor form (placement mode).
    // When set, canvasPlaced reuses this element instead of creating a new one.
    cursorElement?: HTMLElement;

    // Symbol span extracted from cursor form during placement —
    // the element continuity carrier for `symbol` across a cursor → placed
    // morph. Not a second source of truth: it displays the same string.
    // Absent, renderers create a span from `symbol`.
    symbolElement?: HTMLElement;
}

// "I don't think elements should be having opinions on color"
// 「[Opus 5.6] The host's to give, by name (examples/colours.css); given none, elements' own greys.」
export const DEFAULT_COLOR = 'var(--elements-body,#232323eb)';
export const DEFAULT_TEXT_COLOR = 'var(--elements-text,#fff)';

// Function to check if user prefers reduced motion
function getPrefersReducedMotion(): boolean {
    if (typeof window !== 'undefined' && window.matchMedia) {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false; // Default to animations enabled in test environment
}

// Animation durations in milliseconds
export const OPEN_DURATION_MS = 450;  // Base duration for dot → form
export const REST_DURATION_MS = 350;  // Base duration for form → dot

// Get actual durations considering reduced motion preference
export function getOpenDuration(): number {
    return getPrefersReducedMotion() ? 0 : OPEN_DURATION_MS;
}

export function getRestDuration(): number {
    return getPrefersReducedMotion() ? 0 : REST_DURATION_MS;
}

// A panel swiped down and let go short slides back up to where it stood.
export const SWIPE_RETURN_MS = 200;

export function getSwipeReturnDuration(): number {
    return getPrefersReducedMotion() ? 0 : SWIPE_RETURN_MS;
}

// A tooltip grows out of the text it is said from, and back into it.
export const TOOLTIP_DURATION_MS = 180;

export function getTooltipDuration(): number {
    return getPrefersReducedMotion() ? 0 : TOOLTIP_DURATION_MS;
}

/**
 * How long an element's body may show nothing before the runtime says so.
 *
 * Long enough for a slow answer over a slow link, short enough that a body
 * which is never coming stops being mistaken for one that is. content/watch.ts
 * spends it; a caller may pass its own.
 */
export const CONTENT_DEADLINE_MS = 10000;

/**
 * 「[Opus 5.5] How long an element may take to open, from the press to its body showing」
 * 「[Opus 5.5] what it was opened for (content/opening.ts). An opening longer than this is」
 * 「[Opus 5.5] said as over.」
 *
 * "You yourself set the acceptable limit": 2.5 seconds is the most a page's
 * 「[Opus 5.5] main content may take to show and be called good (Largest Contentful Paint).」
 */
export const OPENING_LIMIT_MS = 2500;

// Window form constants (used by window/window.ts)
export const WINDOW_BORDER_RADIUS = '8px';
export const WINDOW_BOX_SHADOW = '0 4px 12px rgba(0, 0, 0, 0.15)';

// Window chrome dimensions
export const TITLE_BAR_HEIGHT = '32px';
export const WINDOW_BUTTON_SIZE = '24px';
export const CONTENT_PADDING = '16px';

// Panel form constants (used by forms/panel.ts)
export const PANEL_BORDER_RADIUS = '0 0 12px 12px';  // Rounded bottom when sliding from top
export const PANEL_BORDER_RADIUS_BOTTOM = '12px 12px 0 0';  // Rounded top when sliding from bottom
export const PANEL_OVERLAY_BG = 'rgba(0, 0, 0, 0.4)';
export const PANEL_Z_INDEX = '10003';  // Above system drawer (10002)
export const MORPHING_Z_INDEX = '10004';  // Above panels while a morph animates

// Canvas element dimensions
export const CANVAS_ELEMENT_TITLE_BAR_HEIGHT = 32; // Title bar height for canvas-placed elements
export const CANVAS_ELEMENT_CONTENT_PADDING = 8; // Content element padding (reduced from CONTENT_PADDING)
export const CONTENT_INNER_PADDING = 4; // .content CSS padding

// ResizeObserver constraints
export const MAX_VIEWPORT_HEIGHT_RATIO = 0.8; // Don't exceed 80% of viewport height
export const MAX_VIEWPORT_WIDTH_RATIO = 0.8; // Don't exceed 80% of viewport width
export const MIN_WINDOW_HEIGHT = 100; // Minimum window height in pixels
export const MIN_WINDOW_WIDTH = 200; // Minimum window width in pixels

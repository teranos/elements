/**
 * @teranos/elements configuration
 *
 * Dependency injection for host-specific implementations.
 * Call configureElements() at startup to wire in your app's logger
 * and persistence layer.
 *
 * Defaults are safe no-ops so the package works standalone.
 */

import type { CompositionState } from './canvas/composition';
import type { Meldability } from './canvas/meld/meldability';
import { installSpawn } from './canvas/spawn';
import type { SpawnHost } from './canvas/spawn';
import type { Opening } from './content/opening';

export interface Logger {
    debug(segment: string, message: string, metadata?: Record<string, unknown>): void;
    info(segment: string, message: string, metadata?: Record<string, unknown>): void;
    warn(segment: string, message: string, metadata?: Record<string, unknown>): void;
    error(segment: string, message: string, metadata?: Record<string, unknown>): void;
}

export interface Persistence {
    /** Ids of the elements resting in the tray */
    getResting(): string[];
    /** An element has come to rest in the tray */
    addResting(id: string): void;
    /** An element has left the tray for good */
    removeResting(id: string): void;
    // "What I think is a fair expectation is to come back where you left off"
    /** Ids of the elements open from the tray when the page was left; each opens again as the host adds it */
    getOpen?(): string[];
    /** An element has opened from its dot */
    addOpen?(id: string): void;
    /** An element open from its dot is a dot again, or gone */
    removeOpen?(id: string): void;
}

/** Element position and dimensions on a canvas. */
export interface CanvasElementData {
    id: string;
    symbol: string;
    x: number;
    y: number;
    width?: number;
    height?: number;
    content?: string;
    canvas_id?: string;
}

/** Host-provided canvas state — persistence, transform, selection, sync. */
export interface CanvasHost {
    saveCanvasElement(item: CanvasElementData): void;
    getCanvasElements(canvasId?: string): CanvasElementData[];
    getTransform(canvasId: string): { panX: number; panY: number; scale: number };
    getSelectedElementIds(canvasId: string): string[];
    isElementSelected(canvasId: string, elementId: string): boolean;
    saveComposition(composition: CompositionState): void;
    removeComposition(id: string): void;
    findCompositionByElement(elementId: string): CompositionState | null;
    flushSync(): void;
}

/** Coordinate transforms between canvas-local and screen-space. */
export interface CanvasCoordinateBridge {
    toScreen(canvasId: string, x: number, y: number): { x: number; y: number };
    fromScreen(canvasId: string, x: number, y: number): { x: number; y: number };
    getScale(canvasId: string): number;
}

/**
 * Geometry of the dot — the element at rest — and of its fully expanded proximity state.
 *
 * The proximity engine interpolates between min (proximity 0) and max (proximity 1)
 * and writes the result as inline styles, so a host cannot reach this through CSS.
 * It reaches it here instead. Every field is optional; anything omitted keeps the
 * default. All values are px.
 */
export interface DotGeometry {
    /** Dot width at rest. Default by screen: 13 up to 768px wide, 15 up to 900px, 10 above. */
    minWidth?: number;
    /** Dot height at rest. Default by screen: 13 up to 768px wide, 15 up to 900px, 10 above. */
    minHeight?: number;
    /** Width when fully expanded. Default 220. */
    maxWidth?: number;
    /** Height when fully expanded. Default 32. */
    maxHeight?: number;
    /** Border radius at rest; interpolates to 0 when fully expanded. Default 2. */
    borderRadiusMax?: number;
}

export interface ElementConfig {
    logger?: Logger;
    logSegment?: string;
    persistence?: Persistence;
    /** Canvas coordinate transforms — required for canvas-window morphs. */
    canvas?: CanvasCoordinateBridge;
    /** Canvas host — persistence, transform, selection, composition CRUD. */
    canvasHost?: CanvasHost;
    /** Called when an element is removed from the canvas (close/minimize). */
    removeCanvasElement?: (elementId: string) => void;
    /** Dot and expanded-state dimensions used by the proximity engine. */
    dotGeometry?: DotGeometry;
    /** Corner radius of an opened window. Written inline, so CSS cannot reach it. */
    windowBorderRadius?: string;
    /** A resting tray dot shows its element's symbol. Off unless a host turns it on. */
    dotSymbol?: boolean;
    /** The tray's layer. Every window stays below it; a host may keep its own layers above it. */
    trayZIndex?: number;
    /** Which element classes meld with which, and on which side. Unset, nothing melds. */
    meldability?: Meldability;
    /**
     * What a canvas can spawn, and what becomes of an element once it is placed.
     * Given, every element carrying `data-canvas-id` opens the spawn menu on a
     * right-click or a finger held still; the package draws it and carries the
     * choice to where it is put down. Unset, no canvas has one.
     */
    spawn?: SpawnHost;
    /**
     * 「[Opus 5.5] Told of every opening of a window or panel, once its body shows what it was」
     * 「[Opus 5.5] opened for: how long it took, and each step (content/opening.ts).」
     */
    onOpened?: (opening: Opening) => void;
}

// Default no-op logger
const noopLogger: Logger = {
    debug() {},
    info() {},
    warn() {},
    error() {},
};

// Default no-op persistence
const noopPersistence: Persistence = {
    getResting: () => [],
    addResting() {},
    removeResting() {},
};

// Default no-op canvas host
const noopCanvasHost: CanvasHost = {
    saveCanvasElement() {},
    getCanvasElements: () => [],
    getTransform: () => ({ panX: 0, panY: 0, scale: 1 }),
    getSelectedElementIds: () => [],
    isElementSelected: () => false,
    saveComposition() {},
    removeComposition() {},
    findCompositionByElement: () => null,
    flushSync() {},
};

// Default dot geometry — the numbers the proximity engine used to hardcode
const defaultDotGeometry: Required<DotGeometry> = {
    minWidth: 10,
    minHeight: 10,
    maxWidth: 220,
    maxHeight: 32,
    borderRadiusMax: 2,
};

// Active configuration — starts with defaults
let config: {
    logger: Logger;
    logSegment: string;
    persistence: Persistence;
    canvas: CanvasCoordinateBridge | null;
    canvasHost: CanvasHost;
    removeCanvasElement: ((elementId: string) => void) | null;
    dotGeometry: Required<DotGeometry>;
    windowBorderRadius: string;
    dotSymbol: boolean;
    trayZIndex: number;
    meldability: Meldability;
    spawn: SpawnHost | null;
    onOpened: ((opening: Opening) => void) | null;
} = {
    logger: noopLogger,
    logSegment: 'ELEMENT',
    persistence: noopPersistence,
    canvas: null,
    canvasHost: noopCanvasHost,
    removeCanvasElement: null,
    dotGeometry: defaultDotGeometry,
    windowBorderRadius: '8px',
    dotSymbol: false,
    trayZIndex: 100002,
    meldability: {},
    spawn: null,
    onOpened: null,
};

/**
 * Configure the element package with host-specific implementations.
 * Call once at app startup.
 */
export function configureElements(opts: ElementConfig): void {
    if (opts.logger) config.logger = opts.logger;
    if (opts.logSegment) config.logSegment = opts.logSegment;
    if (opts.persistence) config.persistence = opts.persistence;
    if (opts.canvas) config.canvas = opts.canvas;
    if (opts.canvasHost) config.canvasHost = opts.canvasHost;
    if (opts.removeCanvasElement) config.removeCanvasElement = opts.removeCanvasElement;
    if (opts.windowBorderRadius !== undefined) config.windowBorderRadius = opts.windowBorderRadius;
    if (opts.dotSymbol !== undefined) config.dotSymbol = opts.dotSymbol;
    if (typeof opts.trayZIndex === 'number') config.trayZIndex = opts.trayZIndex;
    if (opts.meldability !== undefined) config.meldability = opts.meldability;
    if (opts.spawn) { config.spawn = opts.spawn; installSpawn(); }
    if (opts.onOpened) config.onOpened = opts.onOpened;
    if (opts.dotGeometry) {
        // Field by field, so a partial geometry merges instead of replacing, and
        // so 0 means 0 (a truthiness check would silently drop a zero radius).
        const g = opts.dotGeometry;
        const merged = { ...config.dotGeometry };
        if (typeof g.minWidth === 'number') { merged.minWidth = g.minWidth; restingSet.width = true; }
        if (typeof g.minHeight === 'number') { merged.minHeight = g.minHeight; restingSet.height = true; }
        if (typeof g.maxWidth === 'number') merged.maxWidth = g.maxWidth;
        if (typeof g.maxHeight === 'number') merged.maxHeight = g.maxHeight;
        if (typeof g.borderRadiusMax === 'number') merged.borderRadiusMax = g.borderRadiusMax;
        config.dotGeometry = merged;
    }
}

/** The tray's layer, above every window. */
export function getTrayZIndex(): number {
    return config.trayZIndex;
}

/** Whether a resting tray dot shows its element's symbol. */
export function getDotSymbol(): boolean {
    return config.dotSymbol;
}

/** Who is told of each opening, if anyone is. */
export function getOnOpened(): ((opening: Opening) => void) | null {
    return config.onOpened;
}

/** Get the active logger */
export function getLogger(): Logger {
    return config.logger;
}

/** Get the log segment string */
export function getLogSegment(): string {
    return config.logSegment;
}

/** Get the active persistence layer */
export function getPersistence(): Persistence {
    return config.persistence;
}

/** The host's meld table; empty until a host gives one. */
export function getMeldability(): Meldability {
    return config.meldability;
}

/** What the host spawns, or null while it has said nothing. */
export function getSpawnHost(): SpawnHost | null {
    return config.spawn;
}

/** The host's spawn answers forgotten, as if it had given none. */
export function clearSpawnHost(): void {
    config.spawn = null;
}

/** Get the active canvas host */
export function getCanvasHost(): CanvasHost {
    return config.canvasHost;
}

/** Get the dot geometry, every field resolved to a number */
export function getDotGeometry(): Required<DotGeometry> {
    const resting = restingDotSize();
    return {
        ...config.dotGeometry,
        minWidth: restingSet.width ? config.dotGeometry.minWidth : resting,
        minHeight: restingSet.height ? config.dotGeometry.minHeight : resting,
    };
}

/** Which resting sizes a host set; the rest follow the screen. */
const restingSet = { width: false, height: false };

/** A dot at rest is bigger where a finger aims at it: 13px on a phone, 15px up to 900px, 10px above. */
function restingDotSize(): number {
    if (typeof window.matchMedia !== 'function') return 10;
    if (window.matchMedia('(max-width: 768px)').matches) return 13;
    if (window.matchMedia('(max-width: 900px)').matches) return 15;
    return 10;
}

/** Back to the package's own dot geometry, as if no host had set any. */
export function resetDotGeometry(): void {
    config.dotGeometry = { ...defaultDotGeometry };
    restingSet.width = false;
    restingSet.height = false;
}

/** Corner radius an opened window commits to. */
export function getWindowBorderRadius(): string {
    return config.windowBorderRadius;
}

/** Get the canvas coordinate bridge (null if not configured). */
export function getCanvasBridge(): CanvasCoordinateBridge | null {
    return config.canvas;
}

/** Remove an element from canvas state. No-op if not configured. */
export function removeCanvasElement(elementId: string): void {
    config.removeCanvasElement?.(elementId);
}

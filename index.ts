/**
 * @teranos/elements — Element runtime and type definitions.
 *
 * The element is the universal UI primitive. This package provides the core
 * runtime (tray, proximity engine, morph transactions, forms) and
 * type definitions for element development.
 *
 * Host apps call configureElements() at startup to wire in their logger
 * and persistence. Without configuration, safe defaults apply.
 *
 * Usage:
 *   import { configureElements, Proximity } from '@teranos/elements';
 *   import type { Element, ElementUI, RenderFn } from '@teranos/elements';
 */

// Configuration / dependency injection
export { configureElements, getLogger, getLogSegment, getPersistence, getCanvasHost, getCanvasBridge, getDotGeometry, removeCanvasElement } from './config';
export type { ElementConfig, Logger, Persistence, DotGeometry, CanvasElementData, CanvasHost, CanvasCoordinateBridge } from './config';

// Element primitive — interface + constants
export {
    OPEN_DURATION_MS,
    REST_DURATION_MS,
    CONTENT_DEADLINE_MS,
    OPENING_LIMIT_MS,
    getOpenDuration,
    getRestDuration,
    WINDOW_BORDER_RADIUS,
    WINDOW_BOX_SHADOW,
    TITLE_BAR_HEIGHT,
    WINDOW_BUTTON_SIZE,
    CONTENT_PADDING,
    PANEL_BORDER_RADIUS,
    PANEL_BORDER_RADIUS_BOTTOM,
    PANEL_OVERLAY_BG,
    PANEL_Z_INDEX,
    CANVAS_ELEMENT_TITLE_BAR_HEIGHT,
    CANVAS_ELEMENT_CONTENT_PADDING,
    CONTENT_INNER_PADDING,
    MAX_VIEWPORT_HEIGHT_RATIO,
    MAX_VIEWPORT_WIDTH_RATIO,
    MIN_WINDOW_HEIGHT,
    MIN_WINDOW_WIDTH,
    DEFAULT_COLOR,
    DEFAULT_TEXT_COLOR,
} from './element';
export type { Element } from './element';

// The forms an element can take — the list the type, the stylesheets and
// the morph functions all read from. AXIOMAS.md names the noun; this names them.
export { FORMS, TRAY_DESTINATIONS, isForm, isTrayDestination } from './form';
export type { Form, FormTable, TrayDestination } from './form';

// Dataset attribute helpers
export {
    setForm,
    getForm,
    getLastPosition,
    setLastPosition,
    getLastSize,
    setLastSize,
    hasProximityText,
    setProximityText,
    getElementId,
    setElementId,
    setCanvasOrigin,
    getCanvasOrigin,
    clearCanvasOrigin,
    getSymbol,
    setSymbol,
    setContentState,
    getContentState,
} from './dataset';

// What an element's body is showing — the states, and the watch that settles them.
// A form with chrome and an empty body is a state the form
// table cannot name; these name it.
export { CONTENT_STATES, isContentState, isSettled } from './content/state';
export type { ContentState, ContentStateTable } from './content/state';
export {
    watchContent,
    disarmContentWatch,
    declareContent,
    showsSomething,
    isWatched,
} from './content/watch';
// 「[Opus 5.5] How long an element took to open, and what it waited on (content/opening.ts)」
export { waitingOn, type Opening, type OpeningStep } from './content/opening';

// Proximity engine
export { Proximity, applyRestingDotGeometry } from './tray/proximity';

// Symbol rendering — the one way item.symbol becomes DOM
export { createSymbolSpan, settleSymbolSpan } from './symbol-span';

// Morph transactions — Web Animations API, taken or abandoned
export {
    beginMorphToDot,
    beginMorphToBox,
    beginMorphToCanvasPlaced,
    cancelMorph,
} from './morph-transaction';

// Form helpers
export {
    verifyElementAxiom,
    prepareMorphTo,
    calculateTrayTarget,
    resetElement,
} from './forms/morphology';

export { addWindowControls, removeWindowControls } from './forms/title-bar-controls';
export type { WindowControlsConfig } from './forms/title-bar-controls';

export { stashContent, restoreContent, hasStash } from './content/stash';

// Where an element scrolls: the package's body, or the scroller a host declares
export { declareScroller, watchScroll, expectScroll, expectFits } from './content/scroll';
// A chat's field takes the bottom of its element, the whole width (content/say.ts)
export { declareSay, sayFrom } from './content/say';
// 「[Opus 5.6] The bottom of an element, held by a package outside this one: teranos/agentic-chat (content/bottom.ts)」
export { holdBottomWith, type HoldBottom } from './content/bottom';
export { choicesFrom, type Choice, type ChoiceOfOne, type ChoiceOfMany, type Choices } from './content/choices';
export { pillFrom, pillIn, PILL_RESTED, type PillHandle } from './forms/pill';
// 「[Fable 5.2] A surface an agent says, drawn: A2UI v1.0 (content/surface.ts)」
export { surfaceFrom, surfacePillFrom, SURFACE_CATALOG, ELEMENTS_CATALOG, type Surface, type SurfaceAction, type SurfaceHandle, type SurfacePill } from './content/surface';

export { renderContent } from './content/render';
export type { RenderContentResult } from './content/render';

// Canvas-window form — canvas ↔ window morphing
export {
    morphCanvasPlacedToWindow,
    morphWindowToCanvasPlaced,
    placeWindowOnCanvas,
} from './canvas/window';
export type { CanvasWindowConfig } from './canvas/window';

// Expand-to-window — unified lifecycle wiring
export { wireExpandToWindow } from './canvas/expand-to-window';
export type { ExpandToWindowConfig } from './canvas/expand-to-window';

// Window drag — standalone, no canvas dependency
export { setupWindowDrag, teardownWindowDrag } from './window/drag';

// Window resize — the one way a window takes a size it was not measured to
export { setupWindowResize, teardownWindowResize } from './window/resize';

// The resize corner — placed and sized by the package, dressed by the host
export { createCorner, CORNER_SIZE } from './corner';

// Placement — where an element lands when nothing says where
export { findPlacement, occupiedRects, overlapArea, placementCost, clampToViewport } from './window/placement';
export type { PlacementOpts, Rect, Size } from './window/placement';

// Stacking — the last window touched is the one in front
export { raise, raiseOnInteract } from './window/z-order';

// Held — a press until it is let go: the held one wears its held glow
export { holdable, isHeld } from './hold';

// Forms — every morph names both ends, in the names the table holds
export { morphDotToWindow, morphWindowToDot } from './window/window';
export { morphDotToWorkspace, morphWorkspaceToDot } from './canvas/workspace';
export { morphDotToPanel, morphPanelToDot } from './forms/panel';
export { tooltipFrom } from './forms/tooltip';
export { buttonFrom } from './forms/button';
export type { ButtonOptions } from './forms/button';
// A press: button form that does what it says, once or in two stages; the same size at every stage
export { pressFrom, pressSizeFor, AtField, MEANS, ON_MEANS, HELD, CREATES, SQUARE, ARMED_FOR_MS, PRESS_SIZES } from './forms/press';
// A field: one line of text with its label, the package's only field but the chat's
export { fieldFrom, KEYBOARDS } from './forms/field';
export { checkboxFrom } from './forms/checkbox';
export { sliderFrom } from './forms/slider';
export { imageFrom } from './image';
export { imagePlaced } from './canvas/image';
export { picturesFrom } from './pictures';
export type { Picture, Pictures, PicturesHandle } from './pictures';
export type { ImagePlacedConfig, ImagePlacedResult } from './canvas/image';
export { dateTimeFrom } from './forms/date-time';
export { dividerFrom } from './divider';
export { cardFrom } from './forms/card';
export type { Card, CardHandle } from './forms/card';
export { menuFrom } from './menu';
export type { Menu, MenuHandle, MenuRow } from './menu';
export { deeper } from './levels';
export type { Level } from './levels';
export { wayOut } from './way-out';
export type { Step } from './way-out';
export { flowFrom } from './forms/flow';
export { AX } from './forms/ax';
export type { Flow, FlowStep, FlowHandle } from './forms/flow';
export type { Field, FieldHandle, Keyboard } from './forms/field';
export type { Checkbox, CheckboxHandle } from './forms/checkbox';
export type { Slider, SliderHandle } from './forms/slider';
export type { Image, ImageHandle, ImageHost, ImageSize, ImageFit } from './image';
export type { DateTime, DateTimeHandle } from './forms/date-time';
export type { Divider } from './divider';
export type { Press, OnePress, SquarePress, SquareHandle, CirclePress, TwoPress, UndoablePress, IrrevocablePress, CreatingPress, PressHandle, PressSize } from './forms/press';
export { beginMorphToTooltip, beginMorphToAnchor, beginMorphToButton } from './morph-transaction';
export type { TooltipBox } from './morph-transaction';
export type { TooltipTiming, Says, Anchor } from './forms/tooltip';

// Cursor form — transient placement preview
export { createCursorElement, attachCursorToMouse, prepareCursorForPlacement, commitCursorPlacement } from './canvas/cursor';

// The spawn menu — what a right-click or a held finger opens on a canvas
export { isSpawnMenuOpen, isPlacementActive, cancelPlacement, resetSpawn } from './canvas/spawn';
export type { SpawnEntry, SpawnHost } from './canvas/spawn';
export { onTouchHold, HOLD_MS, HOLD_SLOP_PX } from './canvas/touch-hold';
export type { TouchHold, TouchHoldOptions } from './canvas/touch-hold';

// Canvas-placed factory (CPLCD)
export { canvasPlaced } from './canvas/placed';
export type { CanvasPlacedConfig, CanvasPlacedResult } from './canvas/placed';

// The tray singleton
export { tray } from './tray/tray';

// Composition types — canonical, package-owned (CTYPE)
export type { CompositionEdge, CompositionState, EdgeDirection } from './canvas/composition';
export { buildEdgesFromChain, extractElementIds } from './canvas/composition';

// Edge graph — pure DAG traversal and layout (EWALK + GRDLP)
export {
    getRootElementIds,
    getLeafElementIds,
    isPortFree,
    isConnectedGraph,
    computeGridPositions,
} from './canvas/edge-graph';

// Touch browse
export { setupTouchBrowse, findPeakedElement } from './tray/touch-browse';
export type { TouchBrowseHost } from './tray/touch-browse';

// Meld system
export {
    canInitiateMeld,
    canReceiveMeld,
    findMeldTarget,
    checkDirectionalProximity,
    PROXIMITY_THRESHOLD,
    MELD_THRESHOLD,
} from './canvas/meld/detect';
export { applyMeldFeedback, clearMeldFeedback } from './canvas/meld/feedback';
export {
    performMeld,
    extendComposition,
    reconstructMeld,
    isMeldedComposition,
    unmeldComposition,
    detachElement,
} from './canvas/meld/composition';
export {
    getInitiatorClasses,
    getTargetClasses,
    getCompatibleTargets,
    getCompatibleDirections,
    areClassesCompatible,
    getCompositionElementIds,
    getElementClass,
    getMeldOptions,
    selectPreferredMeldOption,
} from './canvas/meld/meldability';
export type { PortRule, Meldability, MeldOption } from './canvas/meld/meldability';

// Canvas drag interaction (DRAGR)
export {
    makeDraggable,
    applyCanvasElementLayout,
    preventDrag,
} from './canvas/drag';
export type { CanvasElementLayoutOptions } from './canvas/drag';

// Canvas resize interaction
export { makeResizable } from './canvas/resize';
export type { MakeResizableOptions } from './canvas/resize';

// Element lifecycle cleanup
export {
    storeCleanup,
    runCleanup,
    cleanupResizeObserver,
    setupElementResizeObserver,
} from './canvas/cleanup';

// Where a dragged window sits and how wide it is
export { reflowBox } from './window/reflow';
export type { Box } from './window/reflow';

// ElementUI DOM primitives — the pure half of the ElementUI factory
export { createInput, createButton, createStatusLine } from './canvas/ui-primitives';

// Sparkline — numbers to a line that answers pointing; what the numbers mean is the host's
export { renderSparkline, wireLineTooltips, stepAt } from './sparkline';

// Text size — the package's, entirely: a size from the set, or it does not compile
export { TEXT_SIZES, FIELD_TEXT_SIZE, sizeText } from './text';
export type { TextSize } from './text';
// "elements should own gaps right? So no consumers can disagree"
export { GAPS, gapAt } from './gap';
export type { GapSize } from './gap';

// 「[Sonnet 5.5] Switch — two ends written on it, the lit one in effect; not a form, a thing an element draws with」
export { switchFrom, SWITCH_HEIGHT } from './switch';
export type { Switch, SwitchHandle } from './switch';

// Table — heads and rows in the package's shape and look; what a cell says and a press opens is the host's
export { createTable, tableCell, MAX_TABLE_COLUMNS } from './table';
export { COMPACT, COMPACT_WIDTH, COMPACT_HEIGHT, sizeClasses } from './compact';
export type { SizeClass } from './compact';
export type { TableCell, TableRow, TableHeads, TableCells, TableShow, TableShows } from './table';

// Approvals — a list of what waits on a human; every press is handed to the host
export { renderApprovals, approvalFrom } from './approvals/approvals';
export type { Approval, ApprovalOption, ApprovalStep, ApprovalAside, ApprovalCheck, ApprovalHost, ApprovalHandle, ApprovalRoll } from './approvals/approvals';
// What approvals are made of, for any element that has more to show than it wants on screen,
// or something that runs in parts
export { growInPlace, table } from './approvals/grow';
export { segmentStrip, paintSegment } from './approvals/segments';
export type { SegmentState } from './approvals/segments';
export { shatter } from './approvals/shatter';

// ElementUI interface and related types
export type {
    ElementUI,
    ElementModule,
    ElementDef,
    RenderFn,
    ElementOpts,
    FetchOpts,
    MeldEvent,
    SpawnResultDetail,
    MakeDraggableOptions,
    AttestationQuery,
    Attestation,
} from './canvas/element-ui';

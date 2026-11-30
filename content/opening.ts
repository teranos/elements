/**
 * 「[Opus 5.5] How long an element took to open, said by the element.」
 *
 * "How could I prove that it's taking x amount of time before I even get to see the chat transcript?"
 * "App knows about battery usage and reports it. Live"
 *
 * 「[Opus 5.5] A chat on a phone opened onto 16 seconds of waiting, and nothing the system」
 * 「[Opus 5.5] keeps said so: the content watch (watch.ts) counts "Asking the node who」
 * 「[Opus 5.5] answers…" as a body that drew, and it did. What the person opened it for」
 * 「[Opus 5.5] had not arrived. Only the element knows what that is, so the element names」
 * 「[Opus 5.5] what it waits on (`waitingOn`), and the opening is not over until each of」
 * 「[Opus 5.5] those has arrived.」
 *
 * 「[Opus 5.5] An opening runs from the press (a window or panel beginning its morph from a」
 * 「[Opus 5.5] dot) to the body showing what it was opened for: the morph committed, the」
 * 「[Opus 5.5] body drew, and nothing named is still awaited. It is then one record, said」
 * 「[Opus 5.5] to the host (`configureElements({ onOpened })`), to the log (warn when over」
 * 「[Opus 5.5] OPENING_LIMIT_MS), and on the element (`data-opened`, in ms).」
 *
 * 「[Opus 5.5] An opening still going when the limit passes is said then, with what it is」
 * 「[Opus 5.5] still waiting on: a wait that never ends is the worst of them, and would」
 * 「[Opus 5.5] otherwise never be said at all.」
 *
 * 「[Opus 5.5] Scope, as watch.ts's: a window or panel opened from a tray dot. A workspace」
 * 「[Opus 5.5] and an element lifted off the canvas are not timed.」
 */

import { getLogger, getLogSegment, getOnOpened } from '../config';
import { OPENING_LIMIT_MS } from '../element';

/** One step of an opening, in ms from the press. */
export interface OpeningStep {
    /** `morph`, `body`, or what the element named it waited on. */
    what: string;
    fromMs: number;
    toMs: number;
}

/** One opening of one element, from the press to its body showing what it was opened for. */
export interface Opening {
    id: string;
    title: string;
    /** When the press was, on the wall clock (ISO 8601). */
    at: string;
    tookMs: number;
    /** Took longer than OPENING_LIMIT_MS. */
    over: boolean;
    steps: OpeningStep[];
}

/** Who an opening is of: an Element satisfies it. */
export interface OpeningSubject {
    id: string;
    title: string;
}

interface Timeline {
    subject: OpeningSubject;
    began: number;
    at: string;
    limitMs: number;
    committed: number | null;
    drew: number | null;
    limit: ReturnType<typeof setTimeout> | null;
    checking: boolean;
    /** Said: what is waited on after it is no part of it. */
    done: boolean;
    /** Becoming another form while open, or still opening: the press it began with stands. */
    continues: boolean;
    /** Its body is in the stash on its way to the next form: not said until that form has it. */
    handingOff: boolean;
    /** When an open window began handing its body to a panel, and when the panel had it. */
    handed: { from: number; to: number | null } | null;
    /** Watches for a wait's node leaving the element, while one is awaited. */
    watch: MutationObserver | null;
}

interface Wait {
    node: Node;
    what: string;
    from: number;
    to: number | null;
    /** The element it was counted in, once it was: its node may leave it for a while (a handoff's stash). */
    in: HTMLElement | null;
}

const timelines = new WeakMap<HTMLElement, Timeline>();
/** Every wait named and not yet counted in an opening: its node may not be in its element yet. */
const waits = new Set<Wait>();
/** A wait never counted in an opening, arrived or not, is let go this long after it was last heard of. */
const FORGOTTEN_MS = 60000;

let now = (): number => performance.now();

/** The clock openings are timed by. For tests, which say exactly how much time passed. */
export function clockOpeningsBy(clock: () => number): void {
    now = clock;
}

/** Whether a wait named for this node is held. For tests. */
export function holds(node: Node): boolean {
    return Array.from(waits).some(wait => wait.node === node);
}

/** The sweep that lets go of what no opening will count, a minute after the last wait was named. */
let sweep: ReturnType<typeof setTimeout> | null = null;

function sweepLater(): void {
    if (sweep !== null) clearTimeout(sweep);
    sweep = setTimeout(() => {
        sweep = null;
        forget();
        if (waits.size > 0) sweepLater();
    }, FORGOTTEN_MS + 1);
}
const round = (ms: number): number => Math.round(ms);

/**
 * 「[Opus 5.5] A press began opening this element. A window that turns out to be a panel」
 * 「[Opus 5.5] begins once: the opening is from the first press.」
 */
export function beganOpening(element: HTMLElement, subject: OpeningSubject, limitMs: number = OPENING_LIMIT_MS): void {
    const going = timelines.get(element);
    if (going?.continues) { going.continues = false; return; }
    if (going && going.committed === null && !going.done) return;
    if (going) stop(going);
    const timeline: Timeline = {
        subject: { id: subject.id, title: subject.title },
        began: now(),
        at: new Date().toISOString(),
        limitMs,
        committed: null,
        drew: null,
        limit: null,
        checking: false,
        done: false,
        continues: false,
        handingOff: false,
        handed: null,
        watch: null,
    };
    timeline.limit = setTimeout(() => stillOpening(element, timeline), limitMs);
    timelines.set(element, timeline);
}

/**
 * 「[Opus 5.5] An element already open becomes another form (a window that holds more than a」
 * 「[Opus 5.5] window may becomes a panel): no press, so no new opening. One still opening」
 * 「[Opus 5.5] keeps the press it began with.」
 */
export function openingContinues(element: HTMLElement): void {
    const timeline = timelines.get(element);
    if (!timeline) return;
    timeline.continues = true;
    timeline.handingOff = true;
    if (!timeline.done) timeline.handed = { from: now(), to: null };
}

/** The morph failed, and the element went back: the next press is an opening of its own. */
export function openingAbandoned(element: HTMLElement): void {
    const timeline = timelines.get(element);
    if (!timeline || timeline.done) return;
    stop(timeline);
    timeline.done = true;
    timelines.delete(element);
}

/**
 * 「[Opus 5.5] The person left it before it opened: minimized to the tray, or closed. It was」
 * 「[Opus 5.5] not opened, whatever arrives after. A window handing its body to the panel it」
 * 「[Opus 5.5] becomes is not left: that opening goes on.」
 */
export function openingLeft(element: HTMLElement): void {
    const timeline = timelines.get(element);
    if (!timeline || timeline.done || timeline.handingOff) return;
    openingAbandoned(element);
}

/** The morph committed: the element is in its form, its body mounted. */
export function openingCommitted(element: HTMLElement): void {
    const timeline = timelines.get(element);
    if (!timeline) return;
    // 「[Opus 5.5] The next form has the body that was handed to it.」
    if (timeline.handingOff) {
        timeline.handingOff = false;
        if (timeline.handed) timeline.handed.to = now();
        check(element);
        return;
    }
    if (timeline.committed !== null) return;
    timeline.committed = now();
    // 「[Opus 5.5] A body may have said it shows something before the morph committed (a button's, carried).」
    if (timeline.drew !== null) check(element);
}

/** The body shows something (watch.ts). */
export function openingDrew(element: HTMLElement): void {
    const timeline = timelines.get(element);
    if (!timeline || timeline.drew !== null) return;
    timeline.drew = now();
    check(element);
}

/**
 * 「[Opus 5.5] Say that what this node is in waits on something: the element is not open」
 * 「[Opus 5.5] until it arrives. Call what is returned when it has, or has failed: either」
 * 「[Opus 5.5] way it is no longer awaited. The node may be one not yet in its element.」
 */
export function waitingOn(node: Node, what: string): () => void {
    if (typeof what !== 'string' || what.trim() === '') {
        throw new TypeError('a wait is named by what it waits on, and this one says nothing');
    }
    forget();
    const wait: Wait = { node, what: what.trim(), from: now(), to: null, in: null };
    // 「[Opus 5.5] In an element whose opening was said, or that is not opening: no opening waits on it.」
    const element = owner(node);
    const timeline = element ? timelines.get(element) : undefined;
    wait.in = element;
    if (!element || (timeline && !timeline.done)) {
        waits.add(wait);
        sweepLater();
    }
    return () => {
        if (wait.to !== null) return;
        wait.to = now();
        if (!waits.has(wait)) return;
        const at = owner(node);
        if (at) check(at);
    };
}

function owner(node: Node): HTMLElement | null {
    const start = node.nodeType === 1 ? (node as HTMLElement) : node.parentElement;
    return (start?.closest('[data-element-id]') as HTMLElement | null) ?? null;
}

/** Once what is said in this task has been said: the next wait is named in the task the last arrived in. */
function check(element: HTMLElement): void {
    const timeline = timelines.get(element);
    if (!timeline || timeline.checking || timeline.done) return;
    timeline.checking = true;
    setTimeout(() => {
        timeline.checking = false;
        if (timelines.get(element) !== timeline || timeline.done || timeline.handingOff) return;
        if (timeline.committed === null || timeline.drew === null) return;
        const mine = Array.from(waits).filter(wait => element.contains(wait.node));
        for (const wait of mine) wait.in = element;
        if (mine.some(wait => wait.to === null)) {
            // 「[Opus 5.5] A wait's node may leave the element without arriving: the host drew something else.」
            watchForLeaving(element, timeline);
            return;
        }
        for (const wait of mine) waits.delete(wait);
        forget();
        ended(element, timeline, mine);
    }, 0);
}

function watchForLeaving(element: HTMLElement, timeline: Timeline): void {
    if (timeline.watch || typeof MutationObserver !== 'function') return;
    timeline.watch = new MutationObserver(() => check(element));
    timeline.watch.observe(element, { childList: true, subtree: true });
}

function stop(timeline: Timeline): void {
    if (timeline.limit) clearTimeout(timeline.limit);
    timeline.limit = null;
    timeline.watch?.disconnect();
    timeline.watch = null;
}

/** Lets go of a wait no opening will count: a minute after it was last heard of, unless an opening in the page still waits on it. */
function forget(): void {
    const at = now();
    for (const wait of waits) {
        if (at - (wait.to ?? wait.from) <= FORGOTTEN_MS) continue;
        const element = owner(wait.node) ?? wait.in;
        const timeline = element ? timelines.get(element) : undefined;
        // 「[Opus 5.5] An element taken out of the page will not finish opening.」
        if (timeline && !timeline.done && element!.isConnected) continue;
        waits.delete(wait);
    }
}

function stepsOf(timeline: Timeline, mine: Wait[]): OpeningStep[] {
    const from = timeline.began;
    const steps: OpeningStep[] = [
        { what: 'morph', fromMs: 0, toMs: round(timeline.committed! - from) },
        // 「[Opus 5.5] A body that showed before the morph committed (a button's, carried) showed by the commit.」
        { what: 'body', fromMs: round(timeline.committed! - from), toMs: round(Math.max(timeline.drew!, timeline.committed!) - from) },
    ];
    // 「[Opus 5.5] The panel an open window became: open once the panel has the body.」
    if (timeline.handed?.to != null) {
        steps.push({ what: 'panel', fromMs: round(timeline.handed.from - from), toMs: round(timeline.handed.to - from) });
    }
    for (const wait of [...mine].sort((a, b) => a.from - b.from)) {
        steps.push({ what: wait.what, fromMs: round(wait.from - from), toMs: round(wait.to! - from) });
    }
    return steps;
}

function said(steps: Array<{ what: string; fromMs: number; toMs?: number }>): string {
    return steps.map(step => `${step.what} ${step.fromMs}–${step.toMs ?? '…'}`).join(', ');
}

function ended(element: HTMLElement, timeline: Timeline, mine: Wait[]): void {
    timeline.done = true;
    stop(timeline);
    const steps = stepsOf(timeline, mine);
    const tookMs = Math.max(...steps.map(step => step.toMs));
    const opening: Opening = {
        id: timeline.subject.id,
        title: timeline.subject.title,
        at: timeline.at,
        tookMs,
        over: tookMs > timeline.limitMs,
        steps,
    };
    element.dataset.opened = String(tookMs);
    const log = getLogger();
    const message = `[Opened] ${opening.id} in ${tookMs}ms: ${said(steps)}`;
    const metadata = { item: opening.id, title: opening.title, at: opening.at, tookMs, over: opening.over, steps };
    if (opening.over) log.warn(getLogSegment(), message, metadata);
    else log.info(getLogSegment(), message, metadata);
    getOnOpened()?.(opening);
}

function stillOpening(element: HTMLElement, timeline: Timeline): void {
    timeline.limit = null;
    const limitMs = timeline.limitMs;
    if (timelines.get(element) !== timeline) return;
    const from = timeline.began;
    // 「[Opus 5.5] While its body is in the stash on its way to the panel, its waits are the ones it counted before.」
    const pending = Array.from(waits).filter(wait => wait.to === null
        && (element.contains(wait.node) || (timeline.handingOff && wait.in === element)));
    const steps: Array<{ what: string; fromMs: number; toMs?: number }> = [];
    steps.push({ what: 'morph', fromMs: 0, ...(timeline.committed !== null ? { toMs: round(timeline.committed - from) } : {}) });
    for (const wait of pending) steps.push({ what: wait.what, fromMs: round(wait.from - from) });
    getLogger().warn(getLogSegment(), `[Opening] ${timeline.subject.id} still opening after ${limitMs}ms: ${said(steps)}`, {
        item: timeline.subject.id,
        title: timeline.subject.title,
        at: timeline.at,
        limitMs,
        waitingOn: pending.map(wait => wait.what),
    });
}

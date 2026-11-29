/**
 * 「[Opus 5.5] How long an element took to open, said by the element.」
 *
 * "How could I prove that it's taking x amount of time before I even get to see the chat transcript?"
 *
 * 「[Opus 5.5] A chat on a phone opened onto 6 seconds of an empty window, then 10 more of」
 * "Asking the node who answers…", then the transcript: 16 seconds, and no
 * 「[Opus 5.5] test, log, trace or metric anywhere said so. Three screenshots were the only」
 * 「[Opus 5.5] record. These are the assertions that would have said it instead.」
 *
 * 「[Opus 5.5] Personas:」
 * 「[Opus 5.5] - Tim: Happy path — an opening is one record: when it began, each step, how long it took」
 * 「[Opus 5.5] - Spike: Edge cases — a wait never named, a wait that ends before the body is mounted, past the limit」
 * 「[Opus 5.5] - Jenny: Complex scenarios — waits one after another, a wait that never ends, a body replaced」
 */

import { describe, test, expect, beforeEach, jest } from 'bun:test';
import { configureElements } from '../config';
import { getContentState } from '../dataset';
import { OPENING_LIMIT_MS } from '../element';
import {
    beganOpening, openingCommitted, openingDrew, openingAbandoned, openingContinues, waitingOn,
    clockOpeningsBy, holds, type Opening,
} from './opening';
import { declareContent, disarmContentWatch, watchContent } from './watch';

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
/** After every check the package has queued (a check runs once what is said in one task has been said). */
const settled = () => sleep(5);

/** The clock the openings read: time passes when a test says it does, by exactly as much. */
let clock = 0;
const pass = (ms: number) => { clock += ms; };

let opened: Opening[] = [];
let lines: Array<{ level: string; message: string; metadata?: Record<string, unknown> }> = [];

beforeEach(() => {
    document.body.innerHTML = '';
    opened = [];
    lines = [];
    clock = 1000;
    clockOpeningsBy(() => clock);
    const said = (level: string) => (_: string, message: string, metadata?: Record<string, unknown>) => { lines.push({ level, message, metadata }); };
    configureElements({
        logger: { debug: said('debug'), info: said('info'), warn: said('warn'), error: said('error') },
        onOpened: (opening) => { opened.push(opening); },
    });
});

/** An element in the page, and the body it will hold once its morph commits. */
function anElement(id = 'chat:agent'): { element: HTMLElement; body: HTMLElement } {
    const element = document.createElement('div');
    element.dataset.elementId = id;
    document.body.appendChild(element);
    const body = document.createElement('div');
    return { element, body };
}

const NODE_AGENT = { id: 'chat:agent', title: 'Node Agent' };

describe('Tim: an opening is one record', () => {
    test('a body that draws on mount: began, committed, drew, said once', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        pass(450);
        element.appendChild(body);
        openingCommitted(element);
        body.textContent = 'hello';
        pass(2);
        openingDrew(element);
        await settled();

        expect(opened).toHaveLength(1);
        const [one] = opened;
        expect(one!.id).toBe('chat:agent');
        expect(one!.title).toBe('Node Agent');
        expect(one!.tookMs).toBe(452);
        expect(one!.over).toBe(false);
        expect(one!.steps).toEqual([
            { what: 'morph', fromMs: 0, toMs: 450 },
            { what: 'body', fromMs: 450, toMs: 452 },
        ]);
        // 「[Opus 5.5] A wall clock, for the record to be found by.」
        expect(Number.isNaN(Date.parse(one!.at))).toBe(false);
    });

    test('a wait the element names holds the opening until it arrives, and is a step', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        const arrived = waitingOn(body, 'transcript');
        pass(450);
        element.appendChild(body);
        openingCommitted(element);
        body.textContent = 'Asking the node who answers…';
        openingDrew(element);
        await settled();
        // 「[Opus 5.5] Drawn, but not what it was opened for: no record yet.」
        expect(opened).toHaveLength(0);

        pass(10000);
        arrived();
        await settled();

        expect(opened).toHaveLength(1);
        expect(opened[0]!.steps.find(s => s.what === 'transcript')).toEqual({ what: 'transcript', fromMs: 0, toMs: 10450 });
        expect(opened[0]!.tookMs).toBe(10450);
    });

    test('the element carries how long it took, and the log says each step', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        const arrived = waitingOn(body, 'who answers');
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        pass(87);
        arrived();
        await settled();

        expect(element.dataset.opened).toBe('87');
        const line = lines.find(l => l.message.startsWith('[Opened] chat:agent'))!;
        expect(line.level).toBe('info');
        expect(line.message).toBe('[Opened] chat:agent in 87ms: morph 0–0, body 0–0, who answers 0–87');
        expect(line.metadata).toMatchObject({ item: 'chat:agent', tookMs: 87 });
    });
});

describe('Spike: what an opening does not wait for, and past the limit', () => {
    test('an element never opened is no record, whatever it says', async () => {
        const { element, body } = anElement();
        element.appendChild(body);
        const arrived = waitingOn(body, 'transcript');
        openingCommitted(element);
        openingDrew(element);
        arrived();
        await settled();

        expect(opened).toHaveLength(0);
    });

    test('a wait that arrives before the body is mounted is still a step of its opening', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        // 「[Opus 5.5] Asked while the body is being measured, off the element, and answered during the morph.」
        pass(1);
        const arrived = waitingOn(body, 'harnesses');
        pass(18);
        arrived();
        pass(431);
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        await settled();

        expect(opened[0]!.steps.find(s => s.what === 'harnesses')).toEqual({ what: 'harnesses', fromMs: 1, toMs: 19 });
    });

    test('an opening past the limit is said as over, at warn', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        const arrived = waitingOn(body, 'transcript');
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        pass(OPENING_LIMIT_MS + 1);
        arrived();
        await settled();

        expect(opened[0]!.over).toBe(true);
        expect(lines.some(l => l.level === 'warn' && l.message.startsWith('[Opened] chat:agent'))).toBe(true);
    });

    test('at the limit to the millisecond is not over', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        const arrived = waitingOn(body, 'transcript');
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        pass(OPENING_LIMIT_MS);
        arrived();
        await settled();

        expect(opened[0]!.over).toBe(false);
    });

    test('the limit is 2.5 seconds: the most a page\'s main content takes and is called good (LCP)', () => {
        expect(OPENING_LIMIT_MS).toBe(2500);
    });

    test('a waiting on a name that says nothing is refused', () => {
        expect(() => waitingOn(document.createElement('div'), '  ')).toThrow(TypeError);
    });

    test('a morph that failed is no part of the next press: that one is timed from its own press', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        pass(200);
        // 「[Opus 5.5] The morph was cancelled, and the element went back to the tray.」
        openingAbandoned(element);
        pass(60000);
        beganOpening(element, NODE_AGENT);
        pass(450);
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        await settled();

        expect(opened).toHaveLength(1);
        expect(opened[0]!.tookMs).toBe(450);
    });

    test('a body that says it shows something before the morph has committed is said once the morph has', async () => {
        // 「[Opus 5.5] A button's body is carried into the window, and draws before the window has settled.」
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        element.appendChild(body);
        pass(100);
        openingDrew(element);
        await settled();
        expect(opened).toHaveLength(0);
        pass(350);
        openingCommitted(element);
        await settled();

        expect(opened).toHaveLength(1);
        expect(opened[0]!.tookMs).toBe(450);
        // 「[Opus 5.5] The body showed by the time the morph committed: its step does not run backwards.」
        expect(opened[0]!.steps[1]).toEqual({ what: 'body', fromMs: 450, toMs: 450 });
    });
});

describe('Jenny: waits one after another, one that never ends, a body replaced', () => {
    test('the deadline reports only unfinished waits, and completion keeps their first arrival times', () => {
        jest.useFakeTimers();
        const { element, body } = anElement();
        const advance = (ms: number) => {
            pass(ms);
            jest.advanceTimersByTime(ms);
        };
        try {
            beganOpening(element, NODE_AGENT);
            element.appendChild(body);
            const transcript = waitingOn(body, 'transcript');
            advance(10);
            const account = waitingOn(body.appendChild(document.createTextNode('Loading…')), ' account ');
            openingCommitted(element);
            openingDrew(element);

            advance(10);
            account();
            advance(OPENING_LIMIT_MS - 21);
            expect(lines).toHaveLength(0);
            advance(1);

            expect(opened).toHaveLength(0);
            expect(element.dataset.opened).toBeUndefined();
            expect(lines).toEqual([expect.objectContaining({
                level: 'warn',
                message: expect.stringContaining('[Opening]'),
                metadata: expect.objectContaining({ waitingOn: ['transcript'] }),
            })]);

            advance(10);
            account();
            transcript();
            advance(1);

            expect(opened).toEqual([expect.objectContaining({
                tookMs: OPENING_LIMIT_MS + 10,
                over: true,
                steps: [
                    { what: 'morph', fromMs: 0, toMs: 10 },
                    { what: 'body', fromMs: 10, toMs: 10 },
                    { what: 'transcript', fromMs: 0, toMs: OPENING_LIMIT_MS + 10 },
                    { what: 'account', fromMs: 10, toMs: 20 },
                ],
            })]);
            expect(element.dataset.opened).toBe(String(OPENING_LIMIT_MS + 10));
            expect(lines.map(line => line.level)).toEqual(['warn', 'warn']);
        } finally {
            openingAbandoned(element);
            jest.useRealTimers();
        }
    });

    test('a wait named as the last arrives is waited for too', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        const harnesses = waitingOn(body, 'harnesses');
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        pass(6010);
        // 「[Opus 5.5] As a .then does: the next is asked in the same task the last arrived in.」
        harnesses();
        const who = waitingOn(body, 'who answers');
        pass(87);
        who();
        const transcript = waitingOn(body, 'transcript');
        pass(10079);
        transcript();
        await settled();

        expect(opened).toHaveLength(1);
        expect(opened[0]!.steps).toEqual([
            { what: 'morph', fromMs: 0, toMs: 0 },
            { what: 'body', fromMs: 0, toMs: 0 },
            { what: 'harnesses', fromMs: 0, toMs: 6010 },
            { what: 'who answers', fromMs: 6010, toMs: 6097 },
            { what: 'transcript', fromMs: 6097, toMs: 16176 },
        ]);
    });

    test('a wait that never ends is said when the limit passes, with what it is still waiting on', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT, 20);
        waitingOn(body, 'who answers');
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        await sleep(40);

        expect(opened).toHaveLength(0);
        const line = lines.find(l => l.message.startsWith('[Opening] chat:agent'))!;
        expect(line.level).toBe('warn');
        expect(line.message).toContain('who answers');
    });

    test('a limit that passes while the body is handed to the panel still says what the opening waits on', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT, 20);
        waitingOn(body, 'transcript');
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        await settled();
        // 「[Opus 5.5] The window becomes a panel, and the limit passes with its body in the stash.」
        openingContinues(element);
        const stash = document.createElement('div');
        stash.appendChild(body);
        await sleep(40);

        const line = lines.find(l => l.message.startsWith('[Opening] chat:agent'))!;
        expect(line.message).toContain('transcript');
    });

    test('a wait whose body was taken out holds nothing', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        const inner = document.createElement('div');
        body.appendChild(inner);
        waitingOn(inner, 'sessions');
        element.appendChild(body);
        openingCommitted(element);
        inner.remove();
        openingDrew(element);
        await settled();

        expect(opened).toHaveLength(1);
    });

    test('a wait whose body is taken out after the opening was checked lets it end then', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        const inner = document.createElement('div');
        body.appendChild(inner);
        waitingOn(inner, 'sessions');
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        await settled();
        expect(opened).toHaveLength(0);

        // 「[Opus 5.5] The host replaces what it drew, and what waited went with it, never having arrived.」
        inner.remove();
        await settled();

        expect(opened).toHaveLength(1);
    });

    test('a wait named after the opening was said says nothing more of it', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        await settled();
        // 「[Opus 5.5] As the chat reads its session again while a turn goes on.」
        const again = waitingOn(body, 'transcript');
        again();
        await settled();

        expect(opened).toHaveLength(1);
    });

    test('an element opened again is a record of its own', async () => {
        const { element, body } = anElement();
        for (let i = 0; i < 2; i++) {
            beganOpening(element, NODE_AGENT);
            element.appendChild(body);
            openingCommitted(element);
            openingDrew(element);
            await settled();
        }
        expect(opened).toHaveLength(2);
    });

    test('an opening begun by a window that becomes a panel is one opening, from the first', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        pass(15);
        beganOpening(element, NODE_AGENT);
        pass(450);
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        await settled();

        expect(opened).toHaveLength(1);
        expect(opened[0]!.steps[0]).toEqual({ what: 'morph', fromMs: 0, toMs: 465 });
    });

    test('a window already open that becomes a panel is no new opening, and one still opening keeps its press', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        const transcript = waitingOn(body, 'transcript');
        pass(450);
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        pass(200);
        // 「[Opus 5.5] What arrived has it wider than a window may be: it becomes a panel (window.ts, becomePanelOutOfRoom).」
        openingContinues(element);
        beganOpening(element, NODE_AGENT);
        openingCommitted(element);
        pass(800);
        transcript();
        await settled();

        expect(opened).toHaveLength(1);
        expect(opened[0]!.tookMs).toBe(1450);

        // 「[Opus 5.5] Open, and becoming a panel again: no record without a press.」
        openingContinues(element);
        beganOpening(element, NODE_AGENT);
        openingCommitted(element);
        openingDrew(element);
        await settled();
        expect(opened).toHaveLength(1);
    });

    test('a window handing its body to the panel it becomes is still opening while the body is in the stash', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        const transcript = waitingOn(body, 'transcript');
        pass(450);
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        await settled();
        // 「[Opus 5.5] window.ts, becomePanelOutOfRoom: the opening goes on, and leaveWindow puts the body in the stash.」
        openingContinues(element);
        const stash = document.createElement('div');
        stash.appendChild(body);
        await settled();
        expect(opened).toHaveLength(0);

        beganOpening(element, NODE_AGENT);
        pass(350);
        // 「[Opus 5.5] The panel's morph commits, and the body is back.」
        element.appendChild(body);
        openingCommitted(element);
        await settled();
        expect(opened).toHaveLength(0);

        pass(200);
        transcript();
        await settled();
        expect(opened).toHaveLength(1);
        expect(opened[0]!.tookMs).toBe(1000);
    });

    test('a handoff that ends after what was waited on arrived is a step, and the opening lasts until it ends', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        const transcript = waitingOn(body, 'transcript');
        pass(450);
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        // 「[Opus 5.5] What arrived has it wider than a window may be: it becomes a panel.」
        pass(50);
        openingContinues(element);
        const stash = document.createElement('div');
        stash.appendChild(body);
        beganOpening(element, NODE_AGENT);
        pass(100);
        transcript();
        await settled();
        expect(opened).toHaveLength(0);

        pass(200);
        element.appendChild(body);
        openingCommitted(element);
        await settled();

        expect(opened).toHaveLength(1);
        expect(opened[0]!.steps).toContainEqual({ what: 'panel', fromMs: 500, toMs: 800 });
        expect(opened[0]!.tookMs).toBe(800);
        expect(element.dataset.opened).toBe('800');
    });

    test('a wait more than a minute old is kept while its body is in the stash on its way to the panel', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        const transcript = waitingOn(body, 'transcript');
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        await settled();
        pass(61000);
        // 「[Opus 5.5] The window becomes a panel: its body is in the stash.」
        openingContinues(element);
        const stash = document.createElement('div');
        stash.appendChild(body);
        // 「[Opus 5.5] Something else is waited on meanwhile, and what no opening will count is let go.」
        waitingOn(document.createElement('div'), 'elsewhere');
        beganOpening(element, NODE_AGENT);
        element.appendChild(body);
        openingCommitted(element);
        await settled();
        expect(opened).toHaveLength(0);

        pass(500);
        transcript();
        await settled();
        expect(opened).toHaveLength(1);
        expect(opened[0]!.steps.find(s => s.what === 'transcript')).toEqual({ what: 'transcript', fromMs: 0, toMs: 61500 });
    });

    test('an opening that waits longer than a minute still ends when what it waits on arrives', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        const transcript = waitingOn(body, 'transcript');
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        pass(61000);
        // 「[Opus 5.5] Another element opens and is said meanwhile.」
        const other = anElement('chat:other');
        beganOpening(other.element, { id: 'chat:other', title: 'Other' });
        other.element.appendChild(other.body);
        openingCommitted(other.element);
        openingDrew(other.element);
        await settled();
        transcript();
        await settled();

        expect(opened.map(o => o.id)).toEqual(['chat:other', 'chat:agent']);
    });

    test('a wait no opening will count is let go a minute after it was last heard of, with nothing else happening', () => {
        jest.useFakeTimers();
        try {
            // 「[Opus 5.5] Named for a body that never reaches an element.」
            const body = document.createElement('div');
            waitingOn(body, 'harnesses');
            expect(holds(body)).toBe(true);

            // 「[Opus 5.5] Nothing else is named, and nothing else opens: only the time passes.」
            pass(60001);
            jest.advanceTimersByTime(60001);

            expect(holds(body)).toBe(false);
        } finally {
            jest.useRealTimers();
        }
    });

    test('a wait an opening in the page still holds is not let go when the minute passes', async () => {
        jest.useFakeTimers();
        try {
            const { element, body } = anElement();
            beganOpening(element, NODE_AGENT);
            waitingOn(body, 'transcript');
            element.appendChild(body);
            openingCommitted(element);

            pass(60001);
            jest.advanceTimersByTime(60001);

            expect(holds(body)).toBe(true);
        } finally {
            jest.useRealTimers();
        }
    });
});

describe('Tim: the content watch times when the body becomes visible', () => {
    test('an initially blank body opens when its content appears after the morph', async () => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        try {
            pass(450);
            element.appendChild(body);
            openingCommitted(element);
            watchContent(element, body, NODE_AGENT, 'Window');
            await settled();
            expect(opened).toHaveLength(0);

            const reported = new Promise<Opening>(resolve => {
                configureElements({ onOpened: resolve });
            });
            pass(175);
            body.textContent = 'Here is the transcript.';

            expect(await reported).toMatchObject({
                tookMs: 625,
                steps: [
                    { what: 'morph', fromMs: 0, toMs: 450 },
                    { what: 'body', fromMs: 450, toMs: 625 },
                ],
            });
        } finally {
            disarmContentWatch(element);
            openingAbandoned(element);
        }
    });
});

describe('Spike: content states that cannot be inferred from visible text', () => {
    test.each(['present', 'empty'] as const)('a declaration of %s opens a blank body', async state => {
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        try {
            pass(450);
            element.appendChild(body);
            openingCommitted(element);
            watchContent(element, body, NODE_AGENT, 'Panel');
            pass(50);
            declareContent(body, state);
            await settled();

            expect(opened).toEqual([expect.objectContaining({
                tookMs: 500,
                steps: [
                    { what: 'morph', fromMs: 0, toMs: 450 },
                    { what: 'body', fromMs: 450, toMs: 500 },
                ],
            })]);
        } finally {
            disarmContentWatch(element);
            openingAbandoned(element);
        }
    });

    test('a refusal notice after the content deadline does not count as a drawn body', () => {
        jest.useFakeTimers();
        const { element, body } = anElement();
        beganOpening(element, NODE_AGENT);
        try {
            element.appendChild(body);
            openingCommitted(element);
            watchContent(element, body, NODE_AGENT, 'Window', 50);
            pass(51);
            jest.advanceTimersByTime(51);

            expect(getContentState(element)).toBe('refused');
            expect(opened).toHaveLength(0);
            expect(element.dataset.opened).toBeUndefined();
        } finally {
            disarmContentWatch(element);
            openingAbandoned(element);
            jest.useRealTimers();
        }
    });
});

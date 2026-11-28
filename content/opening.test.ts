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

import { describe, test, expect, beforeEach } from 'bun:test';
import { configureElements } from '../config';
import { OPENING_LIMIT_MS } from '../element';
import { beganOpening, openingCommitted, openingDrew, waitingOn, type Opening } from './opening';

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
/** After every check the package has queued (a check runs once what is said in one task has been said). */
const settled = () => sleep(5);

let opened: Opening[] = [];
let lines: Array<{ level: string; message: string; metadata?: Record<string, unknown> }> = [];

beforeEach(() => {
    document.body.innerHTML = '';
    opened = [];
    lines = [];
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

describe('Tim: an opening is one record', () => {
    test('a body that draws on mount: began, committed, drew, said once', async () => {
        const { element, body } = anElement();
        beganOpening(element, { id: 'chat:agent', title: 'Node Agent' });
        await sleep(20);
        element.appendChild(body);
        openingCommitted(element);
        body.textContent = 'hello';
        openingDrew(element);
        await settled();

        expect(opened).toHaveLength(1);
        const [one] = opened;
        expect(one!.id).toBe('chat:agent');
        expect(one!.title).toBe('Node Agent');
        expect(one!.tookMs).toBeGreaterThanOrEqual(20);
        expect(one!.over).toBe(false);
        expect(one!.steps.map(s => s.what)).toEqual(['morph', 'body']);
        expect(one!.steps[0]!.fromMs).toBe(0);
        expect(one!.steps[0]!.toMs).toBeGreaterThanOrEqual(20);
        // 「[Opus 5.5] A wall clock, for the record to be found by.」
        expect(Number.isNaN(Date.parse(one!.at))).toBe(false);
    });

    test('a wait the element names holds the opening until it arrives, and is a step', async () => {
        const { element, body } = anElement();
        beganOpening(element, { id: 'chat:agent', title: 'Node Agent' });
        const arrived = waitingOn(body, 'transcript');
        element.appendChild(body);
        openingCommitted(element);
        body.textContent = 'Asking the node who answers…';
        openingDrew(element);
        await settled();
        // 「[Opus 5.5] Drawn, but not what it was opened for: no record yet.」
        expect(opened).toHaveLength(0);

        await sleep(30);
        arrived();
        await settled();

        expect(opened).toHaveLength(1);
        const transcript = opened[0]!.steps.find(s => s.what === 'transcript')!;
        expect(transcript.toMs - transcript.fromMs).toBeGreaterThanOrEqual(30);
        expect(opened[0]!.tookMs).toBeGreaterThanOrEqual(transcript.toMs);
    });

    test('the element carries how long it took, and the log says each step', async () => {
        const { element, body } = anElement();
        beganOpening(element, { id: 'chat:agent', title: 'Node Agent' });
        const arrived = waitingOn(body, 'who answers');
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        arrived();
        await settled();

        expect(element.dataset.opened).toBe(String(opened[0]!.tookMs));
        const line = lines.find(l => l.message.startsWith('[Opened] chat:agent'))!;
        expect(line.level).toBe('info');
        expect(line.message).toContain('who answers');
        expect(line.metadata).toMatchObject({ item: 'chat:agent', tookMs: opened[0]!.tookMs });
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
        beganOpening(element, { id: 'chat:agent', title: 'Node Agent' });
        // 「[Opus 5.5] Asked while the body is being measured, off the element, and answered during the morph.」
        waitingOn(body, 'harnesses')();
        await sleep(10);
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        await settled();

        expect(opened[0]!.steps.map(s => s.what)).toContain('harnesses');
    });

    test('an opening past the limit is said as over, at warn', async () => {
        const { element, body } = anElement();
        beganOpening(element, { id: 'chat:agent', title: 'Node Agent' }, 20);
        const arrived = waitingOn(body, 'transcript');
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        await sleep(40);
        arrived();
        await settled();

        expect(opened[0]!.over).toBe(true);
        expect(lines.some(l => l.level === 'warn' && l.message.startsWith('[Opened] chat:agent'))).toBe(true);
    });

    test('the limit is 2.5 seconds: the most a page\'s main content takes and is called good (LCP)', () => {
        expect(OPENING_LIMIT_MS).toBe(2500);
    });

    test('a waiting on a name that says nothing is refused', () => {
        expect(() => waitingOn(document.createElement('div'), '  ')).toThrow(TypeError);
    });
});

describe('Jenny: waits one after another, one that never ends, a body replaced', () => {
    test('a wait named as the last arrives is waited for too', async () => {
        const { element, body } = anElement();
        beganOpening(element, { id: 'chat:agent', title: 'Node Agent' });
        const harnesses = waitingOn(body, 'harnesses');
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        await sleep(10);
        // 「[Opus 5.5] As a .then does: the next is asked in the same task the last arrived in.」
        harnesses();
        const who = waitingOn(body, 'who answers');
        await sleep(10);
        who();
        const transcript = waitingOn(body, 'transcript');
        await sleep(10);
        transcript();
        await settled();

        expect(opened).toHaveLength(1);
        expect(opened[0]!.steps.map(s => s.what)).toEqual(['morph', 'body', 'harnesses', 'who answers', 'transcript']);
    });

    test('a wait that never ends is said when the limit passes, with what it is still waiting on', async () => {
        const { element, body } = anElement();
        beganOpening(element, { id: 'chat:agent', title: 'Node Agent' }, 20);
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

    test('a wait whose body was taken out holds nothing', async () => {
        const { element, body } = anElement();
        beganOpening(element, { id: 'chat:agent', title: 'Node Agent' });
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

    test('a wait named after the opening was said says nothing more of it', async () => {
        const { element, body } = anElement();
        beganOpening(element, { id: 'chat:agent', title: 'Node Agent' });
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
            beganOpening(element, { id: 'chat:agent', title: 'Node Agent' });
            element.appendChild(body);
            openingCommitted(element);
            openingDrew(element);
            await settled();
        }
        expect(opened).toHaveLength(2);
    });

    test('an opening begun by a window that becomes a panel is one opening, from the first', async () => {
        const { element, body } = anElement();
        beganOpening(element, { id: 'chat:agent', title: 'Node Agent' });
        await sleep(15);
        beganOpening(element, { id: 'chat:agent', title: 'Node Agent' });
        element.appendChild(body);
        openingCommitted(element);
        openingDrew(element);
        await settled();

        expect(opened).toHaveLength(1);
        expect(opened[0]!.steps[0]!.toMs).toBeGreaterThanOrEqual(15);
    });
});

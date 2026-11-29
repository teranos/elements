// "How could I prove that it's taking x amount of time before I even get to see the chat transcript?"
//
// 「[Opus 5.5] An opening of a window, through the window's own open path: a press that fails」
// 「[Opus 5.5] before its morph begins is no part of the next press.」
//
// 「[Opus 5.5] Personas:」
// 「[Opus 5.5] - Spike: a body that throws as it is first asked for, and a second press that opens」

import { describe, test, expect, beforeEach, afterEach, mock } from 'bun:test';
import { morphDotToWindow, morphWindowToDot } from './window';
import { morphDotToPanel } from '../forms/panel';
import { configureElements } from '../config';
import { clockOpeningsBy, openingDrew, waitingOn, type Opening } from '../content/opening';
import type { Element } from '../element';
import { cancelMorph } from '../morph-transaction';
import { playAnimations, type Played } from '../test-animations';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
// 「[Opus 5.5] A morph finishes on the next turn (test-animations.ts); this is well past it.」
const SETTLED = 15;

/** Until it holds: a morph finishes on a later turn, and the first test of a file runs slower than the rest. */
async function until(holds: () => boolean, within = 2000): Promise<void> {
    const by = Date.now() + within;
    while (!holds()) {
        if (Date.now() > by) throw new Error('it never held');
        await wait(5);
    }
}

let animations: Played;
let element: HTMLElement;
let opened: Opening[];
let clock: number;

beforeEach(() => {
    document.body.innerHTML = '';
    animations = playAnimations();
    opened = [];
    clock = 0;
    clockOpeningsBy(() => clock);
    configureElements({ onOpened: (opening) => { opened.push(opening); } });
    const tray = document.createElement('div');
    tray.className = 'tray-dots';
    document.body.appendChild(tray);
    element = document.createElement('div');
    element.dataset.elementId = 'flaky';
    tray.appendChild(element);
});

const openingForms = [
    ['window', morphDotToWindow],
    ['panel', morphDotToPanel],
] as const;

describe('Spike: an interrupted opening', () => {
    test.each(openingForms)('closing a %s discards the opening even when its wait later resolves', async (form, open) => {
        const onClose = mock(() => {});
        const body = document.createElement('div');
        body.textContent = 'Loading the transcript…';
        let arrived = () => {};
        const item: Element = {
            id: 'flaky',
            title: 'Flaky',
            opensAs: form,
            onClose,
            renderContent: () => {
                arrived = waitingOn(body, 'transcript');
                return body;
            },
        };

        open(element, item, () => {}, () => {}, () => {});
        const closeButton = () => element.querySelector<HTMLButtonElement>('button[aria-label="Close"]');
        await until(() => closeButton() !== null && element.contains(body));
        expect(opened).toHaveLength(0);

        closeButton()!.click();
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(element.isConnected).toBe(false);
        clock = 500;
        arrived();
        await wait(SETTLED);

        expect(opened).toHaveLength(0);
        expect(element.dataset.opened).toBeUndefined();
    });

    test.each(openingForms)('retrying a cancelled %s morph is timed from the retry', async (form, open) => {
        const tray = element.parentElement!;
        const item: Element = {
            id: 'flaky',
            title: 'Flaky',
            opensAs: form,
            renderContent: () => {
                const body = document.createElement('div');
                body.textContent = 'The transcript';
                return body;
            },
        };
        const putBack = (dot: HTMLElement) => { tray.appendChild(dot); };
        open(element, item, () => {}, () => {}, putBack);
        expect(animations.of(element)).toHaveLength(1);
        cancelMorph(element);
        await until(() => !element.classList.contains('morphing'));
        expect(opened).toHaveLength(0);

        clock = 500;
        open(element, item, () => {}, () => {}, putBack);
        clock = 550;
        await until(() => opened.length > 0);

        expect(opened).toEqual([expect.objectContaining({ tookMs: 50, over: false })]);
        expect(element.dataset.opened).toBe('50');
    });
});

afterEach(() => {
    animations.restore();
});

describe('Spike: a body that throws as it is first asked for', () => {
    test('the next press is timed from itself, not from the press that failed', async () => {
        let asked = 0;
        const item: Element = {
            id: 'flaky',
            title: 'Flaky',
            opensAs: 'window',
            renderContent: () => {
                asked++;
                if (asked === 1) throw new Error('the node was not there');
                const body = document.createElement('div');
                body.textContent = 'here now';
                return body;
            },
        };
        const verify = () => {};
        expect(() => morphDotToWindow(element, item, verify, () => {}, () => {})).toThrow('the node was not there');

        clock = 60000;
        morphDotToWindow(element, item, verify, () => {}, () => {});
        await until(() => opened.length > 0);

        expect(opened).toHaveLength(1);
        expect(opened[0]!.tookMs).toBe(0);
    });

    // 「[Opus 5.5] The element axiom, checked as the morph is prepared: a host's check that throws stops the press there.」
    const failsOnce = () => {
        let checked = 0;
        return () => { checked++; if (checked === 1) throw new Error('two elements with one id'); };
    };
    const steady = (opensAs: 'window' | 'panel'): Element => ({
        id: 'flaky',
        title: 'Flaky',
        opensAs,
        renderContent: () => {
            const body = document.createElement('div');
            body.textContent = 'here';
            return body;
        },
    });

    test('a window whose morph could not be prepared is no part of the next press', async () => {
        const verify = failsOnce();
        expect(() => morphDotToWindow(element, steady('window'), verify, () => {}, () => {})).toThrow('two elements with one id');

        clock = 60000;
        morphDotToWindow(element, steady('window'), verify, () => {}, () => {});
        await until(() => opened.length > 0);

        expect(opened).toHaveLength(1);
        expect(opened[0]!.tookMs).toBe(0);
    });

    test('a panel whose morph could not be prepared is no part of the next press', async () => {
        const verify = failsOnce();
        expect(() => morphDotToPanel(element, steady('panel'), verify, () => {}, () => {})).toThrow('two elements with one id');

        clock = 60000;
        morphDotToPanel(element, steady('panel'), verify, () => {}, () => {});
        await until(() => opened.length > 0);

        expect(opened).toHaveLength(1);
        expect(opened[0]!.tookMs).toBe(0);
    });

    test('a panel whose body threw as it was drawn is not still opening: it ended there', async () => {
        const item: Element = {
            id: 'flaky',
            title: 'Flaky',
            opensAs: 'panel',
            renderContent: () => { throw new Error('the node was not there'); },
        };
        morphDotToPanel(element, item, () => {}, () => {}, () => {});
        await until(() => element.textContent?.includes('the node was not there') ?? false);

        // 「[Opus 5.5] Whatever draws in it after is no opening of a body that threw.」
        openingDrew(element);
        await wait(SETTLED);
        expect(opened).toHaveLength(0);
    });

    test('a window minimized while it still waits on something was not opened: no record, whenever that arrives', async () => {
        let arrived: (() => void) | null = null;
        const item: Element = {
            id: 'flaky',
            title: 'Flaky',
            opensAs: 'window',
            renderContent: () => {
                const body = document.createElement('div');
                body.textContent = 'Asking the node who answers…';
                arrived = waitingOn(body, 'transcript');
                return body;
            },
        };
        morphDotToWindow(element, item, () => {}, () => {}, () => {});
        await until(() => element.dataset.form === 'window' && !element.classList.contains('morphing'));

        // 「[Opus 5.5] The person minimizes it before the transcript has come.」
        morphWindowToDot(element, item, () => {}, (el) => { document.querySelector('.tray-dots')!.appendChild(el); });
        await wait(SETTLED);
        arrived!();
        await wait(SETTLED);

        expect(opened).toHaveLength(0);
    });
});


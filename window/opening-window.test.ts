// "How could I prove that it's taking x amount of time before I even get to see the chat transcript?"
//
// An opening of a window, through the window's own open path: a press that fails
// before its morph begins is no part of the next press.
//
// Personas:
// - Spike: a body that throws as it is first asked for, and a second press that opens

import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import { morphDotToWindow } from './window';
import { configureElements } from '../config';
import { clockOpeningsBy, type Opening } from '../content/opening';
import type { Element } from '../element';
import { playAnimations, type Played } from '../test-animations';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
// A morph finishes on the next turn (test-animations.ts); this is well past it.
const SETTLED = 15;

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
        await wait(SETTLED);

        expect(opened).toHaveLength(1);
        expect(opened[0]!.tookMs).toBe(0);
    });
});

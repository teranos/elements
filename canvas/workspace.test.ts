// "You would think this should have been the square button"
//
// Personas:
// 「[Opus 5.6] - Tim: a workspace's minimize is the square press, and takes it back to its dot」
// 「[Opus 5.6] - Spike: it stands in its corner whatever the host's stylesheet says, and is named for a screen reader」
// 「[Opus 5.6] - Jenny: opened again after it was minimized, it has the one press」

import { describe, test, expect, beforeEach, afterEach } from 'bun:test';
import { tray } from '../tray/tray';
import { configureElements } from '../config';
import { getForm } from '../dataset';
import { playAnimations, type Played } from '../test-animations';

const settled = () => new Promise((resolve) => setTimeout(resolve, 15));
let animations: Played;
let n = 0;

beforeEach(() => {
    animations = playAnimations();
    configureElements({ persistence: { getResting: () => [], addResting() {}, removeResting() {} } });
    tray.init();
});

afterEach(() => animations.restore());

const elementOf = (id: string) => document.querySelector(`[data-element-id="${id}"]`) as HTMLElement;
const pressesOf = (id: string) => [...elementOf(id).querySelectorAll<HTMLButtonElement>('button')];

async function opened(): Promise<string> {
    const id = `workspace-${++n}`;
    tray.add({ id, title: id, opensAs: 'workspace', renderContent: () => document.createElement('div') });
    tray.open(id);
    await settled();
    return id;
}

describe('Tim: a workspace is minimized by the square press', () => {
    test('its one button is a square press', async () => {
        const id = await opened();
        expect(pressesOf(id)).toHaveLength(1);
        expect(pressesOf(id)[0]!.dataset.pressSquare).toBe('');
        expect(pressesOf(id)[0]!.textContent).toBe('\u2212');
    });

    test('pressed, the workspace is a dot again', async () => {
        const id = await opened();
        expect(getForm(elementOf(id))).toBe('workspace');
        pressesOf(id)[0]!.click();
        await settled();
        expect(getForm(elementOf(id))).not.toBe('workspace');
        expect(pressesOf(id)).toHaveLength(0);
    });
});

describe('Spike: where it stands and what it is called', () => {
    test('it is out of the flow, in the top right corner of the workspace', async () => {
        const place = pressesOf(await opened())[0]!.parentElement!;
        expect(place.style.position).toBe('absolute');
        expect(place.style.top).toBe('12px');
        expect(place.style.right).toBe('12px');
    });

    test('it says Minimize, as a title bar\'s does', async () => {
        expect(pressesOf(await opened())[0]!.getAttribute('aria-label')).toBe('Minimize');
    });
});

describe('Jenny: opened, minimized, opened', () => {
    test('it has one press, and it works again', async () => {
        const id = await opened();
        pressesOf(id)[0]!.click();
        await settled();
        tray.open(id);
        await settled();
        expect(pressesOf(id)).toHaveLength(1);
        pressesOf(id)[0]!.click();
        await settled();
        expect(getForm(elementOf(id))).not.toBe('workspace');
    });
});

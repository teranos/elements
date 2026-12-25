/**
 * 「[Opus 5.6] Checkbox: a box to tick, and its words after it (forms/checkbox.ts).」
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — ticked and unticked, by the box and by its words」
 * 「[Opus 5.6] - Spike: Edge cases — what a caller with no types is stopped on」
 * 「[Opus 5.6] - Jenny: Complex scenarios — the host saying it is ticked, and what it says」
 */

import { describe, test, expect, afterEach } from 'bun:test';
import { checkboxFrom, type Checkbox } from './checkbox';

const placed = (checkbox: Checkbox) => {
    const made = checkboxFrom(checkbox);
    document.body.appendChild(made.element);
    return made;
};
const drawnTicked = (input: HTMLInputElement) => input.style.getPropertyValue('background-image').includes('url(');

afterEach(() => { document.body.replaceChildren(); });

describe('Tim: a box to tick', () => {
    test('is the browser\'s own checkbox, unticked, its words after it', () => {
        const { element, input } = placed({ id: 'copy', label: 'Send me a copy' });
        expect(input.type).toBe('checkbox');
        expect(input.checked).toBe(false);
        expect(element.dataset.checkbox).toBe('copy');
        expect(input.labels![0]).toBe(element as HTMLLabelElement);
        expect(input.nextElementSibling!.textContent).toBe('Send me a copy');
    });

    test('pressed on the box or on its words, it is ticked, then unticked, and drawn so', () => {
        const { input } = placed({ id: 'copy', label: 'Send me a copy' });
        input.click();
        expect([input.checked, drawnTicked(input)]).toEqual([true, true]);
        (input.nextElementSibling as HTMLElement).click();
        expect([input.checked, drawnTicked(input)]).toEqual([false, false]);
    });

    // "you also take into consideration my complaints I had about it, about the color."
    test('ticked, it is the colour of the words beside it, and no colour of the package\'s', () => {
        const { input } = placed({ id: 'copy', label: 'Send me a copy', value: true });
        expect(input.style.getPropertyValue('color')).toBe('inherit');
        expect(input.style.getPropertyValue('background-color')).toBe('currentcolor');
        expect(input.style.getPropertyValue('border-color')).toBe('currentcolor');
    });

    test('its row is as tall as a finger', () => {
        expect(placed({ id: 'copy', label: 'Send me a copy' }).element.style.getPropertyValue('min-height')).toBe('44px');
    });
});

describe('Spike: what a caller with no types is stopped on', () => {
    for (const [what, said] of [
        ['no name', { label: 'Send me a copy' }],
        ['no label', { id: 'copy' }],
        ['a key it has not', { id: 'copy', label: 'Send me a copy', on: 'On' }],
        ['a value neither true nor false', { id: 'copy', label: 'Send me a copy', value: 'yes' }],
    ] as const) {
        test(what, () => { expect(() => checkboxFrom(said as unknown as Checkbox)).toThrow(TypeError); });
    }
});

describe('Jenny: a host that knows better', () => {
    test('starts it ticked, and sets it, with no change told back', () => {
        const { input, set } = placed({ id: 'copy', label: 'Send me a copy', value: true });
        let told = 0;
        input.addEventListener('change', () => { told++; });
        expect([input.checked, drawnTicked(input)]).toEqual([true, true]);
        set(false);
        expect([input.checked, drawnTicked(input)]).toEqual([false, false]);
        expect(told).toBe(0);
    });

    test('says something else of it, the box the same', () => {
        const { element, input, retitle } = placed({ id: 'copy', label: 'Send me a copy' });
        retitle('Send us both a copy');
        expect(element.textContent).toBe('Send us both a copy');
        expect(element.querySelector('input')).toBe(input);
    });
});

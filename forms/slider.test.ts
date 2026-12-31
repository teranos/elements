/**
 * 「[Opus 5.6] Slider: a number between two, moved along a line (forms/slider.ts).」
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — its label, its number and its two ends, and moving it」
 * 「[Opus 5.6] - Spike: Edge cases — what a caller is stopped on, and a number between two steps」
 * 「[Opus 5.6] - Jenny: Complex scenarios — the host saying where it stands, and what it says」
 */

import { describe, test, expect, afterEach } from 'bun:test';
import { sliderFrom, type Slider } from './slider';

const placed = (slider: Slider) => {
    const made = sliderFrom(slider);
    document.body.appendChild(made.element);
    return made;
};
const ALIKE: Slider = { id: 'alike', label: 'How alike', min: 0, max: 1, steps: 20, value: 0.6 };
const said = (root: HTMLElement) => root.querySelector('[data-slider-value]')!.textContent;
const ends = (root: HTMLElement) => Array.from(root.querySelectorAll('[data-slider-end]'), (end) => end.textContent);
const thumbAt = (root: HTMLElement) => root.querySelector<HTMLElement>('[data-slider-thumb]')!.style.getPropertyValue('left');
const move = (input: HTMLInputElement, to: string) => {
    input.value = to;
    input.dispatchEvent(new Event('input', { bubbles: true }));
};

afterEach(() => { document.body.replaceChildren(); });

describe('Tim: a number moved along a line', () => {
    test('is the browser\'s own range, called by its label, its number and its ends on screen', () => {
        const { element, input } = placed(ALIKE);
        expect(input.type).toBe('range');
        expect([input.min, input.max, Number(input.step)]).toEqual(['0', '1', 0.05]);
        expect(element.dataset.slider).toBe('alike');
        expect(input.labels![0]!.textContent).toBe('How alike');
        expect(said(element)).toBe('0.60');
        expect(ends(element)).toEqual(['0', '1']);
    });

    test('moved, it says the number it was moved to, and stands there', () => {
        const { element, input, value } = placed(ALIKE);
        const before = thumbAt(element);
        move(input, '0.25');
        expect(value()).toBe(0.25);
        expect(said(element)).toBe('0.25');
        expect(thumbAt(element)).not.toBe(before);
    });

    test('it is as tall as a finger', () => {
        expect(placed(ALIKE).input.style.getPropertyValue('height')).toBe('44px');
    });
});

// "Sure, but can you also show me a stepped one?"
describe('Tim: on one line', () => {
    const ONE: Slider = { id: 'zoom', label: 'zoom', max: 3, steps: 60, value: 1.35, oneLine: true };

    test('its label, its line and its number stand beside each other, in that order, with no ends under them', () => {
        const { element } = placed(ONE);
        expect(element.style.getPropertyValue('display')).toBe('grid');
        expect(Array.from(element.children, (part) => part.textContent)).toEqual(['zoom', '', '1.35']);
        expect(ends(element)).toEqual([]);
    });

    test('it is the same slider: called by its label, as tall as a finger, and moved', () => {
        const { element, input, value } = placed(ONE);
        expect(input.labels![0]!.textContent).toBe('zoom');
        expect([input.min, input.max, input.style.getPropertyValue('height')]).toEqual(['0', '3', '44px']);
        move(input, '2');
        expect([value(), said(element)]).toEqual([2, '2.00']);
    });

    test('its number has room for the longest it says, so the line keeps its length as it is moved', () => {
        const room = (slider: Slider) => placed(slider).element.style.getPropertyValue('grid-template-columns');
        expect(room(ONE)).toContain('minmax(5ch, auto)');
        expect(room({ id: 'far', label: 'far', min: -20000, max: 100, steps: 10, value: 0, oneLine: true })).toContain('minmax(6ch, auto)');
    });

    test('not asked for, it stays as it was: the label and number over the line, the ends under it', () => {
        expect(ends(placed({ ...ONE, oneLine: false }).element)).toEqual(['0', '3']);
    });
});

describe('Spike: what it is stopped on, and what is between', () => {
    for (const [what, wrong] of [
        ['no name', { id: '' }],
        ['no label', { label: '' }],
        ['a key it has not', { on: 'On' }],
        ['a most that is no number', { max: 'all' }],
        ['a most under its least', { min: 2 }],
        ['steps that are no whole number', { steps: 1.5 }],
        ['no steps at all', { steps: 0 }],
        ['one line that is neither yes nor no', { oneLine: 'yes' }],
        ['a number that is none', { value: Number.NaN }],
        ['a number past its end', { value: 7 }],
    ] as const) {
        test(what, () => { expect(() => sliderFrom({ ...ALIKE, ...wrong } as unknown as Slider)).toThrow(TypeError); });
    }

    test('it starts at nothing where no least is said', () => {
        expect(ends(placed({ id: 'beds', label: 'Beds', max: 12, steps: 12, value: 3 }).element)).toEqual(['0', '12']);
    });

    test('whole steps are said whole', () => {
        expect(said(placed({ id: 'beds', label: 'Beds', max: 12, steps: 12, value: 3 }).element)).toBe('3');
    });

    test('a number between two steps is said as it is, not as the step beside it', () => {
        const { element, value } = placed({ ...ALIKE, value: 0.63 });
        expect([value(), said(element)]).toEqual([0.63, '0.63']);
    });

    test('with no steps it stands anywhere', () => {
        expect(placed({ id: 'alike', label: 'How alike', max: 1, value: 0.333 }).input.step).toBe('any');
    });
});

describe('Jenny: a host that knows better', () => {
    test('sets it, with no change told back', () => {
        const { element, input, set, value } = placed(ALIKE);
        let told = 0;
        input.addEventListener('input', () => { told++; });
        set(0.1);
        expect([value(), said(element), told]).toEqual([0.1, '0.10', 0]);
        expect(() => set(3)).toThrow(TypeError);
        expect(value()).toBe(0.1);
    });

    test('says something else of it, the range the same', () => {
        const { input, retitle } = placed(ALIKE);
        retitle('How near');
        expect(input.labels![0]!.textContent).toBe('How near');
    });
});

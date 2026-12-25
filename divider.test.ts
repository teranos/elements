/**
 * 「[Opus 5.6] Divider: a line between two things (divider.ts).」
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — lying between things stacked, standing between things side by side」
 * 「[Opus 5.6] - Spike: Edge cases — what a caller with no types is stopped on」
 */

import { describe, test, expect } from 'bun:test';
import { dividerFrom, type Divider } from './divider';

const says = (node: HTMLElement, name: string) => node.style.getPropertyValue(name);

describe('Tim: a line between two things', () => {
    test('is the browser\'s own, lying, one pixel, the width of where it is', () => {
        const line = dividerFrom();
        expect(line.tagName).toBe('HR');
        expect(line.dataset.divider).toBe('horizontal');
        expect(line.getAttribute('aria-orientation')).toBe('horizontal');
        expect(says(line, 'border-top-width')).toBe('1px');
        expect(says(line, 'width')).toBe('100%');
    });

    test('stands between things side by side, as tall as they are', () => {
        const line = dividerFrom({ axis: 'vertical' });
        expect(line.dataset.divider).toBe('vertical');
        expect(line.getAttribute('aria-orientation')).toBe('vertical');
        expect(says(line, 'border-left-width')).toBe('1px');
        expect(says(line, 'align-self')).toBe('stretch');
    });
});

describe('Spike: what a caller with no types is stopped on', () => {
    test('an axis there is none of', () => {
        expect(() => dividerFrom({ axis: 'diagonal' } as unknown as Divider)).toThrow(TypeError);
    });
    test('a key it has not', () => {
        expect(() => dividerFrom({ label: 'Garden' } as unknown as Divider)).toThrow(TypeError);
    });
});

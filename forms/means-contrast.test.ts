/**
 * 「[Opus 5.5] What yes and no are drawn in reads both ways they are used.」
 *
 * "Text is not readable like this", "I intend on future sessions to look at the elements work and accept it as
 * 「[Opus 5.5] exemplary". A meaning colour is words on black (an approval's option, a press's failure said beside it) and a fill」
 * 「[Opus 5.5] under white words (the option that was sent, a red press armed). Both are small text: 4.5 to 1 (WCAG), each way.」
 *
 * 「[Opus 5.5] Personas:」
 * 「[Opus 5.5] - Tim: Happy path — yes and no, as words on black, read」
 * 「[Opus 5.5] - Spike: Edge cases — yes and no, as a fill under the words on it, read」
 * 「[Opus 5.5] - Jenny: Complex scenarios — the approvals' failed bar is the same no」
 */

import { describe, test, expect } from 'bun:test';
import { AX, MEANS, ON_MEANS, CREATES, HELD } from './press';
import { coloured } from '../test-colours';
import { FAILED } from '../approvals/segments';

function luminance(hex: string): number {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const lin = (s: number) => (s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4);
    return 0.2126 * lin(r!) + 0.7152 * lin(g!) + 0.0722 * lin(b!);
}
const contrast = (a: string, b: string) => {
    const [x, y] = [luminance(a), luminance(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

// 「[Opus 5.6] Laid over black, as the examples' page is: rgba, and white with less of it.」
const onBlack = (c: string): string => {
    const m = c.match(/^rgba?\(([^)]+)\)$/);
    const long = c.length === 4 ? `#${[...c.slice(1)].map((x) => x + x).join('')}` : c;
    const [r, g, b, a = 1] = m ? m[1]!.split(',').map(Number) : [1, 3, 5].map((i) => parseInt(long.slice(i, i + 2), 16)).concat(long.length === 9 ? parseInt(long.slice(7), 16) / 255 : 1);
    return `#${[r!, g!, b!].map((v) => Math.round(v * a).toString(16).padStart(2, '0')).join('')}`;
};

// "it should be like provided by the host. What those colors are"
for (const [whose, given] of [['as the examples give them', true], ['given none, the greys of the package', false]] as const) {
    const of = (asked: string) => onBlack(coloured(asked, given));

    describe(`Tim: as words on black, ${whose}`, () => {
        for (const means of ['yes', 'no'] as const) {
            test(`${means} reads`, () => expect(contrast(of(MEANS[means]), '#000000')).toBeGreaterThanOrEqual(4.5));
        }
        test('what is held back reads, and so does what is pressed', () => {
            expect(contrast(of(HELD), of(AX.ground))).toBeGreaterThanOrEqual(4.5);
            expect(contrast(of(AX.ink), of(AX.ground))).toBeGreaterThanOrEqual(4.5);
        });
    });

    describe(`Spike: as a fill under its words, ${whose}`, () => {
        for (const means of ['yes', 'no', 'neither'] as const) {
            test(`${means} reads`, () => expect(contrast(of(ON_MEANS[means]), of(MEANS[means]))).toBeGreaterThanOrEqual(4.5));
        }
        test('creates reads', () => {
            expect(contrast(of(CREATES.ink), of(CREATES.fill))).toBeGreaterThanOrEqual(4.5);
        });
    });
}

describe('Jenny: the approvals\' failed bar', () => {
    test('is no', () => expect(FAILED).toBe(MEANS.no));
});

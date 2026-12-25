/**
 * "I don't think elements should be having opinions on color"
 * "No, I don't think black and white are colors."
 * "Yes, Elements does own a grayscale."
 * "it should be like provided by the host. What those colors are, and we can like demonstrate it using example."
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — the package writes black, white and grey, and asks its host for the rest by name」
 * 「[Opus 5.6] - Spike: Edge cases — what the host gives none of falls back to black, white or a grey, and an edge stays an edge」
 * 「[Opus 5.6] - Jenny: Complex scenarios — the examples are a host that gives every one of them, and none the package never asks for」
 */

import { describe, test, expect } from 'bun:test';
import { readFileSync } from 'fs';
import { join } from 'path';
import { GIVEN } from './test-colours';

const HERE = import.meta.dir;

// 「[Opus 5.6] The package: no test, no example, nothing installed.」
const files = Array.from(new Bun.Glob('**/*.ts').scanSync(HERE))
    .filter((f) => !/node_modules|\.test\.ts$|\.misuse\.ts$|^examples\/|^browser\/|^test-/.test(f));

// 「[Opus 5.6] What is written, without what is said about it, and a number worked out as a number.」
const written = (f: string) => readFileSync(join(HERE, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
const numbered = (f: string) => written(f).replace(/\$\{[^{}]*\}/g, '0');

// 「[Opus 5.6] As much red as green as blue, more of it or less: black, white, and every grey between.」
const GREYSCALE = /^(#([0-9a-f])\2\2|#([0-9a-f]{2})\3\3([0-9a-f]{2})?|rgba?\((\d+), ?\5, ?\5(, ?[^)]*)?\))$/i;

const coloursIn = (text: string) => Array.from(text.matchAll(/#[0-9a-f]{8}\b|#[0-9a-f]{6}\b|#[0-9a-f]{3,4}\b|(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\([^)]*\)/gi), (m) => m[0]);

/** 「[Opus 5.6] Every name the package asks its host for a colour by, with what it draws where the host gives none.」 */
const asked = new Map<string, Set<string>>();
for (const f of files) {
    for (const [, name, fallback] of written(f).matchAll(/var\((--elements-[a-z0-9-]+),((?:rgba?\([^)]*\)|#[0-9a-f]+))\)/gi)) {
        asked.set(name!, (asked.get(name!) ?? new Set()).add(fallback!));
    }
}

describe('Tim: the package has no colour of its own', () => {
    test('there is a package to read', () => {
        expect(files).toContain('divider.ts');
        expect(files.length).toBeGreaterThan(60);
    });
    for (const f of files) {
        const other = coloursIn(numbered(f)).filter((c) => !GREYSCALE.test(c));
        if (other.length) test(f, () => expect(other).toEqual([]));
    }
});

describe('Spike: where the host gives none', () => {
    test('every name falls back to one black, white or grey, the same wherever it is asked for', () => {
        expect(asked.size).toBeGreaterThan(10);
        for (const [name, fallbacks] of asked) {
            expect([name, ...fallbacks]).toHaveLength(2);
            expect([...fallbacks][0]).toMatch(GREYSCALE);
        }
    });

    // "No, Windows should not lose their edge."
    test('an element stands out from a black page, a press from its element, and a line from both', () => {
        const bright = (name: string) => parseInt([...asked.get(name)!][0]!.slice(1, 3), 16);
        const [body, ground, frame] = ['--elements-body', '--elements-ground', '--elements-frame'].map(bright);
        expect(body).toBeGreaterThan(0);
        expect(ground).toBeGreaterThan(0);
        expect(ground).toBeLessThan(body!);
        expect(frame).toBeGreaterThan(body!);
    });
});

describe('Jenny: the examples are a host', () => {
    test('they give every colour the package asks for, and no other', () => {
        expect([...GIVEN.keys()].sort()).toEqual([...asked.keys()].sort());
    });
});

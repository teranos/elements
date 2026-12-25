// "Chronograph is like the massive beefed up version of the Sparkline here"
// 「[Opus 5.5] teranos/chronograph's chart, drawn by the package: a panel a series, every panel on one scale, the」
// 「[Opus 5.5] time under them, bands shaded across every panel, marks in their own.」
import { describe, test, expect } from 'bun:test';
import { chronographFrom } from './chronograph';

const HOUR = 3600;
const FROM = 1797735600; // 2026-12-21T03:00:00Z
const of = (svg: string) => {
    const holder = document.createElement('div');
    holder.innerHTML = svg;
    return holder.querySelector('svg')!;
};
const SENTRY = {
    title: 'Sentry, events an hour',
    unit: 'events an hour',
    from: FROM,
    bin: HOUR,
    series: [
        { name: 'qntx-go', values: [0, 1, 0, 2] },
        { name: 'island', values: [1, 0, 2, 0] },
    ],
};

describe('Tim: a panel a series, on one scale', () => {
    test('each series is a panel, in name order, each in its own colour', () => {
        const svg = of(chronographFrom(SENTRY));
        const panels = Array.from(svg.querySelectorAll('[data-chronograph-panel]'));
        expect(panels.map((p) => p.getAttribute('data-chronograph-panel'))).toEqual(['island', 'qntx-go']);
        expect(panels.map((p) => p.querySelector('polyline')!.getAttribute('stroke'))).toEqual(['var(--elements-chronograph-1,#fff)', 'var(--elements-chronograph-2,#fff)']);
    });

    test('every panel is on one scale, the most rounded up as chronograph rounds it', () => {
        const svg = of(chronographFrom(SENTRY));
        expect(svg.querySelector('[data-chronograph="unit"]')!.textContent).toBe('each panel: events an hour, 0 to 10');
        const tops = Array.from(svg.querySelectorAll('[data-chronograph-panel] [data-chronograph="top"]')).map((t) => t.textContent);
        expect(tops).toEqual(['10', '10']);
    });

    test('a value stands at the middle of its bin, as high as its share of the scale', () => {
        const svg = of(chronographFrom({ ...SENTRY, series: [{ name: 'a', values: [0, 10] }] }));
        // 「[Opus 5.5] W 940, LEFT 160, RIGHT 20: two bins across 760, their middles at 350 and 730; TOP 52, PANEL 62.」
        expect(svg.querySelector('polyline')!.getAttribute('points')).toBe('350.0,114.0 730.0,52.0');
    });

    test('the time under the panels is as the sender says it', () => {
        const svg = of(chronographFrom({ ...SENTRY, ticks: [{ at: FROM + 2 * HOUR, label: '06:00' }] }));
        const tick = svg.querySelector('[data-chronograph="tick"]')!;
        expect(tick.textContent).toBe('06:00');
        expect(tick.getAttribute('x')).toBe('540.0');
    });
});

describe('Spike: gaps, nothing, and what lies outside', () => {
    test('no number is a gap, not a zero', () => {
        const svg = of(chronographFrom({ ...SENTRY, series: [{ name: 'a', values: [1, null, 2, 3] }] }));
        expect(Array.from(svg.querySelectorAll('polyline')).map((p) => p.getAttribute('points')!.split(' ').length)).toEqual([1, 2]);
    });

    test('nothing at all is still drawn, 0 to 10', () => {
        const svg = of(chronographFrom({ ...SENTRY, series: [{ name: 'a', values: [0, 0] }] }));
        expect(svg.querySelector('[data-chronograph="unit"]')!.textContent).toBe('each panel: events an hour, 0 to 10');
    });

    test('a band outside the time is not drawn; one partly in is cut to it', () => {
        const svg = of(chronographFrom({ ...SENTRY, bands: [
            { from: FROM - 3 * HOUR, to: FROM - HOUR, label: 'before' },
            { from: FROM - HOUR, to: FROM + HOUR, label: 'deploy' },
        ] }));
        const bands = Array.from(svg.querySelectorAll('[data-chronograph="band"]'));
        expect(bands.length).toBe(1);
        expect([bands[0]!.getAttribute('x'), bands[0]!.getAttribute('width')]).toEqual(['160.0', '190.0']);
    });

    test('a mark for a series that is not there is not drawn', () => {
        const svg = of(chronographFrom({ ...SENTRY, marks: [{ series: 'nobody', at: FROM + HOUR, label: 'x' }] }));
        expect(svg.querySelectorAll('[data-chronograph="mark"]').length).toBe(0);
    });
});

describe('Jenny: bands across every panel, a mark in its own', () => {
    test('a band is shaded across every panel at once, brighter the shorter it is', () => {
        const svg = of(chronographFrom({ ...SENTRY, bands: [{ from: FROM + HOUR, to: FROM + HOUR + 60, label: 'a minute' }] }));
        const band = svg.querySelector('[data-chronograph="band"]')!;
        // 「[Opus 5.5] From the first panel's top to the last panel's bottom: 52 to 52 + 2*(62+26) - 26.」
        expect([band.getAttribute('y'), band.getAttribute('height')]).toEqual(['52', '150']);
        expect([band.getAttribute('fill'), band.getAttribute('fill-opacity')]).toEqual(['var(--elements-chronograph-band,#fff)', '0.60']);
        expect(svg.querySelector('[data-chronograph="band-label"]')!.textContent).toBe('a minute');
    });

    test('a mark is a dashed line in its own series\' panel only', () => {
        const svg = of(chronographFrom({ ...SENTRY, marks: [{ series: 'qntx-go', at: FROM + 2 * HOUR, label: 'paused' }] }));
        const mark = svg.querySelector('[data-chronograph="mark"]')!;
        expect(mark.closest('[data-chronograph-panel]')!.getAttribute('data-chronograph-panel')).toBe('qntx-go');
        expect(mark.getAttribute('stroke-dasharray')).toBe('4 3');
    });
});

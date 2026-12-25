// "Chronograph is like the massive beefed up version of the Sparkline here"
// "its really important information presented to me is readable"
// "i actually liked the black dark first bright lines high contrast style"
// 「[Opus 5.5] teranos/chronograph's chart (chronograph.py, chart), drawn by the package from what a sender says: a」
// 「[Opus 5.5] panel a series, every panel on one scale, the time under them as the sender writes it, bands shaded」
// 「[Opus 5.5] across every panel, brighter the shorter, and marks dashed in their own series' panel. Its lengths」
// 「[Opus 5.5] and scales are chronograph's own, so the two draw one picture. The values come binned: a」
// 「[Opus 5.5] number a bin, from `from`, `bin` seconds each; null is a gap, where chronograph has none.」

/** One line: what it is of, and its numbers a bin, oldest first. */
export interface ChronographSeries {
    name: string;
    values: (number | null)[];
}

/** A span of time shaded across every panel, named under them. */
export interface ChronographBand {
    from: number;
    to: number;
    label: string;
}

/** A moment in one series' panel, dashed and named. */
export interface ChronographMark {
    series: string;
    at: number;
    label: string;
}

/** A time under the panels, as the sender writes it on its clock. */
export interface ChronographTick {
    at: number;
    label: string;
}

export interface Chronograph {
    title: string;
    unit: string;
    from: number;
    bin: number;
    series: ChronographSeries[];
    bands?: ChronographBand[];
    marks?: ChronographMark[];
    ticks?: ChronographTick[];
}

// 「[Opus 5.5] chronograph.py's own: the page shows through, nothing here paints a ground.」
// 「[Opus 5.6] Its words and lines are white, more of it or less; its series and its bands wear what the host gives.」
const TEXT = '#fff';
const DIM = 'rgba(255,255,255,0.64)';
const GRID = 'rgba(255,255,255,0.25)';
const BAND = 'var(--elements-chronograph-band,#fff)';
const SHADE = 0.13;
const BRIGHTEST = 0.6;
const SHORT = 0.1;
const BRIGHT = [
    'var(--elements-chronograph-1,#fff)',
    'var(--elements-chronograph-2,#fff)',
    'var(--elements-chronograph-3,#fff)',
    'var(--elements-chronograph-4,#fff)',
    'var(--elements-chronograph-5,#fff)',
    'var(--elements-chronograph-6,#fff)',
    'var(--elements-chronograph-7,#fff)',
    'var(--elements-chronograph-8,#fff)',
];
/** How wide chronograph draws its chart: the least a Chronograph is drawn at, its place scrolling sideways on a narrower screen. */
export const CHRONOGRAPH_WIDTH = 940;
const W = CHRONOGRAPH_WIDTH, LEFT = 160, RIGHT = 20, TOP = 52, PANEL = 62, BETWEEN = 26, BOTTOM = 44;
const SCALES = [10, 20, 25, 50, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 5000, 10000];

/** How bright a band is that covers `part` of the line: brighter the shorter it is than SHORT. */
const shade = (part: number) => Math.min(BRIGHTEST, SHADE * Math.max(1, Math.sqrt(SHORT / part)));
const nice = (v: number) => SCALES.find((n) => v <= n) ?? v;
const f1 = (n: number) => n.toFixed(1);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#39;').replace(/"/g, '&quot;');

/** The chart, as an SVG string as wide as its place. */
export function chronographFrom(c: Chronograph): string {
    const bins = Math.max(0, ...c.series.map((s) => s.values.length));
    const t0 = c.from;
    const t1 = c.from + bins * c.bin;
    const names = c.series.map((s) => s.name).sort();
    const of = new Map(c.series.map((s) => [s.name, s.values]));
    const colour = new Map(names.map((n, i) => [n, BRIGHT[i] ?? TEXT]));
    // 「[Opus 5.5] A reduce, not Math.max(...): a long series passes more than a call may take.」
    const most = c.series.reduce((m, s) => s.values.reduce<number>((n, v) => (v != null && v > n ? v : n), m), 1);
    const top = nice(most);
    const H = TOP + names.length * (PANEL + BETWEEN) + BOTTOM;
    const bottom = names.length ? TOP + names.length * (PANEL + BETWEEN) - BETWEEN : TOP;
    const X = (t: number) => LEFT + ((W - LEFT - RIGHT) * (t - t0)) / (t1 - t0 || 1);
    const out: string[] = [
        `<text x="${LEFT}" y="20" font-size="15" font-family="sans-serif" font-weight="bold" fill="${TEXT}">${esc(c.title)}</text>`,
        `<text data-chronograph="unit" x="${LEFT}" y="36" font-size="12" font-family="sans-serif" fill="${DIM}">each panel: ${esc(c.unit)}, 0 to ${top}</text>`,
    ];
    for (const band of c.bands ?? []) {
        const a = Math.max(band.from, t0);
        const b = Math.min(band.to, t1);
        if (!(a < b)) continue;
        out.push(`<rect data-chronograph="band" x="${f1(X(a))}" y="${TOP}" width="${f1(Math.max(X(b) - X(a), 2))}" height="${bottom - TOP}" fill="${BAND}" fill-opacity="${shade((b - a) / (t1 - t0)).toFixed(2)}"/>`);
        const half = 3.2 * band.label.length;
        const x = Math.min(Math.max((X(a) + X(b)) / 2, LEFT + half), W - RIGHT - half);
        out.push(`<text data-chronograph="band-label" x="${f1(x)}" y="${bottom + 32}" font-size="11" font-family="sans-serif" fill="${BAND}" text-anchor="middle">${esc(band.label)}</text>`);
    }
    names.forEach((name, k) => {
        const y0 = TOP + k * (PANEL + BETWEEN);
        const Y = (v: number) => y0 + PANEL * (1 - v / top);
        const ink = colour.get(name)!;
        const panel: string[] = [
            `<text x="8" y="${f1(y0 + PANEL / 2 + 5)}" font-size="14" font-family="sans-serif" font-weight="bold" fill="${ink}">${esc(name)}</text>`,
        ];
        for (const v of [0, top]) {
            panel.push(`<line x1="${LEFT}" x2="${W - RIGHT}" y1="${f1(Y(v))}" y2="${f1(Y(v))}" stroke="${GRID}"/>`);
            panel.push(`<text${v === top ? ' data-chronograph="top"' : ''} x="${LEFT - 6}" y="${f1(Y(v) + 4)}" font-size="11" font-family="monospace" fill="${DIM}" text-anchor="end">${v}</text>`);
        }
        // 「[Opus 5.5] A line a run of numbers: no number breaks it.」
        const runs: string[][] = [[]];
        (of.get(name) ?? []).forEach((v, j) => {
            if (v == null) { runs.push([]); return; }
            runs[runs.length - 1]!.push(`${f1(X(t0 + (j + 0.5) * c.bin))},${f1(Y(v))}`);
        });
        for (const run of runs.filter((r) => r.length > 0)) {
            panel.push(`<polyline fill="none" stroke="${ink}" stroke-width="2.2" points="${run.join(' ')}"/>`);
        }
        for (const mark of (c.marks ?? []).filter((m) => m.series === name && t0 <= m.at && m.at <= t1)) {
            const x = X(mark.at);
            panel.push(`<line data-chronograph="mark" x1="${f1(x)}" x2="${f1(x)}" y1="${y0}" y2="${y0 + PANEL}" stroke="${TEXT}" stroke-dasharray="4 3"/>`);
            panel.push(`<text x="${f1(x - 4)}" y="${y0 + 12}" font-size="11" font-family="sans-serif" fill="${TEXT}" text-anchor="end">${esc(mark.label)}</text>`);
        }
        out.push(`<g data-chronograph-panel="${esc(name)}">${panel.join('')}</g>`);
    });
    for (const tick of (c.ticks ?? []).filter((t) => t0 <= t.at && t.at <= t1)) {
        const x = f1(X(tick.at));
        out.push(`<line x1="${x}" x2="${x}" y1="${bottom}" y2="${bottom + 5}" stroke="${DIM}"/>`);
        out.push(`<text data-chronograph="tick" x="${x}" y="${bottom + 18}" font-size="11" font-family="sans-serif" fill="${DIM}" text-anchor="middle">${esc(tick.label)}</text>`);
    }
    return `<svg class="chronograph" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" style="width: 100%; min-width: ${W}px; height: auto; display: block;" role="img" aria-label="${esc(c.title)}">${out.join('')}</svg>`;
}

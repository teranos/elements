// Sparkline: numbers to an 80×16 line, and the line answers pointing.
// The drawing is the package's; what the numbers mean is the host's.
// Colours are the package's own custom properties: a host sets them in its stylesheet.

import type { Element } from './element';
import { tooltipFrom, type TooltipTiming } from './forms/tooltip';
import { gapAt } from './gap';

// No space after the comma: happy-dom drops a var() whose fallback has one.
const STROKE = 'var(--elements-sparkline-stroke,#64748b)';
const WHOLE_STROKE = 'var(--elements-sparkline-whole-stroke,#94a3b8)';
const MUTE = 'var(--elements-sparkline-mute,#64748b)';

/** A value for a double-quoted HTML attribute, whatever it holds: only an ampersand and a double quote change one. */
function attr(value: string): string {
    return value.split('&').join('&amp;').split('"').join('&quot;');
}

/** One series as an 80×16 line, scaled to its own maximum; given when each step is, it answers pointing (wireLineTooltips).
 *  Named, the window it may become carries the name. */
export function renderSparkline(data: (number | null)[], at?: string[], name?: string): string {
    const values = data.filter((v): v is number => v != null);
    if (values.length < 2) return '';

    const w = 80;
    const h = 16;
    const max = Math.max(...values);
    if (max === 0) return '';

    const points = data.map((v, i) => {
        if (v == null) return null;
        const x = (i / (data.length - 1)) * w;
        const y = h - (v / max) * (h - 2) - 1;
        return `${x},${y}`;
    }).filter(Boolean);

    const steps = at && at.length === data.length
        ? ` data-tooltip-series="${attr(JSON.stringify(data.map((v, i) => [at[i], v ?? 0])))}"`
            + (name ? ` data-tooltip-name="${attr(name)}"` : '')
        : '';
    return `<svg class="sparkline-line"${steps} viewBox="0 0 ${w} ${h}" style="width: ${w}px; height: ${h}px;">
        <polyline points="${points.join(' ')}" fill="none" stroke="${STROKE}" stroke-width="1" />
    </svg>`;
}

// 「[Opus 5.5] No space after the comma: happy-dom drops a var() whose fallback has one.」
const STEP = 'var(--elements-sparkline-step,rgba(134,135,135,0.45))';

/** A number in a drawing, to the hundredth. */
const at2 = (n: number) => String(Math.round(n * 100) / 100);

// "I actually like the sparkline that we already have in the island better than the elements one."
// "if you want to have the lines in between, like we have in the island, and then possibility to have it as a bar graph as well"
/** One series as the island draws it (teranos/ios-common, Axioma.swift): as wide as its place and 16 high, a faint
 *  「[Opus 5.5] line on each step, and the series through them, scaled to its own most. As a line, nothing is drawn between」
 *  「[Opus 5.5] two steps of nothing, nor to a step with no number. As bars, one a step, the faint lines between them. Given when」
 *  「[Opus 5.5] each step is, it answers pointing (wireLineTooltips). Fewer than two steps is nothing.」 */
export function sparklineFrom(data: (number | null)[], { at, name, shape = 'line' }: { at?: string[]; name?: string; shape?: 'line' | 'bars' }): string {
    if (data.length < 2) return '';
    const h = 16;
    // 「[Opus 5.5] Not Math.max(...data): a series longer than a call may pass throws (CodeRabbit on #136).」
    const most = data.reduce<number>((m, v) => (v != null && v > m ? v : m), 0);
    const tall = (v: number) => (most > 0 ? ((h - 2) * v) / most : 0);
    const bars = shape === 'bars';
    const w = bars ? data.length : data.length - 1;
    const stepXs = Array.from({ length: bars ? data.length + 1 : data.length }, (_, i) => i);
    const steps = stepXs.map((x) => `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke="${STEP}" stroke-width="0.5" vector-effect="non-scaling-stroke" />`).join('');
    let drawn: string;
    if (bars) {
        drawn = `<g data-spark="bars" fill="${STROKE}">${data.map((v, i) => (v != null && v > 0
            ? `<rect x="${at2(i + 0.15)}" y="${at2(h - 1 - tall(v))}" width="0.7" height="${at2(tall(v))}" />` : '')).join('')}</g>`;
    } else {
        const y = (v: number) => at2(h - 1 - tall(v));
        const d: string[] = [];
        for (let i = 1; i < data.length; i++) {
            const a = data[i - 1], b = data[i];
            if (a == null || b == null || (a === 0 && b === 0)) continue;
            d.push(`M${i - 1},${y(a)} L${i},${y(b)}`);
        }
        drawn = `<g data-spark="line"><path d="${d.join(' ')}" fill="none" stroke="${STROKE}" stroke-width="1" stroke-linejoin="round" vector-effect="non-scaling-stroke" /></g>`;
    }
    const moments = at && at.length === data.length
        ? ` data-tooltip-series="${attr(JSON.stringify(data.map((v, i) => [at[i], v])))}"` + (name ? ` data-tooltip-name="${attr(name)}"` : '')
            + (bars ? ' data-tooltip-shape="bars"' : '')
        : '';
    return `<svg class="sparkline-line"${moments} viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="width: 100%; height: ${h}px; display: block;">`
        + `<g data-spark="steps">${steps}</g>${drawn}</svg>`;
}

/** A line's steps: when, and the value then; null where there is no number. */
type Step = [string, number | null];

function stepsOf(line: globalThis.Element): Step[] {
    return JSON.parse(line.getAttribute('data-tooltip-series') ?? '[]') as Step[];
}

/** The step under the pointer: "For one changing value, direct view of time and value". */
export function stepAt(line: globalThis.Element, x: number): string {
    let steps: Step[];
    try {
        steps = stepsOf(line);
    } catch (err: unknown) {
        return `this line's moments could not be read: ${err instanceof Error ? err.message : String(err)}`;
    }
    if (steps.length === 0) return '';
    const rect = line.getBoundingClientRect();
    const along = rect.width > 0 ? (x - rect.left) / rect.width : 0;
    // 「[Opus 5.5] A line's steps are points, nearest wins; a bar's are buckets, the one the pointer is in.」
    const n = steps.length;
    const nth = line.getAttribute('data-tooltip-shape') === 'bars' ? Math.floor(along * n) : Math.round(along * (n - 1));
    const i = Math.min(n - 1, Math.max(0, nth));
    return `${steps[i]![0]} · ${steps[i]![1] ?? 'no number'}`;
}

/** The bigger picture for a longer hover: the whole line drawn large between its first and last moment,
 *  and every moment that saw something, with its value. */
function wholeLine(steps: Step[]): HTMLElement {
    const picture = document.createElement('div');
    picture.className = 'sparkline-whole';
    if (steps.length < 2) return picture;

    const w = 320;
    const h = 64;
    const max = steps.reduce<number>((m, [, v]) => (v != null && v > m ? v : m), 0);
    // 「[Opus 5.5] A step with no number breaks the line: it is a gap here too, not a fall to nothing.」
    const runs: string[][] = [[]];
    steps.forEach(([, v], i) => {
        if (v == null) { runs.push([]); return; }
        const x = (i / (steps.length - 1)) * w;
        const y = max === 0 ? h - 1 : h - (v / max) * (h - 2) - 1;
        runs[runs.length - 1]!.push(`${x},${y}`);
    });
    picture.innerHTML = `<svg viewBox="0 0 ${w} ${h}" style="width: ${w}px; height: ${h}px; display: block;">
        ${runs.filter((run) => run.length > 0).map((run) => `<polyline points="${run.join(' ')}" fill="none" stroke="${WHOLE_STROKE}" stroke-width="1.5" />`).join('')}
    </svg>`;

    const axis = document.createElement('div');
    axis.className = 'sparkline-whole-axis';
    axis.style.display = 'flex';
    axis.style.justifyContent = 'space-between';
    axis.style.color = MUTE;
    const first = document.createElement('span');
    first.textContent = steps[0]![0];
    const last = document.createElement('span');
    last.textContent = steps[steps.length - 1]![0];
    axis.append(first, last);
    picture.appendChild(axis);

    const moments = document.createElement('div');
    moments.className = 'sparkline-whole-moments';
    for (const [at, value] of steps) {
        if (value === 0 || value == null) continue;
        const moment = document.createElement('div');
        moment.textContent = `${at} · ${value}`;
        moments.appendChild(moment);
    }
    picture.appendChild(moments);
    // 「[Opus 5.5] The line, its axis and its moments, a gap of the set apart, never a margin (gap.ts).」
    picture.style.display = 'flex';
    picture.style.flexDirection = 'column';
    gapAt(picture, 'md');
    return picture;
}

let said = 0;

/** The element a line says, a new one every time: its name, and the whole line as its content. */
function lineSaid(line: globalThis.Element): Element {
    said++;
    let steps: Step[] = [];
    let unread = '';
    try {
        steps = stepsOf(line);
    } catch (err: unknown) {
        unread = `this line's moments could not be read: ${err instanceof Error ? err.message : String(err)}`;
    }
    const span = steps.length > 0 ? `${steps[0]![0]} to ${steps[steps.length - 1]![0]}` : '';
    return {
        id: `sparkline-${said}`,
        title: line.getAttribute('data-tooltip-name') ?? span,
        renderContent: () => {
            if (unread === '') return wholeLine(steps);
            const body = document.createElement('div');
            body.textContent = unread;
            return body;
        },
    };
}

const wired = new WeakSet<globalThis.Element>();

/** Every line that carries its moments answers pointing, wherever it is drawn: wired the first time a pointer
 *  comes over it, before it is entered, so lines drawn as markup need no wiring of their own. */
export function wireLineTooltips(root: Document = document, timing: TooltipTiming = {}): void {
    root.addEventListener('pointerover', (e: Event) => {
        const line = (e.target as globalThis.Element | null)?.closest?.('[data-tooltip-series]') as SVGElement | null;
        if (!line || wired.has(line)) return;
        wired.add(line);
        tooltipFrom(line, () => lineSaid(line), timing, (at) => stepAt(line, at.x));
    }, true);
}

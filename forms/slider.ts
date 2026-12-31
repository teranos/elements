// 「[Opus 5.6] Slider: a number between two, moved along a line. The browser's own range, drawn by the package.」

// "Slider and date time input are approved actually"

import { preventDrag } from '../canvas/drag';
import { gapAt } from '../gap';
import { sizeText } from '../text';
import { AX } from './ax';
import { HELD } from './press';

export interface Slider {
    /** Its name: data-slider. */
    id: string;
    /** What the number is of, shown over the line, or before it on one line. */
    label: string;
    /** The least it is. Default 0. */
    min?: number;
    /** The most it is. */
    max: number;
    /** Into how many the line is divided: it stops at each. Default: it stops anywhere. */
    steps?: number;
    /** Where it stands. */
    value: number;
    /** Its label, its line and its number beside each other, where many stand under each other. Its two ends are not shown. Default: no. */
    oneLine?: boolean;
}

export interface SliderHandle {
    /** The label, the number and the line, to put where a slider goes. */
    element: HTMLElement;
    /** The browser's own: `input` as a person moves it, `change` when they let go. */
    input: HTMLInputElement;
    /** Where it stands. */
    value(): number;
    /** The host moves it: nothing is told back. */
    set(value: number): void;
    /** What it is called, from now on. */
    retitle(label: string): void;
}

const KEYS = new Set(['id', 'label', 'min', 'max', 'steps', 'value', 'oneLine']);

/** 「[Opus 5.6] Each slider's own id, so a label points to its own range and no other.」 */
let sliders = 0;

const isNumber = (said: unknown): said is number => typeof said === 'number' && Number.isFinite(said);

/** What a caller with no types is stopped on, where the compiler stops a typed one. */
function refuse(slider: Slider): void {
    const said = slider as unknown as Record<string, unknown>;
    const unknown = Object.keys(said).filter((key) => !KEYS.has(key));
    if (unknown.length) throw new TypeError(`a slider has no ${unknown.join(', ')}; it says ${[...KEYS].join(', ')}`);
    if (typeof said.id !== 'string' || !said.id) throw new TypeError('a slider has a name: its id');
    if (typeof said.label !== 'string' || !said.label) throw new TypeError(`slider ${said.id} is of nothing: it has no label`);
    const min = said.min ?? 0;
    if (!isNumber(min) || !isNumber(said.max) || said.max <= min) throw new TypeError(`slider ${said.id} goes from a number to one above it, and it says ${String(min)} to ${String(said.max)}`);
    if (said.steps !== undefined && !(Number.isInteger(said.steps) && (said.steps as number) > 0)) {
        throw new TypeError(`slider ${said.id}: steps is a whole number above none, and it says ${String(said.steps)}`);
    }
    if (said.oneLine !== undefined && typeof said.oneLine !== 'boolean') throw new TypeError(`slider ${said.id}: oneLine is yes or no, and it says ${String(said.oneLine)}`);
}

// 「[Opus 5.6] Written important on the node itself: no stylesheet, layered or not, says otherwise.」
function pin(node: HTMLElement, styles: Record<string, string>): void {
    for (const [name, value] of Object.entries(styles)) node.style.setProperty(name, value, 'important');
}

/** 「[Opus 5.6] A number without what a sum of floats leaves at its end.」 */
const whole = (n: number): number => Number(n.toPrecision(12));

/** 「[Opus 5.6] How many figures after the point say it, three at most.」 */
const figures = (n: number): number => [0, 1, 2].find((d) => Math.abs(n * 10 ** d - Math.round(n * 10 ** d)) < 1e-6) ?? 3;

/** px: the thumb, as wide as it is tall. */
const THUMB = 22;

/** A slider, to put where a number between two is asked for. */
export function sliderFrom(slider: Slider): SliderHandle {
    refuse(slider);
    const min = slider.min ?? 0;
    const { max, steps, oneLine = false } = slider;
    const step = steps === undefined ? null : whole((max - min) / steps);
    const range = max - min;
    const says = (n: number): string =>
        n.toFixed(step === null ? (range >= 100 ? 0 : range >= 10 ? 1 : 2) : Math.max(figures(step), figures(min), figures(n)));

    const element = document.createElement('div');
    element.dataset.slider = slider.id;
    // 「[Opus 5.6] On one line, the label and the line share what the number leaves: under each other, their lines start together.」
    pin(element, oneLine
        ? { display: 'grid', 'align-items': 'center', 'min-width': '0' }
        : { display: 'flex', 'flex-direction': 'column', 'min-width': '0' });
    gapAt(element, oneLine ? 'lg' : 'none');

    const input = document.createElement('input');
    input.type = 'range';
    input.id = `elements-slider-${slider.id}-${++sliders}`;
    input.min = String(min);
    input.max = String(max);
    input.step = step === null ? 'any' : String(step);

    const row = (): HTMLElement => {
        const made = document.createElement('div');
        pin(made, { display: 'flex', 'justify-content': 'space-between' });
        gapAt(made, 'lg');
        return made;
    };
    const label = document.createElement('label');
    label.htmlFor = input.id;
    sizeText(label, 'sm');
    const number = document.createElement('span');
    number.dataset.sliderValue = '';
    sizeText(number, 'sm');
    pin(number, { color: AX.ink, 'font-variant-numeric': 'tabular-nums' });

    // 「[Opus 5.6] The line and the thumb are drawn here, and the browser's own range lies over them unseen: it is what a finger,」
    // 「[Opus 5.6] a key and a screen reader find. A range's own thumb can only be drawn from a stylesheet, which a shadow root shuts out.」
    const line = document.createElement('div');
    pin(line, { position: 'relative', height: '44px', 'border-radius': '2px' });
    const track = document.createElement('div');
    pin(track, { position: 'absolute', left: '0', right: '0', top: '20px', height: '4px', 'border-radius': '2px', 'background-color': HELD });
    const thumb = document.createElement('div');
    thumb.dataset.sliderThumb = '';
    pin(thumb, { position: 'absolute', top: `${(44 - THUMB) / 2}px`, width: `${THUMB}px`, height: `${THUMB}px`, 'border-radius': '50%', 'background-color': AX.ink });
    pin(input, { position: 'absolute', left: '0', top: '0', width: '100%', height: '44px', margin: '0', opacity: '0', cursor: 'pointer', 'touch-action': 'pan-y' });
    line.append(track, thumb, input);
    // 「[Opus 5.6] The range is unseen, and so is its ring: the line wears it.」
    input.addEventListener('focus', () => { if (input.matches(':focus-visible')) pin(line, { outline: '2px solid var(--elements-focus,#fff)', 'outline-offset': '2px' }); });
    input.addEventListener('blur', () => { line.style.removeProperty('outline'); });
    preventDrag(input);

    if (oneLine) {
        // 「[Opus 5.6] As wide as the longest it says: the line is as long at one end as at the other. The column keeps that room, and」
        // 「[Opus 5.6] not the number: what an element holds has no least width of its own (fit.ts).」
        const longest = Math.max(5, says(min).length, says(max).length);
        sizeText(element, 'sm');
        pin(element, { 'grid-template-columns': `minmax(0, 6fr) minmax(0, 16fr) minmax(${longest}ch, auto)` });
        pin(number, { 'text-align': 'right' });
        pin(label, { 'overflow-wrap': 'anywhere' });
        element.append(label, line, number);
    } else {
        const over = row();
        over.append(label, number);
        const under = row();
        for (const end of [min, max]) {
            const at = document.createElement('span');
            at.dataset.sliderEnd = '';
            at.textContent = String(end);
            sizeText(at, 'xs');
            under.appendChild(at);
        }
        element.append(over, line, under);
    }

    let stands = slider.value;
    const show = () => {
        number.textContent = says(stands);
        input.setAttribute('aria-valuetext', says(stands));
        // 「[Opus 5.6] As far along the line as the number is, and as much of itself back: at either end it is all on the line.」
        const along = `${whole(((stands - min) / range) * 100)}%`;
        pin(thumb, { left: along, transform: `translateX(-${along})` });
    };
    input.addEventListener('input', () => { stands = whole(Number(input.value)); show(); });

    const set = (value: number) => {
        if (!isNumber(value) || value < min || value > max) throw new TypeError(`slider ${slider.id} stands from ${min} to ${max}, and not at ${String(value)}`);
        // 「[Opus 5.6] The browser stops it at a step. What was said is what is shown, until a person moves it.」
        stands = value;
        input.value = String(value);
        show();
    };
    const retitle = (says: string) => { label.textContent = says; };
    set(slider.value);
    retitle(slider.label);
    return { element, input, value: () => stands, set, retitle };
}

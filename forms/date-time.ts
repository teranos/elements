// 「[Opus 5.6] Date and time: a day, a time, or both. Typed, or the day pressed in its month. A day is said as ISO 8601 says it, a time」
// 「[Opus 5.6] in 24 hours, and a week starts on Monday and has its number: the browser's own picker says each as the browser likes.」

// "Slider and date time input are approved actually"

import { preventDrag } from '../canvas/drag';
import { gapAt } from '../gap';
import { sizeText } from '../text';
import { AX } from './ax';
import { fieldFrom, type FieldHandle } from './field';
import { HELD } from './press';

export interface DateTime {
    /** Its name: data-date-time. */
    id: string;
    /** What the moment is of. */
    label?: string;
    /** A day is asked for. */
    date?: boolean;
    /** A time is asked for. */
    time?: boolean;
    /** ISO 8601: `2026-12-30`, `14:30`, `2026-12-30T14:30`, with its zone or without. Empty: none yet. */
    value?: string;
    /** The first moment it may be, as `value` is said. */
    min?: string;
    /** The last. A day alone is the whole of that day. */
    max?: string;
    /** Told each time a person makes it another: ISO 8601, or empty while it is no whole moment. */
    onChange?: (value: string) => void;
}

export interface DateTimeHandle {
    /** The fields and the month, to put where a moment is asked for. */
    element: HTMLElement;
    /** What it says: ISO 8601, or empty while it is no whole moment. */
    value(): string;
    /** The host says it: nothing is told back. */
    set(value: string): void;
    /** What it holds is wrong, as a field's `wrong` (forms/field.ts): said of what is empty, or of all of it when nothing is. */
    wrong(why: string | null): void;
}

const KEYS = new Set(['id', 'label', 'date', 'time', 'value', 'min', 'max', 'onChange']);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SIX_WEEKS = 42;

interface Moment { day: string; time: string; zone: string }

const two = (n: number | string): string => String(n).padStart(2, '0');
const utc = (iso: string): Date => new Date(`${iso}T00:00:00Z`);
const isoOf = (date: Date): string => date.toISOString().slice(0, 10);
const onBy = (iso: string, days: number): string => isoOf(new Date(utc(iso).getTime() + days * 86_400_000));
/** 「[Opus 5.6] Monday is 0 and Sunday 6.」 */
const weekday = (iso: string): number => (utc(iso).getUTCDay() + 6) % 7;
const monthOf = (iso: string): string => iso.slice(0, 7);
/** 「[Opus 5.6] ISO 8601: a week is of the year its Thursday is in.」 */
const weekOf = (monday: string): number => {
    const thursday = onBy(monday, 3);
    return Math.floor((utc(thursday).getTime() - utc(`${thursday.slice(0, 4)}-01-01`).getTime()) / (7 * 86_400_000)) + 1;
};
/** 「[Opus 5.6] The same day some months on, or the last that month has.」 */
const monthsOn = (iso: string, by: number): string => {
    const at = Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1 + by;
    const first = `${String(Math.floor(at / 12)).padStart(4, '0')}-${two((at % 12) + 1)}-01`;
    const last = Number(onBy(onBy(first, 31).slice(0, 8) + '01', -1).slice(8));
    return `${first.slice(0, 8)}${two(Math.min(Number(iso.slice(8)), last))}`;
};
const today = (): string => {
    const now = new Date();
    return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
};

/** 「[Opus 5.6] A day as typed, or null: there is no such day.」 */
const dayIn = (typed: string): string | null => {
    const said = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(typed.trim());
    if (!said) return null;
    const iso = `${said[1]}-${two(said[2]!)}-${two(said[3]!)}`;
    const date = utc(iso);
    return !Number.isNaN(date.getTime()) && isoOf(date) === iso ? iso : null;
};
/** 「[Opus 5.6] A time as typed, its colon or not (a phone's figures have none), or null: there is no such time.」 */
const timeIn = (typed: string): string | null => {
    const said = /^(\d{1,2}):(\d{2})$|^(\d{2})(\d{2})$/.exec(typed.trim());
    if (!said) return null;
    const [hour, minute] = [Number(said[1] ?? said[3]), Number(said[2] ?? said[4])];
    return hour < 24 && minute < 60 ? `${two(hour)}:${two(minute)}` : null;
};
/** 「[Opus 5.6] ISO 8601, taken apart, or null: it is no moment.」 */
const momentIn = (said: string): Moment | null => {
    const parts = /^(\d{4}-\d{2}-\d{2})?(?:(^|T)(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/.exec(said);
    if (!parts || (!parts[1] && !parts[3])) return null;
    if ((parts[1] && !dayIn(parts[1])) || (parts[3] && !timeIn(parts[3]))) return null;
    return { day: parts[1] ?? '', time: parts[3] ?? '', zone: parts[4] ?? '' };
};

/** 「[Opus 5.6] Why it cannot be drawn, or null: it can.」 */
export function dateTimeRefused(dateTime: DateTime): string | null {
    const said = dateTime as unknown as Record<string, unknown>;
    const unknown = Object.keys(said).filter((key) => !KEYS.has(key));
    if (unknown.length) return `there is no ${unknown.join(', ')}; it says ${[...KEYS].join(', ')}`;
    if (typeof said.id !== 'string' || !said.id) return 'it has no name: its id';
    if (!dateTime.date && !dateTime.time) return 'it asks for neither a day nor a time';
    const all: Record<string, Moment> = {};
    for (const key of ['value', 'min', 'max'] as const) {
        const is = said[key];
        if (is === undefined || is === '') continue;
        const moment = typeof is === 'string' ? momentIn(is) : null;
        if (!moment || (dateTime.date ? !moment.day : !moment.time)) return `"${String(is)}" is no ${dateTime.date ? 'day' : 'time'}`;
        all[key] = moment;
    }
    // 「[Opus 5.6] Two zones are not one line to compare on. An end that is a day alone, or says no zone, is in the value's.」
    const zones = new Set(dateTime.date && dateTime.time ? Object.values(all).map((moment) => moment.zone).filter(Boolean) : []);
    if (zones.size > 1) return `it is in more than one zone: ${[...zones].join(', ')}`;
    if (all.min && all.max && wall(all.min, dateTime, '00:00') > wall(all.max, dateTime, '23:59')) return 'its last moment is before its first';
    return null;
}

/** 「[Opus 5.6] A moment as the clock on its wall says it, to compare: what is not asked for is left out.」 */
function wall(moment: Moment, asks: DateTime, noTime: string): string {
    return [asks.date ? moment.day : '', asks.time ? moment.time || noTime : ''].filter(Boolean).join(' ');
}

// 「[Opus 5.6] Written important on the node itself: no stylesheet, layered or not, says otherwise.」
function pin(node: HTMLElement, styles: Record<string, string>): void {
    for (const [name, value] of Object.entries(styles)) node.style.setProperty(name, value, 'important');
}

/** A day, a time, or both, to put where a moment is asked for. */
export function dateTimeFrom(dateTime: DateTime): DateTimeHandle {
    const refused = dateTimeRefused(dateTime);
    if (refused !== null) throw new TypeError(`date and time ${String(dateTime.id)}: ${refused}`);
    const { id, date = false, time = false, label } = dateTime;
    const min = dateTime.min ? momentIn(dateTime.min) : null;
    const max = dateTime.max ? momentIn(dateTime.max) : null;
    const both = date && time;

    const element = document.createElement('div');
    element.dataset.dateTime = id;
    element.setAttribute('role', 'group');
    if (label) element.setAttribute('aria-label', label);
    pin(element, { display: 'flex', 'flex-direction': 'column', 'min-width': '0' });
    gapAt(element, 'md');
    if (label && both) {
        const over = document.createElement('div');
        over.textContent = label;
        sizeText(over, 'sm');
        element.appendChild(over);
    }

    const fields = document.createElement('div');
    pin(fields, { display: 'flex', 'flex-wrap': 'wrap' });
    gapAt(fields, 'md');
    element.appendChild(fields);

    /** 「[Opus 5.6] One of the two fields: what is typed in it, read, and whether a person has left it.」 */
    interface Part { field: FieldHandle; input: HTMLInputElement; read: () => string | null; empty: () => boolean; left: boolean; is: string }
    const part = (which: 'day' | 'time', called: string, reads: (typed: string) => string | null): Part => {
        const field = fieldFrom({ id: `${id}-${which}`, label: called });
        pin(field.element, { flex: '1 1 120px' });
        const input = field.input as HTMLInputElement;
        input.autocomplete = 'off';
        fields.appendChild(field.element);
        const made: Part = {
            field, input, left: false,
            is: which === 'day' ? 'it is no day, as 2026-12-30 is one' : 'it is no time, as 14:30 is one',
            read: () => reads(input.value),
            empty: () => input.value.trim() === '',
        };
        // 「[Opus 5.6] Half typed is not wrong: it is wrong once it is left so.」
        input.addEventListener('input', () => { made.left = false; if (made === days && made.read()) { at = made.read()!; shown = monthOf(at); } changed(); });
        input.addEventListener('blur', () => {
            if (document.activeElement === input) return;
            made.left = !made.empty();
            const read = made.read();
            if (read) input.value = read;
            show();
        });
        return made;
    };

    let zone = '';
    let outside: string | null = null;
    let at = today();
    let shown = monthOf(at);
    const days = date ? part('day', !both && label ? label : 'Day', dayIn) : null;
    const times = time ? part('time', !both && label ? label : 'Time', timeIn) : null;
    if (times) times.input.inputMode = 'numeric';
    const parts = [days, times].filter((one): one is Part => one !== null);

    /** 「[Opus 5.6] What is typed, whole, or null.」 */
    const typed = (): Moment | null => {
        const [day, hour] = [days ? days.read() : '', times ? times.read() : ''];
        return day === null || hour === null ? null : { day, time: hour, zone };
    };
    /** 「[Opus 5.6] Which end it is past, or null.」 */
    const past = (is: string, asks: DateTime): string | null => {
        if (min && is < wall(min, asks, '00:00')) return `it is before ${wall(min, asks, '')}`;
        if (max && is > wall(max, asks, '23:59')) return `it is after ${wall(max, asks, '')}`;
        return null;
    };
    const dayPast = (day: string): string | null => past(day, { id, date: true });
    const value = (): string => {
        const is = typed();
        if (!is || past(wall(is, dateTime, ''), dateTime)) return '';
        if (!both) return is.day || (is.zone ? `${is.time}:00${is.zone}` : is.time);
        return is.zone ? `${is.day}T${is.time}:00${is.zone}` : `${is.day}T${is.time}`;
    };

    const month = date ? calendar() : null;
    if (month) element.append(month.row, month.grid);

    function calendar() {
        const row = document.createElement('div');
        // 「[Opus 5.6] Beside the month's name and not at the edges: on a phone the tray's dots stand over the right one. The name is as」
        // 「[Opus 5.6] wide as the longest, so neither arrow moves from under a finger that goes through the months.」
        pin(row, { display: 'flex', 'align-items': 'center', 'justify-content': 'center' });
        gapAt(row, 'md');
        const press = (): HTMLButtonElement => {
            const made = document.createElement('button');
            made.type = 'button';
            made.dataset.ownBox = '';
            pin(made, {
                'box-sizing': 'border-box', height: '44px', 'min-width': '0', padding: '0', 'border-width': '0', 'border-style': 'none', 'border-radius': '2px',
                'background-color': 'transparent', color: 'inherit', 'font-family': 'inherit', 'font-weight': 'normal', cursor: 'pointer', 'touch-action': 'manipulation',
            });
            preventDrag(made);
            return made;
        };
        const name = document.createElement('div');
        name.dataset.calendarMonth = '';
        name.setAttribute('aria-live', 'polite');
        sizeText(name, 'md');
        pin(name, { 'min-width': '15ch', 'text-align': 'center' });
        const go = (way: 'before' | 'after', mark: string) => {
            const made = press();
            made.dataset.calendarGo = way;
            made.textContent = mark;
            made.setAttribute('aria-label', `The month ${way}`);
            sizeText(made, 'lg');
            pin(made, { width: '44px', flex: '0 0 auto' });
            made.addEventListener('click', () => { at = monthsOn(monthOf(at) === shown ? at : `${shown}-01`, way === 'after' ? 1 : -1); shown = monthOf(at); show(); });
            return made;
        };
        row.append(go('before', '‹'), name, go('after', '›'));

        const grid = document.createElement('div');
        pin(grid, { display: 'grid', 'grid-template-columns': 'repeat(8, minmax(0, 1fr))', 'align-items': 'center', 'text-align': 'center' });
        gapAt(grid, 'none');
        const cell = (mark: 'calendarHead' | 'calendarWeek', text: string) => {
            const made = document.createElement('div');
            made.dataset[mark] = '';
            made.textContent = text;
            sizeText(made, 'xs');
            pin(made, { color: HELD });
            grid.appendChild(made);
            return made;
        };
        for (const head of ['', ...WEEKDAYS]) cell('calendarHead', head.slice(0, 3));
        // 「[Opus 5.6] Six weeks, whatever the month: what is under it never jumps from under a finger.」
        const weeks: HTMLElement[] = [];
        const presses: HTMLButtonElement[] = [];
        for (let i = 0; i < SIX_WEEKS; i++) {
            if (i % 7 === 0) weeks.push(cell('calendarWeek', ''));
            const made = press();
            const figure = document.createElement('span');
            sizeText(figure, 'md');
            made.appendChild(figure);
            made.addEventListener('click', () => {
                const day = made.dataset.day!;
                if (dayPast(day)) return;
                at = day;
                days!.input.value = day;
                changed();
            });
            presses.push(made);
            grid.appendChild(made);
        }
        grid.addEventListener('keydown', (e) => {
            const from = (e.target as HTMLElement).dataset.day;
            if (!from) return;
            const to: Record<string, () => string> = {
                ArrowLeft: () => onBy(from, -1), ArrowRight: () => onBy(from, 1), ArrowUp: () => onBy(from, -7), ArrowDown: () => onBy(from, 7),
                Home: () => onBy(from, -weekday(from)), End: () => onBy(from, 6 - weekday(from)),
                PageUp: () => monthsOn(from, -1), PageDown: () => monthsOn(from, 1),
            };
            const next = to[e.key];
            if (!next) return;
            e.preventDefault();
            at = next();
            shown = monthOf(at);
            show();
            presses.find((one) => one.dataset.day === at)!.focus();
        });

        const draw = () => {
            name.textContent = `${MONTHS[Number(shown.slice(5)) - 1]} ${shown.slice(0, 4)}`;
            const first = `${shown}-01`;
            const monday = onBy(first, -weekday(first));
            const chosen = days!.read();
            weeks.forEach((week, i) => { week.textContent = `W${weekOf(onBy(monday, i * 7))}`; });
            presses.forEach((one, i) => {
                const day = onBy(monday, i);
                const is = day === chosen;
                const shut = dayPast(day) !== null;
                const figure = one.firstElementChild as HTMLElement;
                one.dataset.day = day;
                one.tabIndex = day === at ? 0 : -1;
                one.setAttribute('aria-label', `${WEEKDAYS[weekday(day)]} ${Number(day.slice(8))} ${MONTHS[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`);
                one.setAttribute('aria-pressed', String(is));
                one.setAttribute('aria-disabled', String(shut));
                figure.textContent = String(Number(day.slice(8)));
                pin(one, { 'background-color': is ? AX.ink : 'transparent', cursor: shut ? 'default' : 'pointer' });
                pin(figure, { color: is ? '#000' : shut || monthOf(day) !== shown ? HELD : 'inherit', 'text-decoration': shut ? 'line-through' : 'none' });
            });
        };
        return { row, grid, draw };
    }

    const show = () => {
        month?.draw();
        const is = typed();
        const end = is ? past(wall(is, dateTime, ''), dateTime) : null;
        const all = parts.every((one) => !one.empty());
        for (const one of parts) {
            let why: string | null = null;
            if (one.left && !one.empty()) {
                const day = one === days ? one.read() : null;
                if (one.read() === null) why = one.is;
                else if (day && dayPast(day)) why = dayPast(day);
                // 「[Opus 5.6] The day is one it may be: it is the time that is past the end.」
                else if (end && one === times && !(days && dayPast(days.read()!))) why = end;
            }
            one.field.wrong(why ?? (all || one.empty() ? outside : null));
        }
    };

    let was = '';
    function changed(): void {
        show();
        const is = value();
        if (is === was) return;
        was = is;
        dateTime.onChange?.(is);
    }

    const set = (said: string) => {
        const why = dateTimeRefused({ ...dateTime, value: said });
        if (why !== null) throw new TypeError(`date and time ${id}: ${why}`);
        const is = said ? momentIn(said)! : null;
        zone = time ? is?.zone || min?.zone || max?.zone || '' : '';
        if (times) {
            times.input.value = is?.time ?? '';
            times.field.element.querySelector('label')!.textContent = `${!both && label ? label : 'Time'}${zone ? ` (${zone === 'Z' ? 'UTC' : zone})` : ''}`;
        }
        if (days) days.input.value = is?.day ?? '';
        if (is?.day) { at = is.day; shown = monthOf(at); }
        for (const one of parts) one.left = !one.empty();
        was = value();
        show();
    };
    // 「[Opus 5.6] Nothing said yet, the month is the one now, or the nearest it may be in.」
    if (min?.day && at < min.day) at = min.day;
    if (max?.day && at > max.day) at = max.day;
    shown = monthOf(at);
    set(dateTime.value ?? '');
    return { element, value, set, wrong: (why) => { outside = why; show(); } };
}

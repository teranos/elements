/**
 * 「[Opus 5.6] Date and time: a day, a time, or both (forms/date-time.ts).」
 *
 * 「[Opus 5.6] Personas:」
 * 「[Opus 5.6] - Tim: Happy path — the approved drawing: 24 hours, weeks from Monday with their numbers, a day pressed」
 * 「[Opus 5.6] - Spike: Edge cases — half filled, no such day, past its ends, and what a caller is stopped on」
 * 「[Opus 5.6] - Jenny: Complex scenarios — other months, the keyboard, a zone, and a host that knows better」
 */

import { describe, test, expect, afterEach } from 'bun:test';
import { dateTimeFrom, type DateTime } from './date-time';

const placed = (dateTime: Partial<DateTime> = {}) => {
    const told: string[] = [];
    const made = dateTimeFrom({ id: 'when', date: true, time: true, value: '2026-12-30T14:30', onChange: (value) => { told.push(value); }, ...dateTime });
    document.body.appendChild(made.element);
    return { ...made, told };
};
const input = (root: HTMLElement, which: 'day' | 'time') => root.querySelector<HTMLInputElement>(`[data-field="when-${which}"] input`)!;
const month = (root: HTMLElement) => root.querySelector('[data-calendar-month]')!.textContent;
const day = (root: HTMLElement, iso: string) => root.querySelector<HTMLButtonElement>(`[data-day="${iso}"]`)!;
const go = (root: HTMLElement, way: 'before' | 'after') => root.querySelector<HTMLButtonElement>(`[data-calendar-go="${way}"]`)!.click();
const type = (field: HTMLInputElement, says: string) => {
    field.value = says;
    field.dispatchEvent(new Event('input', { bubbles: true }));
};
const leave = (field: HTMLInputElement) => { field.focus(); field.blur(); };
const key = (on: HTMLElement, name: string) => on.dispatchEvent(new (document.defaultView!.KeyboardEvent)('keydown', { key: name, bubbles: true, cancelable: true }));

afterEach(() => { document.body.replaceChildren(); });

describe('Tim: a day and a time', () => {
    test('says both as ISO 8601, the time in 24 hours', () => {
        const { element, value } = placed();
        expect(input(element, 'day').value).toBe('2026-12-30');
        expect(input(element, 'time').value).toBe('14:30');
        expect(value()).toBe('2026-12-30T14:30');
    });

    test('its month starts its weeks on Monday, each with its number', () => {
        const { element } = placed();
        expect(month(element)).toBe('December 2026');
        expect(Array.from(element.querySelectorAll('[data-calendar-head]'), (h) => h.textContent)).toEqual(['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
        expect(Array.from(element.querySelectorAll('[data-calendar-week]'), (w) => w.textContent)).toEqual(['W49', 'W50', 'W51', 'W52', 'W53', 'W1']);
        expect(element.querySelector<HTMLElement>('[data-day]')!.dataset.day).toBe('2026-11-30');
    });

    test('a day pressed is the day, said once, and drawn as the one', () => {
        const { element, told } = placed();
        day(element, '2026-12-25').click();
        expect(told).toEqual(['2026-12-25T14:30']);
        expect(input(element, 'day').value).toBe('2026-12-25');
        expect(Array.from(element.querySelectorAll<HTMLElement>('[data-day][aria-pressed="true"]'), (d) => d.dataset.day)).toEqual(['2026-12-25']);
        expect(day(element, '2026-12-25').getAttribute('aria-label')).toBe('Friday 25 December 2026');
    });

    test('a day alone has no time, and a time alone no month', () => {
        const alone = placed({ time: false, value: '2026-12-30' });
        expect([alone.value(), input(alone.element, 'time')]).toEqual(['2026-12-30', null!]);
        document.body.replaceChildren();
        const hour = placed({ date: false, value: '14:30' });
        expect([hour.value(), input(hour.element, 'day'), hour.element.querySelector('[data-day]')]).toEqual(['14:30', null!, null]);
    });

    test('its label is on screen: the field\'s own where there is one, over both where there are two', () => {
        expect(input(placed({ label: 'Sowing' }).element, 'day').labels![0]!.textContent).toBe('Day');
        expect(document.querySelector('[role="group"]')!.getAttribute('aria-label')).toBe('Sowing');
        document.body.replaceChildren();
        expect(input(placed({ label: 'Sowing', time: false, value: '' }).element, 'day').labels![0]!.textContent).toBe('Sowing');
    });
});

describe('Spike: what is typed', () => {
    test('a time typed with no colon, or one figure for its hour, is that time', () => {
        const { element, value } = placed();
        const time = input(element, 'time');
        type(time, '0915');
        expect(value()).toBe('2026-12-30T09:15');
        type(time, '9:05');
        leave(time);
        expect([value(), time.value]).toEqual(['2026-12-30T09:05', '09:05']);
    });

    test('a day typed moves the month to it', () => {
        const { element, value } = placed();
        type(input(element, 'day'), '2027-02-03');
        expect([value(), month(element)]).toEqual(['2027-02-03T14:30', 'February 2027']);
    });

    for (const [which, says] of [['day', '2026-02-30'], ['day', 'soon'], ['time', '25:00'], ['time', '14:60'], ['time', '2:30 PM']] as const) {
        test(`${says} is no ${which}: nothing is said, and it shows it once left`, () => {
            const { element, value } = placed();
            const field = input(element, which);
            type(field, says);
            expect(value()).toBe('');
            expect(field.getAttribute('aria-invalid')).toBeNull();
            leave(field);
            expect(field.getAttribute('aria-invalid')).toBe('true');
            type(field, which === 'day' ? '2026-12-01' : '08:00');
            expect(field.getAttribute('aria-invalid')).toBeNull();
        });
    }

    test('half of both is nothing yet', () => {
        const { element, value, told } = placed({ value: '' });
        element.querySelector<HTMLButtonElement>('[data-day]')!.click();
        expect([value(), told]).toEqual(['', []]);
        type(input(element, 'time'), '08:00');
        expect(told).toHaveLength(1);
        expect(value()).toEndWith('T08:00');
    });
});

describe('Spike: its ends', () => {
    const ENDS = { min: '2026-12-10T09:00', max: '2026-12-30T17:00' };

    test('a day outside them is not to be pressed', () => {
        const { element, told } = placed(ENDS);
        for (const iso of ['2026-12-09', '2026-12-31']) {
            expect(day(element, iso).getAttribute('aria-disabled')).toBe('true');
            day(element, iso).click();
        }
        expect(told).toEqual([]);
        expect(day(element, '2026-12-10').getAttribute('aria-disabled')).toBe('false');
    });

    test('a time past the last one, on the last day, is not said', () => {
        const { element, value } = placed(ENDS);
        const time = input(element, 'time');
        type(time, '18:00');
        leave(time);
        expect([value(), time.getAttribute('aria-invalid'), time.getAttribute('aria-description')]).toEqual(['', 'true', 'it is after 2026-12-30 17:00']);
    });

    test('an end that is a day alone holds the whole of that day', () => {
        expect(placed({ max: '2026-12-30' }).value()).toBe('2026-12-30T14:30');
    });
});

describe('Spike: what a caller is stopped on', () => {
    for (const [what, wrong] of [
        ['no name', { id: '' }],
        ['a key it has not', { on: 'On' }],
        ['neither a day nor a time', { date: false, time: false }],
        ['a value that is no moment', { value: 'soon' }],
        ['a day that is not there', { value: '2026-02-30T10:00' }],
        ['a time where a day is asked', { time: false, value: '14:30' }],
        ['ends the wrong way round', { min: '2027-01-01', max: '2026-01-01' }],
        ['an end in another zone', { value: '2026-12-30T14:30Z', min: '2026-12-01T00:00+01:00' }],
    ] as const) {
        test(what, () => { expect(() => placed(wrong as Partial<DateTime>)).toThrow(TypeError); });
    }
});

describe('Jenny: a year to go through', () => {
    test('the month before and after, the day the same until another is pressed, and nothing told', () => {
        const { element, value, told } = placed();
        const first = element.querySelector('[data-day]');
        go(element, 'after');
        expect(month(element)).toBe('January 2027');
        expect(element.querySelector('[data-calendar-week]')!.textContent).toBe('W53');
        go(element, 'before');
        go(element, 'before');
        expect(month(element)).toBe('November 2026');
        expect([value(), told]).toEqual(['2026-12-30T14:30', []]);
        expect(element.querySelector('[data-day]')).toBe(first);
    });

    test('every month is as tall as another: what is under it never jumps', () => {
        const { element } = placed();
        const many = () => element.querySelectorAll('[data-day]').length;
        const was = many();
        for (let i = 0; i < 14; i++) { go(element, 'after'); expect(many()).toBe(was); }
        expect(was).toBe(42);
    });

    test('one day is reached by Tab, and the arrows go on from it, into the next month', () => {
        const { element } = placed();
        const reached = () => Array.from(element.querySelectorAll<HTMLElement>('[data-day][tabindex="0"]'), (d) => d.dataset.day);
        expect(reached()).toEqual(['2026-12-30']);
        day(element, '2026-12-30').focus();
        key(document.activeElement as HTMLElement, 'ArrowRight');
        key(document.activeElement as HTMLElement, 'ArrowDown');
        expect([month(element), reached(), (document.activeElement as HTMLElement).dataset.day]).toEqual(['January 2027', ['2027-01-07'], '2027-01-07']);
        key(document.activeElement as HTMLElement, 'PageUp');
        expect((document.activeElement as HTMLElement).dataset.day).toBe('2026-12-07');
    });

    test('a month on from the 31st is the last day there is', () => {
        const { element } = placed({ value: '2027-01-31T10:00' });
        day(element, '2027-01-31').focus();
        key(document.activeElement as HTMLElement, 'PageDown');
        expect((document.activeElement as HTMLElement).dataset.day).toBe('2027-02-28');
    });
});

describe('Jenny: a moment somewhere', () => {
    test('a zone is said beside the time, and kept in what is said back', () => {
        const { element, told } = placed({ value: '2026-12-30T14:30:00Z' });
        expect(input(element, 'time').labels![0]!.textContent).toBe('Time (UTC)');
        type(input(element, 'time'), '15:00');
        expect(told).toEqual(['2026-12-30T15:00:00Z']);
        document.body.replaceChildren();
        const east = placed({ value: '2026-12-30T14:30+02:00' });
        expect(input(east.element, 'time').labels![0]!.textContent).toBe('Time (+02:00)');
        day(east.element, '2026-12-25').click();
        expect(east.told).toEqual(['2026-12-25T14:30:00+02:00']);
    });

    test('empty, it is in the zone of its ends', () => {
        const { element } = placed({ value: '', min: '2026-12-01T00:00:00Z' });
        expect(input(element, 'time').labels![0]!.textContent).toBe('Time (UTC)');
    });
});

describe('Jenny: a host that knows better', () => {
    test('sets it, with nothing told back, and empties it', () => {
        const { element, set, value, told } = placed();
        set('2027-03-28T07:45');
        expect([value(), month(element), input(element, 'time').value]).toEqual(['2027-03-28T07:45', 'March 2027', '07:45']);
        set('');
        expect([value(), input(element, 'day').value, told]).toEqual(['', '', []]);
        expect(() => set('soon')).toThrow(TypeError);
    });
});

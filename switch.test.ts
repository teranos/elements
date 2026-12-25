// 「[Sonnet 5.5] Switch: two ends written on it, the lit one in effect. Not a form: an element draws with it, as with a table.」
// 「[Sonnet 5.5] Personas: Tim (both ends, the lit one in effect, a press flips it), Spike (a press while one is in flight, a refusal said beside it,」
// 「[Sonnet 5.5] misuse, the host says it flipped), Jenny (one switch through every press, and a list of them told apart).」

import { describe, test, expect, beforeEach } from 'bun:test';
import { switchFrom, SWITCH_HEIGHT, type Switch } from './switch';
import { AX, HELD } from './forms/press';
import { GAPS } from './gap';


/** WCAG relative luminance of #rrggbb. */
const luminance = (hex: string): number => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
};
/** happy-dom says a colour as it was set, JSDOM as rgb(): both come back as #rrggbb. */
const hexOf = (css: string): string => {
    const rgb = css.match(/(\d+),\s*(\d+),\s*(\d+)/);
    if (rgb) return '#' + [1, 2, 3].map((i) => Number(rgb[i]).toString(16).padStart(2, '0')).join('');
    return css.length === 4 ? '#' + [...css.slice(1)].map((c) => c + c).join('') : css;
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const ends = (node: HTMLElement) => Array.from(node.querySelectorAll<HTMLElement>('[data-switch-end]'));
const lit = (node: HTMLElement) => ends(node).filter((end) => end.dataset.on === 'true').map((end) => end.textContent);
const said = (node: HTMLElement) => node.parentElement?.querySelector<HTMLElement>('[data-switch-said]') ?? null;

/** A switch in a row of its own, so what is said beside it has somewhere to be. */
const place = (s: Partial<Switch> = {}) => {
    const handle = switchFrom({ id: 'from-garden', label: 'garden spends the system’s GitHub', on: 'System’s', off: 'Its own', value: true, does: () => {}, ...s });
    const row = document.createElement('div');
    row.appendChild(handle.element);
    document.body.appendChild(row);
    return handle;
};

beforeEach(() => {
    document.body.innerHTML = '';
});

describe('Tim: both ends are written, the lit one is in effect', () => {
    test('a switch is one button with both ends written on it, on first', () => {
        const { element } = place();
        expect(element.tagName).toBe('BUTTON');
        expect(element.dataset.switch).toBe('from-garden');
        expect(ends(element).map((end) => end.textContent)).toEqual(['System’s', 'Its own']);
    });

    test('what is in effect is lit, and the other is not', () => {
        expect(lit(place({ value: true }).element)).toEqual(['System’s']);
        document.body.innerHTML = '';
        expect(lit(place({ value: false }).element)).toEqual(['Its own']);
    });

    test('it says what it is for a screen reader, and which end is in effect, without the words doing it', () => {
        const { element } = place();
        expect(element.getAttribute('role')).toBe('switch');
        expect(element.getAttribute('aria-label')).toBe('garden spends the system’s GitHub');
        expect(element.getAttribute('aria-checked')).toBe('true');
    });

    test('a press says what it would become, and when it is done the other end is lit', async () => {
        const asked: boolean[] = [];
        const { element } = place({ does: (next) => { asked.push(next); } });
        element.click();
        await settle();
        expect(asked).toEqual([false]);
        expect(lit(element)).toEqual(['Its own']);
        expect(element.getAttribute('aria-checked')).toBe('false');
        element.click();
        await settle();
        expect(asked).toEqual([false, true]);
        expect(lit(element)).toEqual(['System’s']);
    });

    test('it is part of its element: no id, no form of its own, and a press on it does not drag what it stands in', () => {
        const { element } = place();
        expect(element.hasAttribute('data-element-id')).toBe(false);
        expect(element.hasAttribute('data-form')).toBe(false);
        expect(element.hasAttribute('data-prevent-drag')).toBe(true);
    });
});

describe('Spike: a press in flight, a refusal, misuse', () => {
    test('while one press is in flight another does nothing, and it says it is busy', async () => {
        let finish = () => {};
        let did = 0;
        const { element } = place({ does: () => new Promise<void>((resolve) => { did++; finish = resolve; }) });
        element.click();
        expect(element.getAttribute('aria-busy')).toBe('true');
        element.click();
        expect(did).toBe(1);
        finish();
        await settle();
        expect(element.getAttribute('aria-busy')).toBe('false');
        expect(lit(element)).toEqual(['Its own']);
    });

    test('it is never disabled: a disabled button takes no focus and says nothing of why', async () => {
        const { element } = place({ does: () => new Promise<void>(() => {}) });
        element.click();
        expect(element.hasAttribute('disabled')).toBe(false);
        expect(element.getAttribute('aria-disabled')).toBe('true');
    });

    test('a refusal is said beside the switch, the end in effect stays lit, and the next press clears it', async () => {
        let refuse = true;
        const { element } = place({ does: () => { if (refuse) throw new Error('the node refused: no GitHub of its own yet'); } });
        element.click();
        await settle();
        expect(lit(element)).toEqual(['System’s']);
        expect(said(element)?.textContent).toBe('the node refused: no GitHub of its own yet');
        expect(said(element)?.getAttribute('role')).toBe('alert');
        expect(element.contains(said(element))).toBe(false);
        refuse = false;
        element.click();
        await settle();
        expect(said(element)).toBeNull();
        expect(lit(element)).toEqual(['Its own']);
    });

    test('a refusal that is not an Error is said as it is', async () => {
        const { element } = place({ does: () => Promise.reject('no') });
        element.click();
        await settle();
        expect(said(element)?.textContent).toBe('no');
    });

    test('what has no name, no label, no ends or nothing to do is stopped, not drawn', () => {
        const ok = { id: 'a', label: 'a', on: 'x', off: 'y', value: true, does: () => {} };
        expect(() => switchFrom({ ...ok, id: '' })).toThrow(TypeError);
        expect(() => switchFrom({ ...ok, label: '' })).toThrow(TypeError);
        expect(() => switchFrom({ ...ok, on: '' })).toThrow(TypeError);
        expect(() => switchFrom({ ...ok, off: '' })).toThrow(TypeError);
        expect(() => switchFrom({ ...ok, on: 'same', off: 'same' })).toThrow(TypeError);
        expect(() => switchFrom({ ...ok, does: undefined as unknown as () => void })).toThrow(TypeError);
        expect(() => switchFrom({ ...ok, value: 'yes' as unknown as boolean })).toThrow(TypeError);
        expect(() => switchFrom({ ...ok, sparkle: true } as unknown as Switch)).toThrow(/sparkle/);
    });

    test('the host says it flipped: the ends follow, and nothing is asked of it', () => {
        let asked = 0;
        const handle = place({ does: () => { asked++; } });
        handle.set(false);
        expect(lit(handle.element)).toEqual(['Its own']);
        expect(handle.element.getAttribute('aria-checked')).toBe('false');
        expect(asked).toBe(0);
    });

    test('the host says it flipped while a press is in flight: what the host knows is what stays', async () => {
        let finish = () => {};
        const handle = place({ does: () => new Promise<void>((resolve) => { finish = resolve; }) });
        handle.element.click();
        // 「[Sonnet 5.5] The press proposes false: the host's true is what differs, so removing the guard fails this.」
        handle.set(true);
        finish();
        await settle();
        expect(lit(handle.element)).toEqual(['System’s']);
        expect(handle.element.getAttribute('aria-checked')).toBe('true');
    });
});

describe('Jenny: the package dresses it, and a list of them is a list', () => {
    test('its text is the package\'s smallest size and its ends touch: nothing a host writes sizes or spaces it', () => {
        const { element } = place();
        for (const end of ends(element)) {
            expect(end.dataset.textSize).toBe('xs');
        }
        const track = element.querySelector<HTMLElement>('[data-switch-track]')!;
        expect(track.dataset.gap).toBe('none');
        expect(track.style.getPropertyValue('gap')).toBe(`${GAPS.none}px`);
    });

    test('its text follows the package\'s xs, the person\'s text size and the Compact least included, not a fixed 10px', () => {
        for (const end of ends(place().element)) {
            expect(end.style.getPropertyValue('font-size')).toBe('var(--font-size-xs)');
        }
    });

    test('a refusal is red on a ground it reads on, whatever surface the switch stands on', async () => {
        const { element } = place({ does: () => { throw new Error('refused'); } });
        element.click();
        await settle();
        const line = said(element)!;
        const ink = hexOf(line.style.getPropertyValue('color'));
        const ground = hexOf(line.style.getPropertyValue('background-color'));
        expect(ground).toBe('#000000');
        expect(contrast(ink, ground)).toBeGreaterThanOrEqual(4.5);
    });

    test('while it is busy both ends stay as readable as at rest: nothing is faded, aria-busy says it waits', () => {
        const { element } = place({ does: () => new Promise<void>(() => {}) });
        const rest = ends(element).map((end) => end.style.getPropertyValue('color'));
        element.click();
        expect(element.getAttribute('aria-busy')).toBe('true');
        expect(element.style.getPropertyValue('opacity')).toBe('');
        expect(ends(element).map((end) => end.style.getPropertyValue('color'))).toEqual(rest);
    });

    test('it is as tall as a finger needs, whatever the ends say', () => {
        expect(SWITCH_HEIGHT).toBe(44);
        expect(place().element.style.getPropertyValue('min-height')).toBe(`${SWITCH_HEIGHT}px`);
    });

    // "you also take into consideration my complaints I had about it, about the color."
    test('the lit end is the words\' own colour and the other end is held back, on the ax element\'s ground', () => {
        const { element } = place({ value: true });
        const [first, second] = ends(element);
        expect(element.style.getPropertyValue('color')).toBe('inherit');
        expect(first!.style.getPropertyValue('background-color')).toBe('currentcolor');
        // 「[Opus 5.6] The end's own colour is what lights it, so what is written on it has one of its own.」
        expect(first!.style.getPropertyValue('color')).toBe('inherit');
        expect((first!.firstElementChild as HTMLElement).style.getPropertyValue('color')).toMatch(/#000|rgb\(0, 0, 0\)/);
        expect(second!.style.getPropertyValue('background-color')).toBe('transparent');
        expect(second!.style.getPropertyValue('color')).toMatch(new RegExp(`${HELD}|153, 153, 153`));
        const track = place().element.querySelector<HTMLElement>('[data-switch-track]')!;
        expect(track.style.getPropertyValue('background-color')).toContain('25, 25, 30');
        expect(AX.ground).toContain('25, 25, 30');
    });

    test('a list of switches is told apart by name, each flipping alone', async () => {
        const asked: string[] = [];
        const names = ['garden', 'market', 'harbour'];
        const handles = names.map((name) => switchFrom({
            id: `from-${name}`, label: `${name} spends the system’s GitHub`, on: 'System’s', off: 'Its own', value: true,
            does: (next) => { asked.push(`${name}:${next}`); },
        }));
        for (const { element } of handles) document.body.appendChild(element);
        handles[1]!.element.click();
        await settle();
        expect(asked).toEqual(['market:false']);
        expect(handles.map((h) => lit(h.element)[0])).toEqual(['System’s', 'Its own', 'System’s']);
        expect(document.querySelectorAll('[data-switch="from-market"]').length).toBe(1);
    });

    test('through every press it is the one button it was: the same node, its ends drawn once', async () => {
        const { element } = place();
        const before = ends(element);
        element.click();
        await settle();
        element.click();
        await settle();
        expect(ends(element)).toEqual(before);
        expect(document.querySelectorAll('[data-switch]').length).toBe(1);
    });
});

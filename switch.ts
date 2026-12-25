// 「[Sonnet 5.5] Switch: two ends written on it, the lit one in effect. Not a form: it is never an element and never becomes one.」
// 「[Sonnet 5.5] An element draws with it, as with a table; what the two ends mean, and what a press on it does, are the host's.」

import { preventDrag } from './canvas/drag';
import { gapAt } from './gap';
import { sizeText } from './text';
import { AX, HELD, MEANS } from './forms/press';

// 「[Sonnet 5.5] A button pretending to be a toggle: its label said what it would do and the press flipped it, so what was in」
// 「[Sonnet 5.5] effect was never written anywhere. A switch has both ends on it, and the lit one is the one in effect.」

/** px: as tall as a finger needs, as a press is. The drawn track is smaller; the press is not. */
export const SWITCH_HEIGHT = 44;

export interface Switch {
    /** Its name: data-switch, and what a failure beside it is said for. */
    id: string;
    /** What it is for, read out: "garden spends the system’s GitHub". The ends are not enough alone. */
    label: string;
    /** The end written first, lit while the value is true. */
    on: string;
    /** The end written second, lit while the value is false. */
    off: string;
    /** Which end is in effect. */
    value: boolean;
    /** What a press does, told what it would become. A throw is said beside the switch, and the end in effect stays lit. */
    does: (next: boolean) => void | Promise<void>;
}

export interface SwitchHandle {
    element: HTMLButtonElement;
    /** The host says which end is in effect: the ends follow, and nothing is asked of it. */
    set(value: boolean): void;
}

const KEYS = new Set(['id', 'label', 'on', 'off', 'value', 'does']);

/** What a caller with no types is stopped on, where the compiler stops a typed one. */
function refuse(sw: Switch): void {
    const said = sw as unknown as Record<string, unknown>;
    const unknown = Object.keys(said).filter((key) => !KEYS.has(key));
    if (unknown.length) throw new TypeError(`a switch has no ${unknown.join(', ')}; it says ${[...KEYS].join(', ')}`);
    if (typeof said.id !== 'string' || !said.id) throw new TypeError('a switch has a name: its id');
    if (typeof said.label !== 'string' || !said.label) throw new TypeError(`switch ${said.id} is for nothing: it has no label`);
    if (typeof said.on !== 'string' || !said.on) throw new TypeError(`switch ${said.id} has an end that says nothing: on`);
    if (typeof said.off !== 'string' || !said.off) throw new TypeError(`switch ${said.id} has an end that says nothing: off`);
    if (said.on === said.off) throw new TypeError(`switch ${said.id} has two ends that say the same: ${said.on}`);
    if (typeof said.value !== 'boolean') throw new TypeError(`switch ${said.id}: which end is in effect is true or false`);
    if (typeof said.does !== 'function') throw new TypeError(`switch ${said.id} does nothing`);
}

// 「[Sonnet 5.5] Written important on the node itself, as a press is: no stylesheet says otherwise.」
function pin(node: HTMLElement, styles: Record<string, string>): void {
    for (const [name, value] of Object.entries(styles)) node.style.setProperty(name, value, 'important');
}

const stillness = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A switch, to put where a toggle goes. */
export function switchFrom(sw: Switch): SwitchHandle {
    refuse(sw);

    const element = document.createElement('button');
    element.type = 'button';
    // 「[Sonnet 5.5] No form of its own: setForm would hold its text as an element's, and a switch is part of one.」
    element.dataset.switch = sw.id;
    element.setAttribute('role', 'switch');
    element.setAttribute('aria-label', sw.label);
    pin(element, {
        display: 'inline-flex',
        'align-items': 'center',
        'min-height': `${SWITCH_HEIGHT}px`,
        padding: '0',
        'border-width': '0',
        'border-style': 'none',
        'background-color': 'transparent',
        // 「[Opus 5.6] The colour of the words around it, which a browser gives no button by itself.」
        color: 'inherit',
        'font-family': 'var(--font-mono, monospace)',
        'font-weight': 'normal',
        cursor: 'pointer',
        'touch-action': 'manipulation',
    });
    preventDrag(element);

    // 「[Sonnet 5.5] The track is what is drawn; the button around it is what a finger finds.」
    const track = document.createElement('span');
    track.dataset.switchTrack = '';
    gapAt(track, 'none');
    pin(track, {
        display: 'inline-flex',
        padding: '2px',
        border: `1px solid ${AX.frame}`,
        'border-radius': '9999px',
        'background-color': AX.ground,
    });

    const make = (text: string): HTMLSpanElement => {
        const end = document.createElement('span');
        end.dataset.switchEnd = '';
        // 「[Opus 5.6] Its words are in a span of their own: the end is lit in its own colour, and they are written over that.」
        const words = document.createElement('span');
        words.textContent = text;
        end.append(words);
        sizeText(end, 'xs');
        // 「[Sonnet 5.5] Outside any element no rule of the package's sizes text, so an end says its size itself too: by the」
        // 「[Sonnet 5.5] page's own variable, which follows the person's text size and the Compact least, and not by 10px.」
        pin(end, {
            'font-size': 'var(--font-size-xs)',
            padding: '4px 10px',
            'border-radius': '9999px',
            transition: stillness() ? 'none' : 'background-color 160ms ease, color 160ms ease',
        });
        return end;
    };
    const first = make(sw.on);
    const second = make(sw.off);
    track.append(first, second);
    element.appendChild(track);

    let value = sw.value;
    let busy = false;
    let said: HTMLElement | null = null;
    // 「[Sonnet 5.5] Said by the host while a press was in flight: what the host knows outranks what the press was told.」
    let toldDuring = false;

    const show = () => {
        element.setAttribute('aria-checked', String(value));
        element.setAttribute('aria-busy', String(busy));
        // 「[Sonnet 5.5] Never disabled: a disabled button takes no focus, and says nothing of why.」
        element.setAttribute('aria-disabled', String(busy));
        // 「[Sonnet 5.5] Nothing is faded while it waits: a faded end reads below 4.5 to 1. aria-busy says it waits.」
        for (const [end, lit] of [[first, value], [second, !value]] as const) {
            end.dataset.on = String(lit);
            pin(end, {
                'background-color': lit ? 'currentcolor' : 'transparent',
                color: lit ? 'inherit' : HELD,
            });
            pin(end.firstElementChild as HTMLElement, { color: lit ? '#000' : 'inherit' });
        }
    };

    // 「[Sonnet 5.5] Beside the switch, never in it: what failed never changes the switch's size.」
    const say = (err: unknown) => {
        said = document.createElement('div');
        said.textContent = err instanceof Error ? err.message : String(err);
        said.dataset.switchSaid = sw.id;
        said.setAttribute('role', 'alert');
        sizeText(said, 'sm');
        // 「[Sonnet 5.5] Red reads 4.5 to 1 on black (forms/means-contrast.test.ts) and not on every surface a switch stands on, so」
        // 「[Sonnet 5.5] the refusal brings the black it reads on.」
        pin(said, {
            'font-family': 'var(--font-mono, monospace)',
            color: MEANS.no,
            'background-color': '#000000',
            padding: '2px 6px',
            'border-radius': '4px',
            'user-select': 'text',
        });
        element.after(said);
    };

    const pressed = async () => {
        if (busy) return;
        said?.remove();
        said = null;
        busy = true;
        toldDuring = false;
        show();
        const next = !value;
        try {
            await sw.does(next);
            if (!toldDuring) value = next;
        } catch (err) {
            say(err);
        } finally {
            busy = false;
            show();
        }
    };

    element.addEventListener('click', () => { void pressed(); });

    show();
    return {
        element,
        set: (v) => {
            if (typeof v !== 'boolean') throw new TypeError(`switch ${sw.id}: which end is in effect is true or false`);
            value = v;
            toldDuring = busy;
            show();
        },
    };
}

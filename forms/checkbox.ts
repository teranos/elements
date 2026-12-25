// 「[Opus 5.6] Checkbox: a box to tick, the browser's own, and its words after it.」

// "That's a toggle, not a checkbox"
// "Why can't boring components be their components that they are?"

import { preventDrag } from '../canvas/drag';
import { gapAt } from '../gap';
import { AX } from './ax';

export interface Checkbox {
    /** Its name: data-checkbox. */
    id: string;
    /** What a tick says yes to, shown after the box. */
    label: string;
    /** Whether it is ticked. Default: not. */
    value?: boolean;
}

export interface CheckboxHandle {
    /** The box and its words, to put where a checkbox goes. */
    element: HTMLElement;
    /** The browser's own: `checked`, and `change` when a person ticks it. */
    input: HTMLInputElement;
    /** The host ticks or unticks it. */
    set(value: boolean): void;
    /** What it says, from now on. */
    retitle(label: string): void;
}

const KEYS = new Set(['id', 'label', 'value']);

/** What a caller with no types is stopped on, where the compiler stops a typed one. */
function refuse(checkbox: Checkbox): void {
    const said = checkbox as unknown as Record<string, unknown>;
    const unknown = Object.keys(said).filter((key) => !KEYS.has(key));
    if (unknown.length) throw new TypeError(`a checkbox has no ${unknown.join(', ')}; it says ${[...KEYS].join(', ')}`);
    if (typeof said.id !== 'string' || !said.id) throw new TypeError('a checkbox has a name: its id');
    if (typeof said.label !== 'string' || !said.label) throw new TypeError(`checkbox ${said.id} says nothing: it has no label`);
    if (said.value !== undefined && typeof said.value !== 'boolean') throw new TypeError(`checkbox ${said.id} is ticked or not: its value is true or false`);
}

const TICK = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M3 8.5l3.5 3.5L13 4.5" fill="none" stroke="#000" stroke-width="2.5"/></svg>')}")`;

// 「[Opus 5.6] Written important on the node itself: no stylesheet, layered or not, says otherwise.」
function pin(node: HTMLElement, styles: Record<string, string>): void {
    for (const [name, value] of Object.entries(styles)) node.style.setProperty(name, value, 'important');
}

/** A checkbox, to put where a box to tick goes. */
export function checkboxFrom(checkbox: Checkbox): CheckboxHandle {
    refuse(checkbox);

    const input = document.createElement('input');
    input.type = 'checkbox';
    // 「[Opus 5.6] A field's frame and ground (forms/field.ts); ticked, the words' own colour with the tick on it.」
    pin(input, {
        // 「[Opus 5.6] The colour of the words it stands beside, which a browser gives no field by itself.」
        color: 'inherit', appearance: 'none', '-webkit-appearance': 'none', 'box-sizing': 'border-box', flex: '0 0 auto',
        width: '22px', height: '22px', margin: '0', cursor: 'pointer',
        'border-width': '2px', 'border-style': 'solid', 'border-radius': '2px',
        'background-position': 'center', 'background-repeat': 'no-repeat', 'background-size': '16px 16px',
    });
    const show = () => pin(input, {
        'background-color': input.checked ? 'currentcolor' : AX.ground,
        'border-color': input.checked ? 'currentcolor' : AX.frame,
        'background-image': input.checked ? TICK : 'none',
    });
    input.addEventListener('change', show);

    const words = document.createElement('span');

    // 「[Opus 5.6] A label, so its words are pressed as the box is, the row of them as tall as a finger.」
    const element = document.createElement('label');
    element.dataset.checkbox = checkbox.id;
    pin(element, { display: 'flex', 'align-items': 'center', 'min-height': '44px', cursor: 'pointer' });
    gapAt(element, 'sm');
    preventDrag(element);
    element.append(input, words);

    const set = (value: boolean) => { input.checked = value; show(); };
    const retitle = (label: string) => { words.textContent = label; };
    set(checkbox.value ?? false);
    retitle(checkbox.label);
    return { element, input, set, retitle };
}

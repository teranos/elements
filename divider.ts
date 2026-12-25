// 「[Opus 5.6] Divider: a line between two things.」

// "Why can't the divider be a divider?"
// "I want the basic thing."

import { AX } from './forms/ax';

export interface Divider {
    /** Lying between things stacked, or standing between things side by side. Default: lying. */
    axis?: 'horizontal' | 'vertical';
}

/** A divider, to put between two things. The room around it is the gap of what holds it (gap.ts). */
export function dividerFrom(divider: Divider = {}): HTMLHRElement {
    const unknown = Object.keys(divider).filter((key) => key !== 'axis');
    if (unknown.length) throw new TypeError(`a divider has no ${unknown.join(', ')}; it says axis`);
    const axis = divider.axis ?? 'horizontal';
    if (axis !== 'horizontal' && axis !== 'vertical') throw new TypeError(`a divider is horizontal or vertical, not ${String(axis)}`);

    const line = document.createElement('hr');
    line.dataset.divider = axis;
    line.setAttribute('aria-orientation', axis);
    // 「[Opus 5.6] Written important on the node itself: no stylesheet, layered or not, says otherwise.」
    const pin = (name: string, value: string) => line.style.setProperty(name, value, 'important');
    pin('box-sizing', 'border-box');
    pin('margin', '0');
    pin('padding', '0');
    pin('flex', '0 0 auto');
    pin('border-width', '0');
    pin('border-style', 'solid');
    pin('border-color', AX.frame);
    if (axis === 'horizontal') {
        pin('width', '100%');
        pin('height', '1px');
        pin('border-top-width', '1px');
    } else {
        // 「[Opus 5.6] As tall as what it stands between, however that is aligned; a line of text tall where nothing says.」
        pin('width', '1px');
        pin('height', 'auto');
        pin('min-height', '1em');
        pin('align-self', 'stretch');
        pin('border-left-width', '1px');
    }
    return line;
}

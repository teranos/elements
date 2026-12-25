// "Going deeper is going right. Coming out of it is swiping left to right."
// 「[Opus 5.6] A level gone into, inside an element: it comes in from the right over what was there, and the way out takes it away again.」

import { glideFrom } from './glide';
import { wayOut } from './way-out';

/** ms: in, and out. */
export const LEVEL_MS = 280;

export interface Level {
    element: HTMLElement;
    /** Out of it, as the swipe does. */
    out(): Promise<void>;
}

/** Goes into `node`, inside `into`. What was there steps aside to the left and is there when the level is gone. */
export function deeper(into: HTMLElement, node: HTMLElement, { onOut, ms = LEVEL_MS }: { onOut?: () => void; ms?: number } = {}): Level {
    const above = Array.from(into.children) as HTMLElement[];
    const element = document.createElement('div');
    element.dataset.level = '';
    Object.assign(element.style, { position: 'absolute', inset: '0', overflow: 'auto', overscrollBehavior: 'contain' });
    element.append(node);
    into.append(element);
    into.scrollTop = 0;
    const was = above.map((one) => one.style.visibility);

    const glide = glideFrom(0, (part) => {
        element.style.transform = part === 1 ? '' : `translateX(${100 - 100 * part}%)`;
        above.forEach((one, i) => {
            one.style.transform = part === 0 ? '' : `translateX(${-into.clientWidth * part}px)`;
            one.style.visibility = part === 1 ? 'hidden' : was[i]!;
        });
    });
    let gone = false;
    const out = async (): Promise<void> => {
        if (gone) return;
        gone = true;
        off();
        if (!await glide.to(0, ms)) return;
        element.remove();
        onOut?.();
    };
    const off = wayOut({
        element,
        follow: (px) => glide.at(1 - px / (into.clientWidth || window.innerWidth)),
        stay: () => { void glide.to(1, ms); },
        out: () => { void out(); },
        reach: () => into.clientWidth || window.innerWidth,
    });
    void glide.to(1, ms);
    return { element, out };
}

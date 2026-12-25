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

const inside = new WeakMap<HTMLElement, { level: Level; drop: () => void }[]>();

/** The deepest level there is in `into`. */
export function deepest(into: HTMLElement): Level | undefined {
    const levels = inside.get(into) ?? [];
    return levels[levels.length - 1]?.level;
}

/** Out of every level in `into` at once, with nothing moving: `into` itself is going. */
export function outOfAll(into: HTMLElement): void {
    for (const one of [...(inside.get(into) ?? [])].reverse()) one.drop();
}

/** Goes into `node`, inside `into`. What was there steps aside to the left and is there when the level is gone. */
export function deeper(into: HTMLElement, node: HTMLElement, { onOut, ms = LEVEL_MS }: { onOut?: () => void; ms?: number } = {}): Level {
    const levels = inside.get(into) ?? [];
    inside.set(into, levels);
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
    const leave = () => {
        gone = true;
        off();
        const at = levels.findIndex((one) => one.level === level);
        if (at >= 0) levels.splice(at, 1);
    };
    const away = () => { element.remove(); onOut?.(); };
    const out = async (): Promise<void> => {
        if (gone) return;
        leave();
        if (await glide.to(0, ms)) away();
    };
    const drop = () => { if (gone) return; leave(); glide.at(0); away(); };
    const level: Level = { element, out };
    const off = wayOut({
        element,
        follow: (px) => glide.at(1 - px / (into.clientWidth || window.innerWidth)),
        stay: () => { void glide.to(1, ms); },
        out: () => { void out(); },
        reach: () => into.clientWidth || window.innerWidth,
    });
    levels.push({ level, drop });
    void glide.to(1, ms);
    return level;
}

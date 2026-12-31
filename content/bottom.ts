// "it will be a private repo, it's own thing."
// 「[Opus 5.6] Who holds the bottom of an element. teranos/agentic-chat does, from outside this package, once it says so; until」
// 「[Opus 5.6] then the package holds its own chat field there (content/say.ts). One holds it, never two: each would pin the field.」

import { holdSay } from './say';

/** 「[Opus 5.6] Handed an element each time its content is drawn: the same element again when it opens again.」 */
export type HoldBottom = (element: HTMLElement) => void;

let holder: HoldBottom | null = null;

/** 「[Opus 5.6] Holds the bottom of every element drawn from now on. What it returns lets go.」 */
export function holdBottomWith(hold: HoldBottom): () => void {
    if (holder) throw new Error('the bottom of an element is held already: let go of it first');
    const mine: HoldBottom = (element) => hold(element);
    holder = mine;
    return () => { if (holder === mine) holder = null; };
}

/** 「[Opus 5.6] The bottom of this element, held by whoever holds it (content/render.ts).」 */
export function holdBottom(element: HTMLElement): void {
    (holder ?? holdSay)(element);
}

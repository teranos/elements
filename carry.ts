// "It's like the content of the card isn't part of the transition, which is not nice."
// 「[Opus 5.6] What stands in an element goes along when the element changes size: each thing in it, from the place and size it had to the」
// 「[Opus 5.6] ones it gets. The same nodes, moved; nothing is drawn twice and nothing fades. Where they stand in either is the host's CSS.」

type Piece = HTMLElement | SVGElement;
/** `ox`, `oy`: where in its own box the letters begin. */
interface Spot { x: number; y: number; ox: number; oy: number; wide: number; high: number; letters: number }

const inline = (node: Element): boolean => window.getComputedStyle(node).display.startsWith('inline');
const speaks = (node: Element): boolean => Array.from(node.childNodes).some((n) => n.nodeType === 3 && !!n.textContent!.trim());

/** 「[Opus 5.6] What moves by itself: a picture, or a text with all that is inline in it. A box around those only holds them.」 */
function pieces(of: Element): Piece[] {
    return (Array.from(of.children) as Piece[]).flatMap((node) => {
        const whole = node.localName === 'svg' || !node.children.length || speaks(node) || Array.from(node.children).every((c) => c.localName !== 'svg' && inline(c));
        return whole ? [node] : pieces(node);
    });
}

function spot(piece: Piece, within: DOMRect): Spot {
    const own = piece.getBoundingClientRect();
    let box = own;
    const text = piece.localName !== 'svg' && !!piece.textContent!.trim();
    if (text) {
        // 「[Opus 5.6] A text is where its letters are, not where its box is: a box is as wide as the element.」
        const range = document.createRange();
        range.selectNodeContents(piece);
        const letters = range.getBoundingClientRect?.();
        if (letters?.width) box = letters;
    }
    return { x: box.left - within.left, y: box.top - within.top, ox: box.left - own.left, oy: box.top - own.top, wide: box.width, high: box.height, letters: text ? parseFloat(window.getComputedStyle(piece).fontSize) || 0 : 0 };
}

export interface Carry {
    /** They stand as the element has them now: remembered as where they come from. */
    from(): void;
    /** They stand as the element has them now: remembered as where they go. */
    to(): void;
    /** 0 where they come from, 1 where they go. */
    at(part: number): void;
    /** Let go of: each where the element has it. */
    done(): void;
}

/** What is in `holder`, carried as `element` changes. */
export function carryFrom(element: HTMLElement, holder: HTMLElement): Carry {
    let list: Piece[] = [];
    let was: Spot[] = [], is: Spot[] = [];
    const clear = () => list.forEach((piece) => { piece.style.transform = ''; piece.style.transformOrigin = ''; });
    const all = () => { const within = element.getBoundingClientRect(); return list.map((piece) => spot(piece, within)); };
    const near = (n: number) => Math.round(n * 1e4) / 1e4;
    return {
        from() { clear(); list = pieces(holder); was = all(); },
        to() { clear(); is = all(); },
        at(part) {
            list.forEach((piece, i) => {
                const a = was[i]!, b = is[i]!;
                // 「[Opus 5.6] Not shown in the one or the other: it is there or it is not.」
                if (part === 1 || !a.high || !b.high) { piece.style.transform = ''; return; }
                const back = 1 - part;
                const size = (from: number, to: number) => (to ? near(1 + (from / to - 1) * back) : 1);
                // 「[Opus 5.6] A text keeps its shape: as much larger as its letters are.」
                const [sx, sy] = b.letters ? [size(a.letters, b.letters), size(a.letters, b.letters)] : [size(a.wide, b.wide), size(a.high, b.high)];
                piece.style.transformOrigin = `${near(b.ox)}px ${near(b.oy)}px`;
                piece.style.transform = `translate(${near((a.x - b.x) * back)}px, ${near((a.y - b.y) * back)}px) scale(${sx}, ${sy})`;
            });
        },
        done() { clear(); },
    };
}

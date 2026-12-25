// 「[Opus 5.6] A way between two states that a finger can hold anywhere along it: 0 is the one, 1 is the other.」

const stillness = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** 「[Opus 5.6] The curve of a morph (morph-transaction.ts), near enough: out quickly, in softly.」 */
const ease = (t: number): number => 1 - (1 - t) ** 3;

export interface Glide {
    /** Puts it there now, as a finger does. What was under way is let go. */
    at(part: number): void;
    /** From where it is to `part`. Resolves true when it got there, false when something else took over. */
    to(part: number, ms: number): Promise<boolean>;
    readonly part: number;
}

export function glideFrom(start: number, draw: (part: number) => void): Glide {
    let part = start;
    let turn = 0;
    const put = (next: number) => { part = Math.min(1, Math.max(0, next)); draw(part); };
    return {
        get part() { return part; },
        at(next) { turn++; put(next); },
        to(next, ms) {
            const mine = ++turn;
            const from = part;
            const began = performance.now();
            // 「[Opus 5.6] A way half gone takes half the time.」
            const takes = ms * Math.abs(next - from);
            return new Promise((resolve) => {
                const step = () => {
                    if (mine !== turn) { resolve(false); return; }
                    const t = stillness() || takes <= 0 ? 1 : Math.min(1, (performance.now() - began) / takes);
                    put(from + (next - from) * ease(t));
                    if (t < 1) window.requestAnimationFrame(step); else resolve(true);
                };
                step();
            });
        },
    };
}

// "you see a line, and how much you used is red, and what's available is green, and the burn rate and date is like that section that you will be using is orange"
// "it's more like you cashed in green, it's not like there is red, but there is blue which is the prediction. and Purple being cashed in."

/** 「[Opus 5.6] What is used of what there is, how fast, and when it begins again (Unix seconds): as the catalog's Usage says it.」 */
export interface PhoneLine {
    took: number;
    of: number;
    perDay: number;
    until: number;
}

/** 「[Opus 5.6] What using it means: spent, running out is bad; cashed in, what is left over is lost.」 */
export type LineMeans = 'spent' | 'cashed-in';

const TOOK: Readonly<Record<LineMeans, readonly [string, string]>> = {
    'spent': ['var(--elements-usage-took,#fff)', 'var(--elements-usage-will,#ffffff99)'],
    'cashed-in': ['var(--elements-usage-cashed,#fff)', 'var(--elements-usage-to-cash,#ffffff99)'],
};
const LEFT = 'var(--elements-usage-left,#ffffff4d)';

/** 「[Opus 5.6] One line: what is used, what will be at this rate before it begins again, and what is left.」 */
export function usageLine({ took, of, perDay, until }: PhoneLine, means: LineMeans, now: number = Date.now() / 1000): string {
    const [is, next] = TOOK[means];
    const days = Math.max(0, (until - now) / 86400) || 0;
    const share = (n: number) => of > 0 ? Math.min(1, n / of) : Number(n > 0);
    const at = (n: number) => `${(share(n) * 100).toFixed(2)}%`;
    const used = at(took), will = at(took + perDay * days);
    return `linear-gradient(90deg,${is} ${used},${next} ${used},${next} ${will},${LEFT} ${will})`;
}

// 「[Opus 5.6] What the examples give as a host (examples/colours.css), for a test that reads a colour rather than its name.」

import { readFileSync } from 'fs';
import { join } from 'path';

export const GIVEN: ReadonlyMap<string, string> = new Map(Array.from(
    readFileSync(join(import.meta.dir, 'examples/colours.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(--elements-[a-z0-9-]+):\s*([^;]+);/g),
    (m) => [m[1]!, m[2]!] as const,
));

/** 「[Opus 5.6] A colour asked for by name, as the examples give it; as the package falls back with `given` false.」 */
export function coloured(asked: string, given = true): string {
    const m = asked.match(/^var\((--elements-[a-z0-9-]+),\s*(.+)\)$/);
    if (!m) return asked;
    return (given ? GIVEN.get(m[1]!) : undefined) ?? m[2]!;
}

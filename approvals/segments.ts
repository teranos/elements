/**
 * A strip of segments, one per run of something, fuller as more of them end:
 * not started black, running grey lines moving left, done white, "failed is
 * RED". First made for a PR's checks; anything that runs in parts — a
 * schedule's last runs — can wear it.
 *
 * "I don't want to see any piece of text ui that has lines behind it."
 * Nothing is written over the segments: what the strip is called is its name,
 * said to whoever reads the page aloud, not drawn on it.
 */

import { gapAt } from '../gap';

export type SegmentState = 'waiting' | 'running' | 'done' | 'failed';

/** 「[Opus 5.6] MEANS.no (forms/press.ts), as a literal: a const made of another is undefined in a Bun bundle.」 */
export const FAILED = 'var(--elements-no,#fff)';

/** Paints one segment, or anything drawn the way a segment is, in a state. */
export function paintSegment(el: HTMLElement, state: SegmentState): void {
    ensureStyle();
    el.dataset.state = state;
    el.className = state === 'running' ? 'segment-running' : '';
    // 「[Opus 5.5] Its colour alone: the background shorthand would put a segment's clip back to its border, over its hairline.」
    el.style.backgroundColor = { done: '#fff', failed: FAILED, waiting: '#000', running: '' }[state];
}

export function segmentStrip(text: string, count: number): { strip: HTMLElement; segments: HTMLElement[] } {
    ensureStyle();
    const strip = document.createElement('div');
    strip.style.position = 'relative';
    strip.style.flex = '1';
    strip.style.minHeight = '22px';
    strip.style.display = 'flex';
    strip.style.alignItems = 'center';
    strip.style.justifyContent = 'center';
    const bar = document.createElement('span');
    bar.style.position = 'absolute';
    bar.style.inset = '0';
    bar.style.display = 'flex';
    // 「[Opus 5.5] The segments of one strip touch: twenty checks in a strip 70 wide leave no width to a gap between them. A」
    // 「[Opus 5.5] hairline of the strip's own tells them apart, the colour under it showing through.」
    gapAt(bar, 'none');
    const segments = Array.from({ length: count }, (_, n) => {
        const seg = document.createElement('span');
        seg.style.flex = '1';
        if (n > 0) {
            seg.style.borderLeft = '1px solid transparent';
            seg.style.backgroundClip = 'padding-box';
        }
        bar.appendChild(seg);
        paintSegment(seg, 'waiting');
        return seg;
    });
    if (text) strip.setAttribute('aria-label', text);
    strip.append(bar);
    return { strip, segments };
}

// Grey diagonal lines moving left: a run that is running.
function ensureStyle(): void {
    if (document.getElementById('segment-running-style')) return;
    const style = document.createElement('style');
    style.id = 'segment-running-style';
    style.textContent = `
        .segment-running {
            background-color: #000;
            background-image: linear-gradient(-45deg, rgba(255,255,255,0.23) 25%, transparent 25%, transparent 50%, rgba(255,255,255,0.23) 50%, rgba(255,255,255,0.23) 75%, transparent 75%);
            background-size: 8px 8px;
            animation: segment-running 1.6s linear infinite;
        }
        @keyframes segment-running { to { background-position: -8px 0; } }
        @media (prefers-reduced-motion: reduce) { .segment-running { animation: none; } }
    `;
    document.head.appendChild(style);
}

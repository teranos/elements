// 「[Opus 5.5] Usage specimen — Zirconium, the next element after Yttrium.」
// "Could you, for elements, just like demonstrate in the examples what you're doing?"
// 「[Opus 5.5] Two surfaces as an agent says them, each drawn above the message that drew it:」
// 「[Opus 5.5] - a Usage, naming its Sparklines by id in `children`, as a Roll names its Approvals: Sentry's alert of」
// 「[Opus 5.5]   13 December 2026, as the island's lock screen locks it in;」
// 「[Opus 5.5] - a Sparkline of bars on its own: what Sentry took each day, 11 to 21 December 2026, as Sentry counts it.」
// 「[Opus 5.5] Point at a line or a bar for its moment. Examples only: no agent says these.」

import { canvasPlaced } from '../canvas/placed';
import { declareScroller } from '../content/scroll';
import { surfaceFrom, type SurfaceAction } from '../content/surface';
import { wireLineTooltips } from '../sparkline';
import type { Element } from '../element';
import { gapAt } from '../gap';
import { sizeText } from '../text';
// 「[Opus 5.5] The catalog's own messages, the same files the island draws in the iPhone Simulator.」
import USAGE from '../catalog/v1/examples/usage.json';
import DAYS from '../catalog/v1/examples/days.json';

/** A message as the agent wrote it: a list of plain values on one line. */
const written = (message: unknown) =>
    JSON.stringify(message, null, 2).replace(/\[\s*([^[\]{}]*?)\s*\]/g, (_, items: string) => `[${items.split(/,\s*/).join(', ')}]`);

/** One surface: what it is, what is drawn, and the message that drew it. */
export function shown(what: string, message: unknown, onAction?: (action: SurfaceAction) => void): HTMLElement {
    const part = document.createElement('section');
    part.style.display = 'flex';
    part.style.flexDirection = 'column';
    gapAt(part, 'md');

    const caption = document.createElement('div');
    caption.textContent = what;
    caption.style.color = '#8a8a8e';
    sizeText(caption, 'xs');

    const said = document.createElement('pre');
    said.dataset.usageSaid = '';
    said.style.whiteSpace = 'pre-wrap';
    said.style.color = '#8a8a8e';
    said.style.borderLeft = '1px solid #3a3a3c';
    said.style.paddingLeft = '8px';
    sizeText(said, 'xs');
    said.textContent = written(message);

    part.append(caption, surfaceFrom({ messages: [message], onAction }).element, said);
    return part;
}

export function renderUsageSpecimen(): void {
    const root = document.getElementById('root');
    if (!root) return;

    const area = document.createElement('div');
    area.style.position = 'relative';
    area.style.height = '680px';
    area.dataset.canvasId = 'usage-canvas';
    root.appendChild(area);

    const item: Element = {
        id: 'usage-specimen',
        title: 'Zirconium',
        symbol: 'Zr',
        renderContent: () => document.createElement('div'),
    };

    const { element } = canvasPlaced({
        item,
        className: 'canvas-usage-specimen',
        // 「[Opus 5.5] No wider than the screen: a phone keeps its page.」
        defaults: { x: 16, y: 16, width: Math.min(460, window.innerWidth - 32), height: 640 },
        titleBar: { label: 'Zirconium' },
        logLabel: 'UsageSpecimen',
    });

    const body = document.createElement('div');
    body.className = 'content-area';
    declareScroller(body);
    gapAt(body, 'lg');
    body.append(
        shown('A Usage, holding a Sparkline for each thing that took it', USAGE),
        shown('A Sparkline on its own, as bars', DAYS),
    );

    element.appendChild(body);
    area.appendChild(element);

    wireLineTooltips();
}

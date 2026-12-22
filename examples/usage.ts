// Usage specimen — Zirconium, the next element after Yttrium.
// "Could you, for elements, just like demonstrate in the examples what you're doing?"
// 「[Opus 5.5] What an agent says, and what is drawn of it: the A2UI message below, the surface above. Usage names its」
// 「[Opus 5.5] Sparklines by id in `children`, as a Roll names its Approvals, and each Sparkline is said beside it.」
// 「[Opus 5.5] The numbers are Sentry's alert of 13 December 2026, as the island's lock screen locks it in; an example only.」

import { canvasPlaced } from '../canvas/placed';
import { declareScroller } from '../content/scroll';
import { surfaceFrom, ELEMENTS_CATALOG } from '../content/surface';
import { wireLineTooltips } from '../sparkline';
import type { Element } from '../element';
import { gapAt } from '../gap';
import { sizeText } from '../text';

/** The last 24 hours, oldest first, as the line says them when pointed at. */
const HOURS = Array.from({ length: 24 }, (_, i) => `${String((14 + i) % 24).padStart(2, '0')}:00`);

/** What the agent says: one message, the whole of it. */
const SAID = {
    version: '1.0',
    createSurface: {
        surfaceId: 'usage',
        catalogId: ELEMENTS_CATALOG,
        components: [
            {
                id: 'root', component: 'Usage', name: 'Sentry Usage',
                took: 1064, of: 2000, perDay: 221,
                // 11 January 2027, 00:00 UTC: when Sentry's month starts again.
                until: 1799625600,
                children: ['go', 'app'],
                link: 'sentry-day',
            },
            {
                id: 'go', component: 'Sparkline', name: 'qntx-go', rate: '7.9/h', at: HOURS,
                values: [1, 7, 4, 2, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 2, 1, 1, 1, 3, 3, 1],
            },
            {
                id: 'app', component: 'Sparkline', name: 'qntx-app', rate: '1.3/h', at: HOURS,
                values: [3, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0],
            },
        ],
    },
};

export function renderUsageSpecimen(): void {
    const root = document.getElementById('root');
    if (!root) return;

    const area = document.createElement('div');
    area.style.position = 'relative';
    area.style.height = '560px';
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
        defaults: { x: 16, y: 16, width: 380, height: 520 },
        titleBar: { label: 'Zirconium' },
        logLabel: 'UsageSpecimen',
    });

    const body = document.createElement('div');
    body.className = 'content-area';
    declareScroller(body);
    gapAt(body, 'lg');

    // What is drawn.
    body.appendChild(surfaceFrom({ messages: [SAID] }).element);

    // What was said, as it was said.
    const said = document.createElement('pre');
    said.dataset.usageSaid = '';
    said.style.whiteSpace = 'pre-wrap';
    said.style.margin = '0';
    sizeText(said, 'xs');
    // 「[Opus 5.5] A list of plain values on one line, so the message reads as the agent wrote it.」
    said.textContent = JSON.stringify(SAID, null, 2).replace(/\[\s*([^\[\]{}]*?)\s*\]/g, (_, items: string) => `[${items.split(/,\s*/).join(', ')}]`);
    body.appendChild(said);

    element.appendChild(body);
    area.appendChild(element);

    wireLineTooltips();
}

// 「[Opus 5.5] Usage specimen — Zirconium, the next element after Yttrium.」
// "Could you, for elements, just like demonstrate in the examples what you're doing?"
// 「[Opus 5.5] Two surfaces as an agent says them, each drawn above the message that drew it:」
// 「[Opus 5.5] - a Usage, naming its Sparklines by id in `children`, as a Roll names its Approvals: Sentry's alert of」
// 「[Opus 5.5]   13 December 2026, as the island's lock screen locks it in;」
// 「[Opus 5.5] - a Sparkline of bars on its own: what Sentry took each day, 11 to 21 December 2026, as Sentry counts it.」
// 「[Opus 5.5] Point at a line or a bar for its moment. Examples only: no agent says these.」

import { canvasPlaced } from '../canvas/placed';
import { declareScroller } from '../content/scroll';
import { surfaceFrom, ELEMENTS_CATALOG } from '../content/surface';
import { wireLineTooltips } from '../sparkline';
import type { Element } from '../element';
import { gapAt } from '../gap';
import { sizeText } from '../text';

/** The 24 hours before 13 December 2026, 14:00 UTC, oldest first. */
const HOURS = Array.from({ length: 24 }, (_, i) => `${String((14 + i) % 24).padStart(2, '0')}:00`);

const USAGE = {
    version: '1.0',
    createSurface: {
        surfaceId: 'usage',
        catalogId: ELEMENTS_CATALOG,
        components: [
            {
                id: 'root', component: 'Usage', name: 'Sentry Usage',
                took: 1064, of: 2000, perDay: 221,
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

const DAYS = {
    version: '1.0',
    createSurface: {
        surfaceId: 'days',
        catalogId: ELEMENTS_CATALOG,
        components: [
            {
                id: 'root', component: 'Sparkline', name: 'Sentry a day', rate: '12/day', shape: 'bars',
                at: ['11 Dec', '12 Dec', '13 Dec', '14 Dec', '15 Dec', '16 Dec', '17 Dec', '18 Dec', '19 Dec', '20 Dec', '21 Dec'],
                values: [691, 296, 156, 80, 3, 16, 42, 23, 13, 14, 12],
            },
        ],
    },
};

/** A message as the agent wrote it: a list of plain values on one line. */
const written = (message: unknown) =>
    JSON.stringify(message, null, 2).replace(/\[\s*([^[\]{}]*?)\s*\]/g, (_, items: string) => `[${items.split(/,\s*/).join(', ')}]`);

/** One surface: what it is, what is drawn, and the message that drew it. */
function shown(what: string, message: unknown): HTMLElement {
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

    part.append(caption, surfaceFrom({ messages: [message] }).element, said);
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
        defaults: { x: 16, y: 16, width: 460, height: 640 },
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

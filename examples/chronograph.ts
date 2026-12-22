// 「[Opus 5.5] Chronograph specimen — Niobium, the next element after Zirconium.」
// "Chronograph is like the massive beefed up version of the Sparkline here"
// 「[Opus 5.5] What Sentry took each hour, 03:00 on 21 December to 02:00 UTC on 22 December 2026, as QNTX counted it」
// 「[Opus 5.5] (/api/usage/sentry), drawn above the message that drew it. Examples only: no agent says this.」

import { canvasPlaced } from '../canvas/placed';
import { declareScroller } from '../content/scroll';
import type { Element } from '../element';
import { gapAt } from '../gap';
import { shown } from './usage';
import CHRONOGRAPH from '../catalog/v1/examples/chronograph.json';

export function renderChronographSpecimen(): void {
    const root = document.getElementById('root');
    if (!root) return;

    const area = document.createElement('div');
    area.style.position = 'relative';
    area.style.height = '900px';
    area.dataset.canvasId = 'chronograph-canvas';
    root.appendChild(area);

    const item: Element = {
        id: 'chronograph-specimen',
        title: 'Niobium',
        symbol: 'Nb',
        renderContent: () => document.createElement('div'),
    };

    const { element } = canvasPlaced({
        item,
        className: 'canvas-chronograph-specimen',
        // 「[Opus 5.5] As wide as chronograph draws, and no wider than the screen: a phone keeps its page.」
        defaults: { x: 16, y: 16, width: Math.min(940, window.innerWidth - 32), height: 860 },
        titleBar: { label: 'Niobium' },
        logLabel: 'ChronographSpecimen',
    });

    const body = document.createElement('div');
    body.className = 'content-area';
    declareScroller(body);
    gapAt(body, 'lg');
    body.append(shown('A Chronograph: a panel a project, every panel on one scale', CHRONOGRAPH));

    element.appendChild(body);
    area.appendChild(element);
}

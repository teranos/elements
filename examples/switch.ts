// 「[Sonnet 5.5] Switch specimen — Tungsten, the next element after the spawn menu's Scandium.」
// 「[Sonnet 5.5] A switch has both ends written on it and the lit one is in effect. One flips, one is refused and says why beside it,」
// 「[Sonnet 5.5] one takes its time; the host can also say it flipped.」

import { canvasPlaced } from '../canvas/placed';
import { declareScroller } from '../content/scroll';
import { switchFrom } from '../switch';
import { createTable } from '../table';
import type { Element } from '../element';

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function inCell(node: HTMLElement): HTMLTableCellElement {
    const td = document.createElement('td');
    td.appendChild(node);
    return td;
}

export function renderSwitchSpecimen(): void {
    const root = document.getElementById('root');
    if (!root) return;

    const area = document.createElement('div');
    area.style.position = 'relative';
    area.style.height = '300px';
    area.dataset.canvasId = 'switch-canvas';
    root.appendChild(area);

    const item: Element = {
        id: 'switch-specimen',
        title: 'Tungsten',
        symbol: 'W',
        renderContent: () => document.createElement('div'),
    };

    const { element } = canvasPlaced({
        item,
        className: 'canvas-switch-specimen',
        defaults: { x: 16, y: 16, width: 340, height: 270 },
        titleBar: { label: 'Tungsten' },
        logLabel: 'SwitchSpecimen',
    });

    const body = document.createElement('div');
    body.className = 'content-area';
    declareScroller(body);

    const named = (name: string, does: (next: boolean) => void | Promise<void>, value = true) => switchFrom({
        id: `from-${name}`,
        label: `${name} spends the system’s GitHub`,
        on: 'System’s',
        off: 'Its own',
        value,
        does,
    });
    const flips = named('Garden', () => {});
    const refused = named('Market', () => { throw new Error('Market keeps nothing of its own yet'); });
    const slow = named('Harbour', () => wait(1500), false);

    const table = createTable('from', ['From', 'Spends'], [flips, refused, slow].map((handle) => ({
        cells: [handle.element.dataset.switch!.replace('from-', ''), inCell(handle.element)],
    })));
    body.appendChild(table);
    element.appendChild(body);
    area.appendChild(element);
}

// "Slider and date time input are approved actually"
// 「[Opus 5.6] Asked specimen: Ruthenium. A number and a moment, asked for by an agent: A2UI's Slider and DateTimeInput, and a press」
// 「[Opus 5.6] that says what they stand at. Examples only: no agent says this.」

import { canvasPlaced } from '../canvas/placed';
import { declareScroller } from '../content/scroll';
import { surfaceFrom } from '../content/surface';
import type { Element } from '../element';
import { gapAt } from '../gap';

export function renderAskedSpecimen(): void {
    const root = document.getElementById('root');
    if (!root) return;

    const area = document.createElement('div');
    area.style.position = 'relative';
    area.style.height = '720px';
    area.dataset.canvasId = 'asked-canvas';
    root.appendChild(area);

    const item: Element = {
        id: 'asked-specimen',
        title: 'Ruthenium',
        symbol: 'Ru',
        renderContent: () => document.createElement('div'),
    };

    const { element } = canvasPlaced({
        item,
        className: 'canvas-asked-specimen',
        // 「[Opus 5.6] No wider than the screen: a phone keeps its page.」
        defaults: { x: 16, y: 16, width: Math.min(460, window.innerWidth - 32), height: 680 },
        titleBar: { label: 'Ruthenium' },
        logLabel: 'AskedSpecimen',
    });

    const told = document.createElement('div');
    const asked = surfaceFrom({
        messages: [{
            version: '1.0',
            createSurface: {
                surfaceId: 'ruthenium',
                components: [
                    { id: 'root', component: 'Column', children: ['alike', 'when', 'keep'] },
                    { id: 'alike', component: 'Slider', label: 'How alike', min: 0, max: 1, steps: 20, value: { '@path': '/alike' } },
                    { id: 'when', component: 'DateTimeInput', enableDate: true, enableTime: true, value: { '@path': '/when' } },
                    { id: 'keep', component: 'Button', child: 'keep_says', action: { event: { name: 'keep', context: { alike: { '@path': '/alike' }, when: { '@path': '/when' } } } } },
                    { id: 'keep_says', component: 'Text', text: 'Keep' },
                ],
                dataModel: { alike: 0.6, when: '2026-12-30T14:30' },
            },
        }],
        onAction: ({ context }) => { told.textContent = JSON.stringify(context); },
    });

    const body = document.createElement('div');
    body.className = 'content-area';
    declareScroller(body);
    gapAt(body, 'md');
    body.append(asked.element, told);
    element.appendChild(body);
    area.appendChild(element);
}

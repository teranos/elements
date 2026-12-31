// "Slider and date time input are approved actually"
// 「[Opus 5.6] Asked specimen: Ruthenium. A number and a moment, asked for by an agent: A2UI's Slider and DateTimeInput, and a press」
// 「[Opus 5.6] that says what they stand at. Under them, sliders on one line. Examples only: no agent says this.」

import { canvasPlaced } from '../canvas/placed';
import { declareScroller } from '../content/scroll';
import { surfaceFrom } from '../content/surface';
import type { Element } from '../element';
import { sliderFrom } from '../forms/slider';
import { gapAt } from '../gap';

export function renderAskedSpecimen(): void {
    const root = document.getElementById('root');
    if (!root) return;

    const area = document.createElement('div');
    area.style.position = 'relative';
    area.style.height = '880px';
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
        defaults: { x: 16, y: 16, width: Math.min(460, window.innerWidth - 32), height: 840 },
        titleBar: { label: 'Ruthenium' },
        logLabel: 'AskedSpecimen',
    });

    // 「[Opus 5.6] Many under each other, each on one line, as a host makes them.」
    const many = document.createElement('div');
    for (const each of [
        { id: 'zoom', label: 'zoom', max: 3, steps: 60, value: 1.35 },
        { id: 'turn', label: 'turn', max: 360, steps: 72, value: 40 },
        { id: 'glow', label: 'how much it glows', max: 1, steps: 20, value: 0.2 },
    ]) many.append(sliderFrom({ ...each, oneLine: true }).element);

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
    body.append(asked.element, told, many);
    element.appendChild(body);
    area.appendChild(element);
}

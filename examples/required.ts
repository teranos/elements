// 「[Opus 5.6] Required specimen — Technetium, the element after Molybdenum.」
// "If the inputfield became red border, that communicates it."
// 「[Opus 5.6] A2UI's @checks with its `required`, as an agent says it, above the components that drew it: a name that is needed.」
// 「[Opus 5.6] Left empty, or its press pressed while it is, the field's border is red, and nothing else changes or moves. Filled,」
// 「[Opus 5.6] the press tells the host, and what it was told is written under it. Examples only: no agent says this.」

import { canvasPlaced } from '../canvas/placed';
import { declareScroller } from '../content/scroll';
import { SURFACE_CATALOG } from '../content/surface';
import type { Element } from '../element';
import { sizeText } from '../text';
import { shown } from './usage';

const NEEDED = [{ condition: { '@call': 'required', args: { value: { '@path': '/name' } } }, message: 'A name is needed' }];

const NAME = {
    version: '1.0',
    createSurface: {
        surfaceId: 'technetium-name',
        catalogId: SURFACE_CATALOG,
        components: [
            { id: 'root', component: 'Column', children: ['name', 'send'] },
            { id: 'name', component: 'TextField', label: 'Your name', value: { '@path': '/name' }, '@checks': NEEDED },
            { id: 'send', component: 'Button', child: 'says', '@checks': NEEDED, action: { event: { name: 'named', context: { name: { '@path': '/name' } } } } },
            { id: 'says', component: 'Text', text: 'This is my name' },
        ],
        dataModel: { name: '' },
    },
};

export function renderRequiredSpecimen(): void {
    const root = document.getElementById('root');
    if (!root) return;

    const area = document.createElement('div');
    area.style.position = 'relative';
    area.style.height = '480px';
    area.dataset.canvasId = 'required-canvas';
    root.appendChild(area);

    const item: Element = {
        id: 'required-specimen',
        title: 'Technetium',
        symbol: 'Tc',
        renderContent: () => document.createElement('div'),
    };

    const { element } = canvasPlaced({
        item,
        className: 'canvas-required-specimen',
        defaults: { x: 16, y: 16, width: Math.min(460, window.innerWidth - 32), height: 440 },
        titleBar: { label: 'Technetium' },
        logLabel: 'RequiredSpecimen',
    });

    const told = document.createElement('div');
    told.dataset.requiredTold = '';
    told.textContent = 'told: nothing yet';
    sizeText(told, 'sm');

    const name = shown('A name that is needed', NAME, (action) => { told.textContent = `told: ${JSON.stringify(action.context)}`; });
    // 「[Opus 5.6] One component after another, so the whole of it is seen at once.」
    name.lastElementChild!.textContent = NAME.createSurface.components.map((c) => JSON.stringify(c)).join('\n\n');
    name.insertBefore(told, name.lastElementChild);

    const body = document.createElement('div');
    body.className = 'content-area';
    declareScroller(body);
    body.append(name);

    element.appendChild(body);
    area.appendChild(element);
}

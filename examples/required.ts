// 「[Opus 5.6] Required specimen — Technetium, the element after Molybdenum.」
// "a field can't say by itself that it's empty or wrong"
// 「[Opus 5.6] A2UI's @checks with its `required`, as an agent says it, each surface drawn above the components that drew it:」
// 「[Opus 5.6] - a name that is needed. Left empty, the field says so, and the press is held and says why. Filled, the press」
// 「[Opus 5.6]   tells the host, and what it was told is written under it;」
// 「[Opus 5.6] - a check of `email`, not answered yet: the field is said in place, never drawn as if nothing checked it.」
// 「[Opus 5.6] Examples only: no agent says these.」

import { canvasPlaced } from '../canvas/placed';
import { declareScroller } from '../content/scroll';
import { SURFACE_CATALOG, type SurfaceAction } from '../content/surface';
import type { Element } from '../element';
import { gapAt } from '../gap';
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

const MAIL = {
    version: '1.0',
    createSurface: {
        surfaceId: 'technetium-mail',
        catalogId: SURFACE_CATALOG,
        components: [{
            id: 'root', component: 'TextField', label: 'Your mail', value: { '@path': '/mail' },
            '@checks': [{ condition: { '@call': 'email', args: { value: { '@path': '/mail' } } } }],
        }],
        dataModel: { mail: '' },
    },
};

/** 「[Opus 5.6] A surface above its components as the agent wrote them, one after another: both surfaces are seen at once.」 */
function said(what: string, message: typeof NAME | typeof MAIL, onAction?: (action: SurfaceAction) => void): HTMLElement {
    const part = shown(what, message, onAction);
    part.lastElementChild!.textContent = message.createSurface.components.map((c) => JSON.stringify(c)).join('\n\n');
    return part;
}

export function renderRequiredSpecimen(): void {
    const root = document.getElementById('root');
    if (!root) return;

    const area = document.createElement('div');
    area.style.position = 'relative';
    area.style.height = '760px';
    area.dataset.canvasId = 'required-canvas';
    root.appendChild(area);

    const item: Element = {
        id: 'required-specimen',
        title: 'Technetium',
        symbol: 'Tc',
        // 「[Opus 5.6] Black: what a held press says beside it is the package's no, which reads at 4.5 to 1 on black.」
        color: '#000000',
        renderContent: () => document.createElement('div'),
    };

    const { element } = canvasPlaced({
        item,
        className: 'canvas-required-specimen',
        defaults: { x: 16, y: 16, width: Math.min(460, window.innerWidth - 32), height: 720 },
        titleBar: { label: 'Technetium' },
        logLabel: 'RequiredSpecimen',
    });

    const told = document.createElement('div');
    told.dataset.requiredTold = '';
    told.textContent = 'told: nothing yet';
    sizeText(told, 'sm');

    const name = said('A field that says it is empty', NAME, (action) => { told.textContent = `told: ${JSON.stringify(action.context)}`; });
    name.insertBefore(told, name.lastElementChild);

    const body = document.createElement('div');
    body.className = 'content-area';
    declareScroller(body);
    gapAt(body, 'lg');
    body.append(name, said('A check that is not answered yet', MAIL));

    element.appendChild(body);
    area.appendChild(element);
}

// 「[Opus 5.6] Image specimen: Rhodium. One harbour at four hours, each picture named by its bytes, as an agent names one: A2UI's Image.」
// 「[Opus 5.6] The first is the screen when it is pressed. Examples only: no agent says this.」

import { imagePlaced } from '../canvas/image';
import { canvasPlaced } from '../canvas/placed';
import { declareScroller } from '../content/scroll';
import { surfaceFrom } from '../content/surface';
import type { Element } from '../element';
import type { ImageHost } from '../image';
import { picturesFrom, type Picture } from '../pictures';

const HARBOUR = {
    day: 'sha256:3f1551078d1a6797ebe30245488c8112de49aec7d27b505e93af35f6c69f7801',
    evening: 'sha256:09980addcaa986f9863989b9c87e4e484697b298ef95e133194b9aa35694dee4',
    night: 'sha256:cc151455dc85e1c97419dac2e84acaba1804aeb15365e79b62ba297549f0dbfb',
    morning: 'sha256:c6e4f7728447fdf898fd9a2e2a5e6a324ca71945f05013d3067d73191aa74785',
};

/** 「[Opus 5.6] What was dropped here, by the name its bytes have. Kept by this page alone, until it is closed.」 */
const dropped = new Map<string, Blob>();

/** 「[Opus 5.6] A host's side, whole: a name is asked for by its name.」 */
const images: ImageHost = {
    async get(url, signal) {
        const here = dropped.get(url);
        if (here) return here;
        const answer = await fetch(`/files/${encodeURIComponent(url)}`, { signal });
        if (!answer.ok) throw new Error(`${answer.status}: ${await answer.text()}`);
        return answer.blob();
    },
    grows: true,
};

export function renderImageSpecimen(): void {
    const root = document.getElementById('root');
    if (!root) return;

    const area = document.createElement('div');
    area.style.position = 'relative';
    area.style.height = '680px';
    area.dataset.canvasId = 'image-canvas';
    root.appendChild(area);

    const item: Element = { id: 'image-specimen', title: 'Rhodium', symbol: 'Rh', renderContent: () => document.createElement('div') };
    const { element } = canvasPlaced({
        item,
        className: 'canvas-image-specimen',
        // 「[Opus 5.6] No wider than the screen: a phone keeps its page.」
        defaults: { x: 16, y: 16, width: Math.min(700, window.innerWidth - 32), height: 640 },
        titleBar: { label: 'Rhodium' },
        logLabel: 'ImageSpecimen',
    });

    const shown = surfaceFrom({
        images,
        messages: [{
            version: '1.0',
            createSurface: {
                surfaceId: 'rhodium',
                components: [
                    { id: 'root', component: 'Column', children: ['who', 'evening', 'hours'] },
                    { id: 'who', component: 'Row', align: 'center', children: ['icon', 'avatar', 'says'] },
                    { id: 'icon', component: 'Image', variant: 'icon', url: HARBOUR.day, description: 'The harbour, as an icon' },
                    { id: 'avatar', component: 'Image', variant: 'avatar', url: HARBOUR.day, description: 'The harbour, as an avatar' },
                    { id: 'says', component: 'Text', text: 'The harbour, at four hours' },
                    { id: 'evening', component: 'Image', variant: 'largeFeature', url: HARBOUR.evening, description: 'The harbour in the evening, its windows lit' },
                    { id: 'hours', component: 'Row', children: ['morning', 'day', 'night'] },
                    ...(['morning', 'day', 'night'] as const).map((hour) => ({ id: hour, component: 'Image', variant: 'smallFeature', url: HARBOUR[hour], description: { morning: 'In the morning mist', day: 'At noon', night: 'At midnight' }[hour] })),
                ],
            },
        }],
    });

    const body = document.createElement('div');
    body.className = 'content-area';
    declareScroller(body);
    body.append(shown.element);
    element.appendChild(body);
    area.appendChild(element);
}

/** 「[Opus 5.6] The same pictures, each an element on a canvas: dragged by itself, resized by its corner. One dropped here is put where it fell.」 */
export function renderPicturesOnCanvas(): void {
    const root = document.getElementById('root');
    if (!root) return;
    const area = document.createElement('div');
    area.dataset.canvasId = 'pictures-canvas';
    Object.assign(area.style, { position: 'relative', height: '560px', overflow: 'hidden' });
    const says = document.createElement('div');
    says.textContent = 'Drop a picture on this canvas.';
    Object.assign(says.style, { position: 'absolute', left: '16px', bottom: '16px' });
    area.append(says);
    root.appendChild(area);

    const put = (id: string, url: string, description: string, at: { x: number; y: number; width?: number; height?: number }) => {
        const item: Element = { id, title: description, symbol: 'Rh', ...at, renderContent: () => document.createElement('div') };
        const { element } = imagePlaced({ item, className: 'canvas-image-specimen', url, description, images, logLabel: 'Picture' });
        // 「[Opus 5.6] That what is on a canvas stands at its place on it is said by the host's css, as QNTX's does.」
        element.style.position = 'absolute';
        area.append(element);
    };
    const phone = window.innerWidth < 700;
    const wide = phone ? window.innerWidth - 32 : 480;
    put('picture-evening', HARBOUR.evening, 'The harbour in the evening', { x: 16, y: 16, width: wide, height: Math.round(wide / 1.6) });
    put('picture-night', HARBOUR.night, 'At midnight', phone ? { x: 40, y: 180, width: 240, height: 150 } : { x: 520, y: 16, width: 320, height: 200 });
    put('picture-day', HARBOUR.day, 'At noon', phone ? { x: 100, y: 300, width: 240, height: 150 } : { x: 420, y: 232, width: 400, height: 250 });

    area.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
    area.addEventListener('drop', (e) => {
        e.preventDefault();
        const { left, top } = area.getBoundingClientRect();
        const at = { x: e.clientX - left, y: e.clientY - top };
        [...e.dataTransfer?.files ?? []].forEach(async (file, i) => {
            const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
            const url = `sha256:${[...hash].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`;
            dropped.set(url, file);
            put(`picture-dropped-${crypto.randomUUID()}`, url, file.name, { x: at.x + i * 30, y: at.y + i * 30 });
        });
    });
}

/** 「[Opus 5.6] Nine pictures, gone through on the whole screen: Palladium. Here the page itself keeps which were deleted; a reload has them all.」 */
export function renderPicturesSpecimen(): void {
    const root = document.getElementById('root');
    if (!root) return;
    const area = document.createElement('div');
    Object.assign(area.style, { position: 'relative', height: '640px' });
    area.dataset.canvasId = 'through-canvas';
    root.appendChild(area);
    const item: Element = { id: 'pictures-specimen', title: 'Palladium', symbol: 'Pd', renderContent: () => document.createElement('div') };
    const { element } = canvasPlaced({
        item, className: 'canvas-pictures-specimen',
        defaults: { x: 16, y: 16, width: Math.min(560, window.innerWidth - 32), height: 600 },
        titleBar: { label: 'Palladium' }, logLabel: 'PicturesSpecimen',
    });

    let here: Picture[] = [
        { url: HARBOUR.day, description: 'The harbour at noon' },
        { url: 'sha256:75486bc7aa5ca1f0745cab63ef447ace1adc709cee609e6985202442f36644b7', description: 'The lighthouse' },
        { url: 'sha256:f60f7a3329ca687640aae1f53f0af5c795cfc644d8f992b9ec25fab0d8ac12ee', description: 'The Marigold, coming in' },
        { url: 'sha256:0b593bbae7b4b96c68921d67ac86692ffc0623483d58c4a5eb45be90837889bb', description: 'The cat on the bakery' },
        { url: HARBOUR.evening, description: 'The harbour in the evening' },
        { url: 'sha256:47a41cf52fe473588db69527b5a3d87d8032e9fb69e80d4af1d64d7e40687e45', description: 'The Wren, and who rows it' },
        { url: 'sha256:5b96c04088749c11e619bd133af4a1bbecc02577fa11303f1a55e4701bddad20', description: 'A kite over the roofs' },
        { url: HARBOUR.night, description: 'The harbour at midnight' },
        { url: HARBOUR.morning, description: 'The harbour in the mist' },
    ];
    let gone: Picture[] = [];
    const says = document.createElement('div');
    const said = () => { says.textContent = gone.length ? 'Deleted here, and kept by the server:' : ''; };
    const shown = picturesFrom({
        id: 'palladium', pictures: here, images,
        async shares(picture, brought) {
            const file = brought instanceof Blob ? new File([brought], `${picture.description}.svg`, { type: brought.type }) : null;
            if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
            else console.info(`[Shared] ${picture.url}`);
        },
        deletes(picture) {
            here = here.filter((one) => one.url !== picture.url);
            deleted.say(gone = [picture, ...gone]);
            said();
        },
    });
    const deleted = picturesFrom({
        id: 'palladium-deleted', pictures: gone, images,
        restores(picture) {
            gone = gone.filter((one) => one.url !== picture.url);
            shown.say(here = [...here, picture]);
            said();
        },
    });

    const body = document.createElement('div');
    body.className = 'content-area';
    declareScroller(body);
    body.append(shown.element, says, deleted.element);
    element.appendChild(body);
    area.appendChild(element);
}

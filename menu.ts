/**
 * 「[Opus 5.6] The menu at the left: who is looking at its head, its rows, and what stands at its foot.」
 *
 * "the left side swipe menu bar", "that should be elements, of course. And then Laye can use that piece of UI."
 * "it's not even new code, this exists already."
 *
 * 「[Opus 5.6] Moved from QNTX Web (ts/sidebar.ts, css/sidebar.css): the drawer over the page on a phone, as wide, as quick and swiped as」
 * 「[Opus 5.6] far. It is under everything else a person can go into (way-out.ts), so the way out of the page itself leads to it. The column」
 * 「[Opus 5.6] it is on a desktop is QNTX Web's still.」
 */

import { setElementId, setForm } from './dataset';
import { glideFrom } from './glide';
import { wayOut } from './way-out';

export interface MenuRow {
    id: string;
    title: string;
    symbol?: string;
    does: () => void;
}

export interface Menu {
    id: string;
    /** What it is called to who cannot see it. */
    label: string;
    /** Who is looking: their picture and their name. */
    head?: HTMLElement;
    rows: readonly MenuRow[];
    foot?: HTMLElement;
    /** The host's class: how the menu looks is the host's. */
    className?: string;
}

export interface MenuHandle {
    element: HTMLElement;
    open(): void;
    shut(): void;
    isOpen(): boolean;
    /** The page is done with it: the way out leads here no more. */
    gone(): void;
}

/** px, and of the screen: no wider. */
const WIDTH = 300;
const OF_SCREEN = 0.85;
/** ms: in, and out. */
const MENU_MS = 250;
/** Over the tray, as QNTX Web has it. */
const OVER = '100002';

export function menuFrom(menu: Menu): MenuHandle {
    const scrim = document.createElement('div');
    scrim.dataset.menuScrim = '';
    scrim.setAttribute('aria-hidden', 'true');
    Object.assign(scrim.style, { position: 'fixed', inset: '0', zIndex: OVER, background: 'rgba(0, 0, 0, 0.4)' });

    const element = document.createElement('nav');
    setElementId(element, menu.id);
    element.className = menu.className ?? '';
    element.setAttribute('aria-label', menu.label);
    element.tabIndex = -1;
    Object.assign(element.style, {
        position: 'fixed', top: '0', bottom: '0', left: '0', zIndex: OVER, boxSizing: 'border-box',
        width: `min(${WIDTH}px, ${OF_SCREEN * 100}vw)`, display: 'flex', flexDirection: 'column', outline: 'none', overflow: 'hidden',
        paddingTop: 'env(safe-area-inset-top, 0px)', paddingLeft: 'env(safe-area-inset-left, 0px)', paddingBottom: 'env(safe-area-inset-bottom, 0px)',
    });

    const list = document.createElement('div');
    list.dataset.menuRows = '';
    Object.assign(list.style, { flex: '1', minHeight: '0', overflowY: 'auto', overflowX: 'hidden' });
    for (const row of menu.rows) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.row = row.id;
        // 「[Opus 5.6] A row is the whole of its line, and says its own box: not a press (fit.ts).」
        button.dataset.ownBox = '';
        if (row.symbol) button.dataset.symbol = row.symbol;
        button.textContent = row.title;
        button.addEventListener('click', () => { shut(); row.does(); });
        list.append(button);
    }
    if (menu.head) { menu.head.dataset.menuHead = ''; element.append(menu.head); }
    element.append(list);
    if (menu.foot) { menu.foot.dataset.menuFoot = ''; element.append(menu.foot); }

    const width = () => element.getBoundingClientRect().width || Math.min(WIDTH, OF_SCREEN * window.innerWidth);
    const glide = glideFrom(0, (part) => {
        element.style.transform = part === 1 ? '' : `translateX(${-100 + 100 * part}%)`;
        element.style.visibility = part === 0 ? 'hidden' : '';
        scrim.style.opacity = String(part);
        scrim.hidden = part === 0;
    });

    let isOpen = false;
    let back: (() => void) | null = null;
    const open = () => {
        if (!isOpen) {
            isOpen = true;
            element.setAttribute('aria-hidden', 'false');
            back = wayOut({
                element, towards: 'left', reach: width,
                follow: (px) => glide.at(1 - px / width()),
                stay: () => { void glide.to(1, MENU_MS); },
                out: () => shut(),
            });
        }
        void glide.to(1, MENU_MS).then((there) => { if (there && isOpen) element.focus?.(); });
    };
    const shut = () => {
        back?.();
        back = null;
        isOpen = false;
        element.setAttribute('aria-hidden', 'true');
        void glide.to(0, MENU_MS);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && isOpen) shut(); };

    const under = wayOut({
        reach: width,
        follow: (px) => glide.at(px / width()),
        stay: () => { void glide.to(0, MENU_MS); },
        out: () => open(),
    });
    scrim.addEventListener('click', () => shut());
    document.addEventListener('keydown', onKey);
    element.setAttribute('aria-hidden', 'true');
    setForm(element, 'menu');
    glide.at(0);
    document.body.append(scrim, element);

    return {
        element, open, shut, isOpen: () => isOpen,
        gone() { under(); back?.(); document.removeEventListener('keydown', onKey); scrim.remove(); element.remove(); },
    };
}

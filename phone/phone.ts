/**
 * 「[Opus 5.6] A phone's screen, drawn: sources as cards, each with its rows, and what a row opens onto. The host says the words, the」
 * 「[Opus 5.6] numbers, and what a press does; how all of it looks, how far apart it stands, how it folds, what is said of a press not」
 * 「[Opus 5.6] done, and what is kept while a number is typed are the package's. The host has no class and no style to give.」
 */

import { getLogger, getLogSegment } from '../config';
import { declareScroller } from '../content/scroll';
import { usageLine, type LineMeans, type PhoneLine } from './line';
import { PHONE_LOOK } from './look';

/** 「[Opus 5.6] Words on a colour of their own, where a row has nothing to draw.」 */
export interface PhoneStamp { stamp: string; tone: '' | 'expired' | 'expiring' | 'valid' }

/** 「[Opus 5.6] What a row shows between its name and its number: its last hours, how much is used of what there is, or a stamp.」 */
export type PhoneShows = { hours: number[] } | { line: PhoneLine; means: LineMeans } | PhoneStamp;

export interface PhoneRow {
    key: string;
    name: string;
    number: string;
    shows: PhoneShows;
    /** 「[Opus 5.6] hit: at its ceiling, red. held: stopped by a person, yellow.」 */
    tone?: '' | 'hit' | 'held';
    /** 「[Opus 5.6] Nothing happened on it: it stands behind its source's name.」 */
    quiet?: boolean;
    inside?: (phone: Phone) => Node[];
}

export interface PhoneSource {
    key: string;
    /** 「[Opus 5.6] Its name and how fast; how much and how long, under each other.」 */
    says: readonly [string, string, string, string];
    /** 「[Opus 5.6] What its right side says is bad.」 */
    alarm?: boolean;
    /** 「[Opus 5.6] What went wrong with it, under its name.」 */
    said?: string;
    /** 「[Opus 5.6] What can be set of it, behind its name.」 */
    sets?: Node[];
    /** 「[Opus 5.6] The first two, and every one hit or held, stand; the others are behind its name.」 */
    rows: PhoneRow[];
    /** 「[Opus 5.6] What stands under the others, behind its name.」 */
    last?: Node[];
}

/** 「[Opus 5.6] A press the host carries out, for the row or the setting its key names: what it throws is said there.」 */
export interface PhonePress { key: string; says: string; label: string; does: () => Promise<void> }

/** 「[Opus 5.6] A number that is changed where it stands.」 */
export interface PhoneAsk { key: string; stands: string; label: string; after?: string; does: (n: number) => Promise<void> }

/** 「[Opus 5.6] More, and its own number; and stopping it, where it can be stopped.」 */
export interface PhoneLevers { more: PhonePress; own: PhoneAsk; stop?: PhonePress }

export interface PhoneListed { key: string; title: string; number: string; whole: string }

/** 「[Opus 5.6] A source of one line, and what is behind it.」 */
export interface PhoneShort { key: string; name: string; number: string; inside: Node[] }

/** 「[Opus 5.6] A way out, and what is brought back from there.」 */
export interface PhoneHandBack { key: string; way: string; href: string; placeholder: string; label: string; does: (said: string) => Promise<void> }

export interface PhoneOptions {
    /** 「[Opus 5.6] The whole screen, from its first title to its last source.」 */
    draws: (phone: Phone) => Node[];
    /** 「[Opus 5.6] What it is drawn from: the same, and nothing is drawn again.」 */
    stands: () => unknown;
    /** 「[Opus 5.6] The clock a line is drawn by, in milliseconds.」 */
    now?: () => number;
}

export interface Phone {
    /** 「[Opus 5.6] What it is drawn into, in a root of its own.」 */
    readonly body: HTMLElement;
    draw(): void;
    /** 「[Opus 5.6] Opens a row, and its source with it, and goes there.」 */
    open(key: string): void;

    heading(says: string): HTMLElement;
    said(says: string): HTMLElement;
    source(source: PhoneSource): HTMLElement;
    /** 「[Opus 5.6] A source with no name.」 */
    card(inside: Node[]): HTMLElement;
    short(short: PhoneShort): HTMLElement;
    /** 「[Opus 5.6] Behind a faint show more.」 */
    more(inside: Node[]): Node[];
    /** 「[Opus 5.6] A bar in a source that opens onto rows of its own.」 */
    bar(key: string, says: string, rows: PhoneRow[]): HTMLElement;
    /**
     * 「[Opus 5.6] What a row opens onto may be rows, one of them open at a time. Those may open onto rows once more, drawn」
     * 「[Opus 5.6] to the most of them all, and no deeper.」
     */
    rows(rows: PhoneRow[]): HTMLElement[];

    /** 「[Opus 5.6] Two short words, left and right.」 */
    limit(left: string, right: string): HTMLElement;
    /** 「[Opus 5.6] Lines, each opening onto the whole of it; those past the first so many behind show more.」 */
    list(key: string, lines: PhoneListed[], first?: number): HTMLElement;
    levers(levers: PhoneLevers): HTMLElement;
    whose(lines: string[], press: PhonePress): HTMLElement;
    set(says: string, number: string): HTMLElement;
    asks(ask: PhoneAsk & { says: string }): Node[];
    handBack(back: PhoneHandBack): HTMLElement;
}

const ROWS_FIRST = 2;
// 「[Fable 5.2] The letters a name has room for (look.ts .head); a longer one goes on below.」
const NAME_FITS = 13;

const total = (hours: number[]) => hours.reduce((a, b) => a + b, 0);

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, said = ''): HTMLElementTagNameMap[K] {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (said) el.textContent = said;
    return el;
}

const SVG = 'http://www.w3.org/2000/svg';
function svg(tag: string, attributes: Record<string, string>): SVGElement {
    const el = document.createElementNS(SVG, tag) as SVGElement;
    for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
    return el;
}

/** 「[Fable 5.2] The last hours as a line, each hour marked; an hour with nothing beside it draws none.」 */
function spark(hours: number[], most: number): SVGElement {
    const drawn = svg('svg', { viewBox: '0 0 100 28', preserveAspectRatio: 'none', role: 'img', 'aria-label': `Last ${hours.length} hours` });
    const x = (i: number) => (0.6 + i / Math.max(hours.length - 1, 1) * 98.8).toFixed(2);
    const y = (v: number) => (26.5 - v / (most || 1) * 24).toFixed(2);
    hours.forEach((_, i) => drawn.appendChild(svg('line', { class: 'hr', x1: x(i), x2: x(i), y1: '1', y2: '27' })));
    let run: string[] = [];
    const end = () => {
        if (run.length > 1) drawn.appendChild(svg('polyline', { class: 'ln', points: run.join(' ') }));
        run = [];
    };
    hours.forEach((v, i) => {
        if (!v && !hours[i - 1] && !hours[i + 1]) { end(); return; }
        run.push(`${x(i)},${y(v)}`);
        if (!v && !hours[i + 1]) end();
    });
    end();
    return drawn;
}

function pen(): SVGElement {
    const drawn = svg('svg', { class: 'sk', viewBox: '0 0 18 18', 'aria-hidden': 'true' });
    drawn.appendChild(svg('path', { d: 'M3,15 l1,-4 l8.5,-8.5 l3,3 l-8.5,8.5 z M10.5,4.5 l3,3' }));
    return drawn;
}

// "can you make the fold out feel satisfying?"
// 「[Fable 5.2] A soft spring: quick off the mark, a hair past its end, and at rest.」
const SPRING = (() => {
    const z = 0.78, w = 11, wd = w * Math.sqrt(1 - z * z);
    const at = (t: number) => 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + z * w / wd * Math.sin(wd * t));
    return `linear(${Array.from({ length: 41 }, (_, i) => i === 40 ? '1' : at(i / 40 * 0.62).toFixed(4)).join(',')})`;
})();
const SETTLE = 'cubic-bezier(.2,.8,.2,1)';
const OPENS_MS = 560;

function moves(el: HTMLElement): boolean {
    return typeof el.animate === 'function' && el.isConnected && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function moveFold(el: HTMLElement, open: boolean): void {
    const from = el.getBoundingClientRect().height;
    if (typeof el.getAnimations === 'function') el.getAnimations({ subtree: true }).forEach(a => a.cancel());
    el.inert = !open;
    const to = open ? el.getBoundingClientRect().height : 0;
    if (!moves(el) || from === to) return;
    el.animate({ height: [`${from}px`, `${to}px`] }, { duration: open ? OPENS_MS : 380, easing: open ? SPRING : SETTLE });
    if (!open) return;
    el.querySelectorAll<HTMLElement>(':scope > div > .limit, :scope > div > .why > .one, :scope > div > .four > *, :scope > div > .set, :scope > div > .row, :scope > div > .source, :scope > div > .whole').forEach((one, i) =>
        one.animate({ opacity: [0, 1], transform: ['translateY(-10px)', 'none'] }, { duration: 340, delay: 60 + i * 45, easing: SETTLE, fill: 'backwards' }));
}

// 「[Fable 5.2] The padding the package writes on the area it puts an element in (render.ts) goes as soon as this stands in one, before」
// 「[Fable 5.2] it is painted.」
// 「[Opus 5.6] Until then it takes that padding back itself, so it is measured as wide as it will stand.」
const AREA_PADDING = '8px';
function toTheEdge(host: HTMLElement): void {
    if (typeof ResizeObserver === 'undefined') return;
    host.style.margin = `-${AREA_PADDING}`;
    const placed = new ResizeObserver(() => {
        const area = host.parentElement;
        if (!area?.classList.contains('content-area')) return;
        host.style.removeProperty('margin');
        area.style.padding = '0';
        placed.disconnect();
    });
    placed.observe(host);
}

/** 「[Opus 5.6] Makes this node a phone's screen, drawn by draws. A node is one phone for as long as it lives.」 */
export function phoneFrom(host: HTMLElement, { draws, stands, now = Date.now }: PhoneOptions): Phone {
    if (host.shadowRoot) throw new TypeError('this node is drawn into already: a node is one phone for as long as it lives');
    const root = host.attachShadow({ mode: 'open' });
    const look = document.createElement('style');
    look.textContent = PHONE_LOOK;
    const body = make('div', 'phone');
    root.append(look, body);
    declareScroller(host);
    toTheEdge(host);

    // 「[Fable 5.2] One of each is open at a time: a row, a line of what drives it, and a source by its name.」
    // 「[Opus 5.6] Shown more is each its own. A row in a row is open beside the row it is in, and one in that beside both.」
    const open = { row: '', inner: '', deep: '', why: '', all: '', bar: '' };
    const shown = new Set<string>();
    const typing = new Map<string, string>();
    const busy = new Set<string>();
    const refused = new Map<string, string[]>();
    const whyOf = (key: string): Node[] => (refused.get(key) ?? []).map(said);
    let scrollTo = '';

    const said = (says: string) => make('p', 'said', says);

    const fold = (id: string, isOpen: boolean, inside: Node[]): HTMLElement => {
        const el = make('div', 'fold');
        el.dataset.fold = id;
        el.inert = !isOpen;
        const held = make('div', '');
        held.append(...inside);
        el.appendChild(held);
        return el;
    };

    // 「[Fable 5.2] The folds move where they stand; nothing is drawn again for them, so nothing jumps.」
    let movingUntil = 0;
    const foldsOf = (id: string) => [...body.querySelectorAll<HTMLElement>('.fold')].filter(el => el.dataset.fold === id);
    const pressOf = (id: string) => [...body.querySelectorAll<HTMLElement>('[data-opens]')].filter(el => el.dataset.opens === id);
    const turn = (id: string, isOpen: boolean) => {
        movingUntil = performance.now() + OPENS_MS;
        foldsOf(id).forEach(el => moveFold(el, isOpen));
        pressOf(id).forEach(el => el.setAttribute('aria-expanded', String(isOpen)));
    };
    // 「[Opus 5.6] A fold is known by what it is and its key: a source and a row of one name are two.」
    type Kind = keyof typeof open;
    const idOf = (kind: Kind, key: string) => `${kind} ${key}`;
    const flip = (kind: Kind, key: string) => {
        const was = open[kind];
        open[kind] = was === key ? '' : key;
        if (was) turn(idOf(kind, was), false);
        if (open[kind]) turn(idOf(kind, key), true);
    };
    const folded = (kind: Kind, key: string, inside: Node[]): HTMLElement => {
        const el = fold(idOf(kind, key), open[kind] === key, inside);
        el.dataset.kind = kind;
        el.dataset.key = key;
        return el;
    };
    const opener = (className: string, kind: Kind, key: string): HTMLButtonElement =>
        button(className, idOf(kind, key), open[kind] === key, () => flip(kind, key));

    const button = (className: string, opens: string, isOpen: boolean, does: () => void): HTMLButtonElement => {
        const el = make('button', className);
        el.type = 'button';
        el.dataset.ownBox = '';
        if (opens) {
            el.dataset.opens = opens;
            el.setAttribute('aria-expanded', String(isOpen));
        }
        el.addEventListener('click', does);
        return el;
    };

    // 「[Fable 5.2] A press the host carries out: dim until it did, and what it did not do said in the row pressed.」
    const carry = async (key: string, does: () => Promise<void>): Promise<void> => {
        if (busy.has(key)) return;
        busy.add(key);
        refused.delete(key);
        // 「[Opus 5.6] What waited behind it follows it, and what was not done before that stays said.」
        for (let next: (() => Promise<void>) | undefined = does; next; next = nextOf(key)) {
            draw();
            try {
                await next();
            } catch (err) {
                getLogger().warn(getLogSegment(), `[Phone] a press on ${key} was not done`, { err });
                refused.set(key, [...refused.get(key) ?? [], err instanceof Error ? err.message : String(err)]);
            }
        }
        busy.delete(key);
        draw();
    };
    // 「[Fable 5.2] What is said in a field while a press is carried out is carried out after it, and not lost.」
    // 「[Opus 5.6] Of one field, what was said last.」
    const waiting = new Map<string, Map<string, () => Promise<void>>>();
    const nextOf = (key: string): (() => Promise<void>) | undefined => {
        const [first] = waiting.get(key) ?? [];
        if (!first) return undefined;
        waiting.get(key)!.delete(first[0]);
        return first[1];
    };
    const edit = (key: string, field: string, does: () => Promise<void>) => {
        if (busy.has(key)) waiting.set(key, (waiting.get(key) ?? new Map<string, () => Promise<void>>()).set(field, does));
        else void carry(key, does);
    };

    const press = (className: 'a' | 'd', { key, says, label, does }: PhonePress): HTMLButtonElement => {
        const el = button(className, '', false, () => void carry(key, does));
        el.textContent = says;
        el.dataset.focus = `${className} ${key}`;
        el.setAttribute('aria-label', label);
        el.classList.toggle('busy', busy.has(key));
        return el;
    };

    // 「[Fable 5.2] Outside this root a field in it is not seen to be one: what is typed here is no shortcut of the page.」
    const typed = (input: HTMLInputElement, id: string, took: (says: string) => void, each: () => void = () => {}) => {
        input.dataset.focus = `value ${id}`;
        input.addEventListener('input', () => { typing.set(id, input.value); each(); });
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') input.blur();
            if (e.key !== 'Escape') e.stopPropagation();
        });
        input.addEventListener('blur', () => {
            if (!typing.has(id)) return;
            typing.delete(id);
            took(input.value.trim());
        });
    };

    const value = ({ key, stands: is, after = '', label, does }: PhoneAsk, before: Node[]): HTMLLabelElement => {
        const el = make('label', 'value');
        const input = make('input', '');
        input.inputMode = 'decimal';
        input.setAttribute('aria-label', label);
        input.value = typing.get(key) ?? is;
        const fits = () => { input.style.width = `${input.value.length + 0.2}ch`; };
        fits();
        typed(input, key, (says) => {
            const n = Number(says);
            // 「[Opus 5.6] Put back to what it was while another is carried out, it is said still.」
            if (says !== '' && n > 0 && (says !== is || busy.has(key))) edit(key, 'value', () => does(n));
            input.value = is;
            fits();
        }, fits);
        const held = make('span', '');
        held.append(input, after);
        if (before.length) {
            const ahead = make('span', '');
            ahead.append(...before);
            el.appendChild(ahead);
        }
        el.appendChild(held);
        return el;
    };

    const graphOf = (shows: PhoneShows, most: number): HTMLElement => {
        if ('stamp' in shows) return make('span', `stamp ${shows.tone}`, shows.stamp);
        if ('line' in shows) {
            const el = make('span', 'graph week');
            el.style.setProperty('--line', usageLine(shows.line, shows.means, now() / 1000));
            return el;
        }
        const el = make('span', 'graph');
        el.append(spark(shows.hours, most));
        return el;
    };

    const rowOf = (row: PhoneRow, most: number, kind: Kind = 'row'): HTMLElement => {
        const el = make('div', ['row', kind === 'deep' ? 'deep' : '', row.tone].filter(Boolean).join(' '));
        el.dataset.row = row.key;
        const head = row.inside ? opener('head', kind, row.key) : button('head', '', false, () => {});
        head.append(make('span', row.name.length > NAME_FITS ? 'long' : '', row.name), graphOf(row.shows, most), make('span', 'num', row.number));
        el.appendChild(head);
        if (row.inside) el.appendChild(folded(kind, row.key, [...row.inside(kind === 'inner' ? deeper : phone), ...whyOf(row.key)]));
        return el;
    };

    // 「[Opus 5.6] A press that says show more, and show less once it is.」
    const showsMore = (id: string, inside: Node[]): Node[] => {
        const says = () => shown.has(id) ? 'show less' : 'show more';
        const el = button('more', id, shown.has(id), () => {
            if (!shown.delete(id)) shown.add(id);
            el.textContent = says();
            turn(id, shown.has(id));
        });
        el.textContent = says();
        return [fold(id, shown.has(id), inside), el];
    };
    const mostOf = (rows: PhoneRow[]) => rows.flatMap(row => 'hours' in row.shows ? row.shows.hours : []).reduce((a, b) => Math.max(a, b), 0);

    const setOf = (says: string, is: Node): HTMLElement => {
        const el = make('div', 'set');
        el.append(make('span', '', says), is);
        return el;
    };

    // 「[Fable 5.2] Drawn again only when what it shows changed, and not from under a fold that moves or a number typed.」
    let drawn = '';
    let later: ReturnType<typeof setTimeout> | undefined;
    const draw = () => {
        clearTimeout(later);
        const active = root.activeElement as HTMLElement | null;
        const inside = active && body.contains(active) ? active : null;
        const wait = movingUntil - performance.now();
        if (wait > 0 || (inside?.tagName === 'INPUT' && typing.size > 0)) {
            later = setTimeout(draw, Math.max(wait, 400));
            return;
        }
        const drawnFrom = JSON.stringify([stands(), [...busy], [...refused], open.row, open.inner, open.deep, scrollTo]);
        if (drawnFrom === drawn) return;
        drawn = drawnFrom;
        const focused = inside?.dataset.focus ?? inside?.dataset.opens;
        const scrolled = host.scrollTop;
        const graphs = () => new Map([...body.querySelectorAll<HTMLElement>('.graph')].map(el => [el.closest<HTMLElement>('.row')?.dataset.row ?? '', el]));
        const looks = (el: HTMLElement) => [getComputedStyle(el, '::before').backgroundColor, getComputedStyle(el, '::after').opacity] as const;
        const before = new Map([...graphs()].map(([key, el]) => [key, looks(el)]));
        body.replaceChildren(...draws(phone));
        host.scrollTop = scrolled;
        // 「[Fable 5.2] Red, yellow and grey pass into each other behind a row's sparkline: the same row, said otherwise.」
        for (const [key, el] of graphs()) {
            const was = before.get(key);
            if (!was || !moves(el)) continue;
            const is = looks(el);
            if (was[0] !== is[0]) el.animate({ backgroundColor: [was[0], is[0]] }, { duration: 520, easing: 'ease-out', pseudoElement: '::before' });
            if (was[1] !== is[1]) el.animate({ opacity: [was[1], is[1]] }, { duration: 520, easing: 'ease-out', pseudoElement: '::after' });
        }
        if (focused) {
            [...body.querySelectorAll<HTMLElement>('button, input')].find(el => (el.dataset.focus ?? el.dataset.opens) === focused)?.focus({ preventScroll: true });
        }
        // 「[Fable 5.2] Put away, there is nowhere to go to yet: it is done once this stands in its window.」
        if (scrollTo && !body.isConnected) drawn = '';
        else if (scrollTo) {
            const row = [...body.querySelectorAll<HTMLElement>('.row')].find(el => el.dataset.row === scrollTo);
            if (row) {
                scrollTo = '';
                // 「[Fable 5.2] One behind its source's name is there once that is open.」
                // 「[Opus 5.6] And one behind a bar once both are.」
                for (let around = row.parentElement?.closest<HTMLElement>('.fold'); around; around = around.parentElement?.closest<HTMLElement>('.fold')) {
                    const { kind, key } = around.dataset;
                    if (kind && key !== undefined && open[kind as Kind] !== key) flip(kind as Kind, key);
                }
                row.scrollIntoView?.({ block: 'nearest' });
            }
        }
    };

    const phone: Phone = {
        body,
        draw,
        open: (key) => { open.row = open.inner = open.deep = key; scrollTo = key; drawn = ''; draw(); },
        heading: says => make('h2', '', says),
        said,
        source: ({ key, says, alarm = false, said: why = '', sets = [], rows, last = [] }) => {
            const el = make('section', 'source');
            el.style.setProperty('--num', `${Math.max(5, ...rows.map(row => row.number.length))}ch`);
            const most = mostOf(rows);
            const isQuiet = (row: PhoneRow) => row.quiet ?? ('hours' in row.shows && total(row.shows.hours) === 0);
            const first = rows.filter((row, i) => !!row.tone || (i < ROWS_FIRST && !isQuiet(row)));
            const others = rows.filter(row => !first.includes(row));
            const folds = others.length > 0 || sets.length > 0 || last.length > 0;
            const name = folds ? opener('name', 'all', key) : button('name', '', false, () => {});
            name.classList.toggle('wasted', alarm);
            says.forEach((one, i) => name.appendChild(make('span', i % 2 ? 'num' : '', one)));
            el.appendChild(name);
            if (why) el.appendChild(said(why));
            if (sets.length) el.appendChild(folded('all', key, sets));
            el.append(...first.map(row => rowOf(row, most)));
            if (others.length || last.length) el.appendChild(folded('all', key, [...others.map(row => rowOf(row, most)), ...last]));
            return el;
        },
        card: (inside) => {
            const el = make('section', 'source');
            el.append(...inside);
            return el;
        },
        short: ({ key, name, number, inside }) => {
            const el = make('section', 'source line');
            const line = opener('set', 'all', key);
            line.append(make('span', '', name), make('span', 'num', number));
            el.append(line, folded('all', key, inside));
            return el;
        },
        more: inside => showsMore('more', inside),
        bar: (key, says, rows) => {
            const el = make('div', 'logins');
            const bar = opener('set', 'bar', key);
            bar.append(make('span', '', says));
            el.append(bar, folded('bar', key, rows.map(row => rowOf(row, mostOf(rows)))));
            return el;
        },
        rows: rows => rows.map(row => rowOf(row, mostOf([row]), 'inner')),
        limit: (left, right) => {
            const el = make('div', 'limit');
            el.append(make('span', '', left), make('span', 'num', right));
            return el;
        },
        list: (key, lines, first = lines.length) => {
            const el = make('div', 'why');
            const line = (one: PhoneListed): Node[] => {
                const id = `${key} ${one.key}`;
                const head = opener('one', 'why', id);
                head.append(make('span', '', one.title), make('span', 'num', one.number));
                return [head, folded('why', id, [make('p', 'whole', one.whole)])];
            };
            el.append(...lines.slice(0, first).flatMap(line));
            if (lines.length > first) el.append(...showsMore(`rest ${key}`, lines.slice(first).flatMap(line)));
            return el;
        },
        levers: ({ more, own, stop }) => {
            const el = make('div', 'four');
            const between = value(own, [pen()]);
            between.classList.add('bc');
            between.classList.toggle('to-the-end', !stop);
            el.append(press('a', more), between, ...stop ? [press('d', stop)] : []);
            return el;
        },
        whose: (lines, does) => {
            const el = make('div', 'who'), whose = make('div', '');
            whose.append(...lines.map(one => make('span', '', one)));
            el.append(whose, press('d', does));
            return el;
        },
        set: (says, number) => {
            const el = setOf(says, make('span', 'num', number));
            el.classList.add('soft');
            return el;
        },
        asks: ask => [setOf(ask.says, value(ask, [])), ...whyOf(ask.key)],
        handBack: ({ key, way, href, placeholder, label, does }) => {
            const out = make('a', '', way);
            out.href = href;
            out.target = '_blank';
            out.rel = 'noopener noreferrer';
            const input = make('input', '');
            const id = `back ${key}`;
            input.placeholder = placeholder;
            input.setAttribute('aria-label', label);
            input.value = typing.get(id) ?? '';
            typed(input, id, (says) => { if (says) edit(key, 'back', () => does(says)); });
            const field = make('label', 'value'), el = make('div', 'set');
            field.append(input);
            el.append(out, field);
            return el;
        },
    };
    const deeper: Phone = { ...phone, rows: rows => rows.map(row => rowOf(row, mostOf(rows), 'deep')) };
    return phone;
}

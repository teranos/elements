// 「[Opus 5.6] Personas:」
// 「[Opus 5.6] - Tim: Happy path, sources, rows and presses drawn from what the host says」
// 「[Opus 5.6] - Spike: Edge cases, a press not done, a number typed while it is drawn again, a host with no say」
// 「[Opus 5.6] - Jenny: Complex scenarios, one row open at a time, and a row gone to behind its source」

import { afterEach, describe, test, expect } from 'bun:test';
import { phoneFrom, usageLine, type Phone, type PhoneRow } from './index';
import { PHONE_LOOK } from './look';
import { GAPS } from '../gap-sizes';

const settled = () => new Promise(resolve => setTimeout(resolve, 20));
// 「[Opus 5.6] happy-dom follows a focus left in another root off the end of the document.」
const stoodSoFar: HTMLElement[] = [];
afterEach(() => {
    for (const host of stoodSoFar.splice(0)) {
        host.shadowRoot?.querySelectorAll('input, button').forEach(el => (el as HTMLElement).blur());
        host.remove();
    }
});
const reads = (el: Element | null | undefined) => el?.textContent ?? '';

function stood(draws: (phone: Phone) => Node[], stands: () => unknown = () => 0) {
    const host = document.createElement('div');
    document.body.appendChild(host);
    stoodSoFar.push(host);
    const phone = phoneFrom(host, { draws, stands });
    phone.draw();
    return { host, phone, body: phone.body };
}
const row = (key: string, over: Partial<PhoneRow> = {}): PhoneRow =>
    ({ key, name: key, number: '1', shows: { hours: [0, 1, 2] }, inside: (phone) => [phone.limit('1', 'of 2')], ...over });
const source = (phone: Phone, rows: PhoneRow[]) => phone.source({ key: 'all', says: ['a', 'b', 'c', 'd'], rows });
const rowIn = (body: HTMLElement, key: string) => [...body.querySelectorAll<HTMLElement>('.row')].find(el => el.dataset.row === key)!;
const isOpen = (body: HTMLElement, key: string) => rowIn(body, key).querySelector('.head')!.getAttribute('aria-expanded') === 'true';

describe('Tim: a phone is drawn from what the host says', () => {
    test('a heading, a source of four words, and its first two rows; the rest behind its name', () => {
        const { body } = stood(phone => [phone.heading('GitHub'), source(phone, [row('one'), row('two'), row('three'), row('four', { quiet: true })])]);
        expect(reads(body.querySelector('h2'))).toBe('GitHub');
        expect([...body.querySelectorAll('.name span')].map(reads)).toEqual(['a', 'b', 'c', 'd']);
        const behind = body.querySelector<HTMLElement>('.source > .fold')!;
        expect([...behind.querySelectorAll<HTMLElement>('.row')].map(el => el.dataset.row)).toEqual(['three', 'four']);
        expect(behind.inert).toBe(true);
        body.querySelector<HTMLElement>('.name')!.click();
        expect(behind.inert).toBe(false);
    });

    test('a row shows its hours, one line, or a stamp', () => {
        const { body } = stood(phone => [source(phone, [
            row('hours'),
            row('line', { shows: { line: { took: 20, of: 100, perDay: 0, until: 0 }, means: 'spent' } }),
            row('stamp', { tone: 'hit', shows: { stamp: 'Expired since:', tone: 'expired' } }),
        ])]);
        expect(rowIn(body, 'hours').querySelectorAll('.graph svg').length).toBe(1);
        expect(rowIn(body, 'line').querySelector<HTMLElement>('.graph.week')!.style.getPropertyValue('--line')).toContain('#ff3b30 20.00%');
        expect(reads(rowIn(body, 'stamp').querySelector('.stamp.expired'))).toBe('Expired since:');
    });

    test('a line is used, will be used before it begins again, and left', () => {
        const day = 86400;
        expect(usageLine({ took: 20, of: 100, perDay: 15, until: 2 * day }, 'spent', 0))
            .toBe('linear-gradient(90deg,#ff3b30 20.00%,#ff9500 20.00%,#ff9500 50.00%,#34c759 50.00%)');
        expect(usageLine({ took: 20, of: 100, perDay: 15, until: 2 * day }, 'cashed-in', 0))
            .toBe('linear-gradient(90deg,#af52de 20.00%,#007aff 20.00%,#007aff 50.00%,#34c759 50.00%)');
        expect(usageLine({ took: 3.49, of: 3, perDay: 2, until: 2 * day }, 'spent', 0))
            .toBe('linear-gradient(90deg,#ff3b30 100.00%,#ff9500 100.00%,#ff9500 100.00%,#34c759 100.00%)');
    });

    test('a press is carried out and its row drawn again with what the host then says', async () => {
        let n = 1;
        const { body } = stood(phone => [source(phone, [row('one', {
            inside: p => [p.levers({
                more: { key: 'one', says: '+1', label: 'one more', does: async () => { n += 1; } },
                own: { key: 'one', stands: String(n), label: 'its own', does: async (to) => { n = to; } },
                stop: { key: 'one', says: 'Pause', label: 'pause it', does: async () => {} },
            })],
        })])], () => n);
        rowIn(body, 'one').querySelector<HTMLElement>('.a')!.click();
        await settled();
        const own = rowIn(body, 'one').querySelector('input')!;
        expect(own.value).toBe('2');
        own.focus();
        own.value = '7';
        own.dispatchEvent(new Event('input'));
        own.dispatchEvent(new Event('blur'));
        await settled();
        expect(n).toBe(7);
    });
});

describe('Spike: what goes otherwise', () => {
    test('a press not done says why in its row, and can be pressed again', async () => {
        const { body } = stood(phone => [source(phone, [row('one', {
            inside: p => [p.whose([], { key: 'one', says: 'Log in', label: 'log in', does: async () => { throw new Error('HTTP 500'); } })],
        })])]);
        rowIn(body, 'one').querySelector<HTMLElement>('.d')!.click();
        expect(rowIn(body, 'one').querySelector('.d')!.classList.contains('busy')).toBe(true);
        await settled();
        expect(reads(rowIn(body, 'one').querySelector('.said'))).toBe('HTTP 500');
        expect(rowIn(body, 'one').querySelector('.d')!.classList.contains('busy')).toBe(false);
    });

    test('a number being typed is not taken by what is drawn again', () => {
        let n = 1;
        const { body, phone } = stood(p => p.asks({ key: 'max', says: 'Max', stands: String(n), label: 'max', does: async () => {} }), () => n);
        const input = body.querySelector('input')!;
        input.focus();
        input.value = '2';
        input.dispatchEvent(new Event('input'));
        n = 5;
        phone.draw();
        expect(body.querySelector('input')).toBe(input);
        expect(input.value).toBe('2');
    });

    test('nothing is drawn again while what it stands on is the same', () => {
        const { body, phone } = stood(p => [p.heading('GitHub')]);
        const was = body.querySelector('h2');
        phone.draw();
        expect(body.querySelector('h2')).toBe(was);
    });

    test('the look is in a root of its own, and a host is one phone', () => {
        const { host } = stood(p => [p.heading('GitHub')]);
        expect(host.shadowRoot!.querySelector('style')!.textContent).toContain('.source{');
        expect(host.querySelector('style')).toBeNull();
        expect(() => phoneFrom(host, { draws: () => [], stands: () => 0 })).toThrow();
    });

    test('its look sizes text and spaces things by the phone\'s sets, and by nothing else', () => {
        const said = PHONE_LOOK.split('{').join(';').split('}').join(';').split('\n').join(';').split(';').map(one => one.trim());
        const of = (...names: string[]) => said.filter(one => names.includes(one.split(':')[0]!)).map(one => one.slice(one.indexOf(':') + 1));
        const fromTheSet = (value: string) => value.split(' ').every(one => one === '0' || one.startsWith('var(--'));
        expect(of('font-size').length).toBe(5);
        expect(of('font-size').filter(one => !one.startsWith('var(--text-'))).toEqual([]);
        expect(of('font')).toEqual(['var(--text-md)/1.35 var(--mono)', 'inherit']);
        const gaps = of('gap', 'row-gap', 'column-gap', 'margin', 'margin-top', 'margin-bottom');
        expect(gaps.length).toBeGreaterThan(5);
        expect(gaps.filter(one => !fromTheSet(one))).toEqual([]);
    });

    test('the gaps of elements without it stand as they were', () => {
        expect({ ...GAPS }).toEqual({ none: 0, sm: 4, md: 8, lg: 16 });
    });
});

describe('Jenny: one at a time', () => {
    test('a row opened closes the one that was', () => {
        const { body } = stood(phone => [source(phone, [row('one'), row('two')])]);
        rowIn(body, 'one').querySelector<HTMLElement>('.head')!.click();
        rowIn(body, 'two').querySelector<HTMLElement>('.head')!.click();
        expect([isOpen(body, 'one'), isOpen(body, 'two')]).toEqual([false, true]);
    });

    test('a row gone to opens, and its source with it', () => {
        const { body, phone } = stood(p => [source(p, [row('one'), row('two'), row('three')])]);
        phone.open('three');
        expect(isOpen(body, 'three')).toBe(true);
        expect(body.querySelector('.name')!.getAttribute('aria-expanded')).toBe('true');
    });

    test('a list longer than its first is behind show more', () => {
        const lines = ['a', 'b', 'c'].map(key => ({ key, title: key, number: '1', whole: `the whole of ${key}` }));
        const { body } = stood(p => [p.list('errors', lines, 2)]);
        expect([...body.querySelectorAll('.why > .one span:first-child')].map(reads)).toEqual(['a', 'b']);
        const more = body.querySelector<HTMLElement>('button.more')!;
        expect(reads(more)).toBe('show more');
        more.click();
        expect(reads(more)).toBe('show less');
        expect([...body.querySelectorAll('.why > .fold .one span:first-child')].map(reads)).toEqual(['c']);
    });
});

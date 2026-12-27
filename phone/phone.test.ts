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
const levers = (phone: Phone, does: { stop: () => Promise<void>; own: (n: number) => Promise<void> }) => phone.levers({
    more: { key: 'one', says: '+1', label: 'one more', does: async () => {} },
    own: { key: 'one', stands: '10', label: 'its own', does: does.own },
    stop: { key: 'one', says: 'Pause', label: 'pause it', does: does.stop },
});
const type = (input: HTMLInputElement, says: string) => {
    input.focus();
    input.value = says;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
};
const rowIn = (body: HTMLElement, key: string) => [...body.querySelectorAll<HTMLElement>('.row')].find(el => el.dataset.row === key)!;
const isOpen = (body: HTMLElement, key: string) => rowIn(body, key).querySelector('.head')!.getAttribute('aria-expanded') === 'true';

// 「[Opus 5.6] What the host gives a line, by name.」
const TOOK = 'var(--elements-usage-took,#fff)', WILL = 'var(--elements-usage-will,#ffffff99)', LEFT = 'var(--elements-usage-left,#ffffff4d)';
const CASHED = 'var(--elements-usage-cashed,#fff)', TO_CASH = 'var(--elements-usage-to-cash,#ffffff99)';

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
        expect(rowIn(body, 'line').querySelector<HTMLElement>('.graph.week')!.style.getPropertyValue('--line')).toContain(`${TOOK} 20.00%`);
        expect(reads(rowIn(body, 'stamp').querySelector('.stamp.expired'))).toBe('Expired since:');
    });

    // "Yes, Elements does own a grayscale."
    // 「[Opus 5.6] The approved screen's greys, as they are: QNTX's story 38 holds every box to them.」
    test('its greys are the approved ones, not white seen through', () => {
        for (const grey of ['--soft:#bdbdbd', '--edge:#8a8a8a', '--hour:#808080', '--isl:#0c0c0c', 'color:#8f8f8f', 'background:#262626', 'background:#2a2a2a', 'background:#2c2c2c']) {
            expect(PHONE_LOOK).toContain(grey);
        }
    });

    test('a stripe is a colour of the host too', () => {
        for (const tone of ['hit', 'held']) expect(PHONE_LOOK).toMatch(new RegExp(`135deg,var\\(--elements-phone-${tone},[^)]*\\) 0 8px,var\\(--elements-phone-${tone}-stripe,`));
    });

    test('a line is used, will be used before it begins again, and left', () => {
        const day = 86400;
        expect(usageLine({ took: 20, of: 100, perDay: 15, until: 2 * day }, 'spent', 0))
            .toBe(`linear-gradient(90deg,${TOOK} 20.00%,${WILL} 20.00%,${WILL} 50.00%,${LEFT} 50.00%)`);
        expect(usageLine({ took: 20, of: 100, perDay: 15, until: 2 * day }, 'cashed-in', 0))
            .toBe(`linear-gradient(90deg,${CASHED} 20.00%,${TO_CASH} 20.00%,${TO_CASH} 50.00%,${LEFT} 50.00%)`);
        expect(usageLine({ took: 3.49, of: 3, perDay: 2, until: 2 * day }, 'spent', 0))
            .toBe(`linear-gradient(90deg,${TOOK} 100.00%,${WILL} 100.00%,${WILL} 100.00%,${LEFT} 100.00%)`);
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

    test('a press that throws before it promises anything says why too, and can be pressed again', async () => {
        const { body } = stood(phone => [source(phone, [row('one', {
            inside: p => [p.whose([], { key: 'one', says: 'Log in', label: 'log in', does: () => { throw new Error('offline'); } })],
        })])]);
        rowIn(body, 'one').querySelector<HTMLElement>('.d')!.click();
        await settled();
        expect(reads(rowIn(body, 'one').querySelector('.said'))).toBe('offline');
        expect(rowIn(body, 'one').querySelector('.d')!.classList.contains('busy')).toBe(false);
    });

    test('what was not done stays said when what waited behind it is done', async () => {
        const did: number[] = [];
        const { body } = stood(phone => [source(phone, [row('one', { inside: p => [levers(p, {
            stop: async () => { await settled(); throw new Error('not paused'); }, own: async (n) => { did.push(n); },
        })] })])]);
        rowIn(body, 'one').querySelector<HTMLElement>('.d')!.click();
        type(rowIn(body, 'one').querySelector('input')!, '7');
        await settled(); await settled(); await settled();
        expect(did).toEqual([7]);
        expect(reads(rowIn(body, 'one').querySelector('.said'))).toBe('not paused');
    });

    test('a number put back to what it was while another is carried out is carried out after it', async () => {
        const did: number[] = [];
        const { body } = stood(phone => [source(phone, [row('one', { inside: p => [levers(p, {
            stop: async () => {}, own: async (n) => { await settled(); did.push(n); },
        })] })])]);
        type(rowIn(body, 'one').querySelector('input')!, '20');
        type(rowIn(body, 'one').querySelector('input')!, '10');
        await settled(); await settled(); await settled();
        expect(did).toEqual([20, 10]);
    });

    test('what is brought back while a press is carried out is not lost', async () => {
        const did: string[] = [];
        const { body } = stood(phone => [source(phone, [row('one', { inside: p => [
            p.whose([], { key: 'one', says: 'Log in', label: 'log in', does: settled as () => Promise<void> }),
            p.handBack({ key: 'one', way: 'out', href: 'https://example.com', placeholder: 'code', label: 'code', does: async (said) => { did.push(said); } }),
        ] })])]);
        rowIn(body, 'one').querySelector<HTMLElement>('.d')!.click();
        type(rowIn(body, 'one').querySelector('input')!, 'abc');
        await settled(); await settled();
        expect(did).toEqual(['abc']);
    });

    test('nothing there is to use is a line still: full once anything is used', () => {
        expect(usageLine({ took: 0, of: 0, perDay: 0, until: 0 }, 'spent', 0)).toContain(`${TOOK} 0.00%`);
        expect(usageLine({ took: 1, of: 0, perDay: 0, until: 0 }, 'spent', 0)).toContain(`${TOOK} 100.00%`);
    });

    test('a source and a row of one name open apart', () => {
        const { body } = stood(phone => [phone.source({ key: 'grove', says: ['a', 'b', 'c', 'd'], rows: [row('grove'), row('two'), row('three')] })]);
        body.querySelector<HTMLElement>('.name')!.click();
        expect(isOpen(body, 'grove')).toBe(false);
        expect(body.querySelector<HTMLElement>('.source > .fold')!.inert).toBe(false);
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
    test('a row in a row behind its source is opened with everything around it, and stays so drawn again', async () => {
        let n = 1;
        const { body, phone } = stood(p => [source(p, [row('one'), row('two'), row('garden', { quiet: true, inside: q => q.rows([row('out')]) })])], () => n);
        phone.open('out');
        const stands = () => [isOpen(body, 'garden'), isOpen(body, 'out'), !!rowIn(body, 'out').closest('[inert]')];
        expect(stands()).toEqual([true, true, false]);
        const was = rowIn(body, 'out');
        n = 2;
        // 「[Opus 5.6] Nothing is drawn again from under a fold that moves (OPENS_MS).」
        await new Promise(resolve => setTimeout(resolve, 600));
        phone.draw();
        expect(rowIn(body, 'out')).not.toBe(was);
        expect(stands()).toEqual([true, true, false]);
    });

    test('a press in a row in a row that is not done is said there, not in the row around it', async () => {
        const { body } = stood(p => [source(p, [row('garden', { inside: q => q.rows([row('out', { inside: r => [r.levers({
            more: { key: 'out', says: '+10', label: 'ten more', does: async () => { throw new Error('the node is away'); } },
            own: { key: 'out', stands: '32', label: 'its own', does: async () => {} },
        })] })]) })])]);
        rowIn(body, 'out').querySelector<HTMLElement>('.a')!.click();
        await settled();
        expect([...body.querySelectorAll('.said')].map(el => [reads(el), el.closest<HTMLElement>('.row')!.dataset.row])).toEqual([['the node is away', 'out']]);
    });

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

    test('a row behind a bar opens with the bar and its source, and stays open when drawn again', () => {
        let n = 1;
        const { body, phone } = stood(p => [p.source({ key: 'week', says: ['a', 'b', 'c', 'd'], rows: [row('one')], last: [p.bar('logins', 'Logins', [row('orchard')])] })], () => n);
        phone.open('orchard');
        const shut = () => !!rowIn(body, 'orchard').closest('[inert]');
        expect([isOpen(body, 'orchard'), shut()]).toEqual([true, false]);
        n = 2;
        phone.draw();
        expect(shut()).toBe(false);
    });

    // "i want that but for Net, Net Egress in this case,"
    // "when i tap qntx-506807 / i expect to see two more rows, Net In, Net Out"
    // 「[Opus 5.6] A row opens onto rows of its own, each opening in it.」
    test('a row opens onto rows, and one of them opens while it stays open', () => {
        const { body } = stood(phone => [source(phone, [row('garden', { inside: p => p.rows([row('in'), row('out')]) })])]);
        rowIn(body, 'garden').querySelector<HTMLElement>('.head')!.click();
        rowIn(body, 'in').querySelector<HTMLElement>('.head')!.click();
        expect(['garden', 'in', 'out'].map(key => isOpen(body, key))).toEqual([true, true, false]);
        rowIn(body, 'out').querySelector<HTMLElement>('.head')!.click();
        expect(['garden', 'in', 'out'].map(key => isOpen(body, key))).toEqual([true, false, true]);
    });

    test('rows in a row are each drawn to their own most', () => {
        const { body } = stood(phone => [source(phone, [row('garden', { inside: p => p.rows([row('in', { shows: { hours: [900, 900] }}), row('out', { shows: { hours: [5, 5] } })]) })])]);
        expect(['in', 'out'].map(key => rowIn(body, key).querySelector('polyline')!.getAttribute('points'))).toEqual(['0.60,2.50 99.40,2.50', '0.60,2.50 99.40,2.50']);
    });

    // "the row would be a fanout of clicking on Net Out"
    // "on net out, on the fanout, you would see the different networds so you know immediatly which one is expending"
    const fannedOut = () => stood(phone => [source(phone, [row('garden', { inside: p => p.rows([row('in'), row('out', {
        tone: 'hit', inside: net => net.rows([row('g', { tone: 'hit', shows: { hours: [900, 900] } }), row('dgn', { shows: { hours: [0, 450] } })]),
    })]) })])]);

    test('a row in a row opens onto rows, and each of them opens while both stay open', () => {
        const { body } = fannedOut();
        for (const key of ['garden', 'out', 'g']) rowIn(body, key).querySelector<HTMLElement>('.head')!.click();
        expect(['garden', 'out', 'g', 'dgn'].map(key => isOpen(body, key))).toEqual([true, true, true, false]);
        rowIn(body, 'dgn').querySelector<HTMLElement>('.head')!.click();
        expect(['garden', 'out', 'g', 'dgn'].map(key => isOpen(body, key))).toEqual([true, true, false, true]);
    });

    test('the rows a row in a row opens onto are drawn to the most of them all', () => {
        const { body } = fannedOut();
        expect(['g', 'dgn'].map(key => rowIn(body, key).querySelector('polyline')!.getAttribute('points'))).toEqual(['0.60,2.50 99.40,2.50', '0.60,26.50 99.40,14.50']);
    });

    test('a row that is not hit is not red in one that is', () => {
        const red = PHONE_LOOK.split('\n').filter(line => line.startsWith('.hit') && line.includes('.graph') && line.includes('{')).map(line => line.slice(0, line.indexOf('{')).split('::')[0]!);
        const { body } = fannedOut();
        const graphOf = (key: string) => rowIn(body, key).querySelector('.head .graph')!;
        expect(red.length).toBeGreaterThan(0);
        expect(red.some(one => graphOf('g').matches(one))).toBe(true);
        expect(red.some(one => graphOf('dgn').matches(one))).toBe(false);
    });

    test('going to a row in a row in a row opens all it is in', () => {
        const { body, phone } = fannedOut();
        phone.open('dgn');
        expect(['garden', 'out', 'g', 'dgn'].map(key => isOpen(body, key))).toEqual([true, true, false, true]);
    });

    test('levers with nothing to stop are more and its own number', () => {
        const { body } = stood(phone => [source(phone, [row('one', { inside: p => [p.levers({
            more: { key: 'one', says: '+10', label: 'ten more', does: async () => {} },
            own: { key: 'one', stands: '32', label: 'its own', does: async () => {} },
        })] })])]);
        const four = body.querySelector<HTMLElement>('.four')!;
        expect([...four.querySelectorAll('button')].map(reads)).toEqual(['+10']);
        expect(four.querySelector('.value')!.classList.contains('to-the-end')).toBe(true);
    });

    test('each of two lists keeps its own show more', () => {
        const lines = ['a', 'b'].map(key => ({ key, title: key, number: '1', whole: key }));
        const { body } = stood(p => [p.list('one', lines, 1), p.list('two', lines, 1)]);
        const [one, two] = [...body.querySelectorAll<HTMLElement>('button.more')];
        one!.click(); two!.click();
        expect([one, two].map(reads)).toEqual(['show less', 'show less']);
        one!.click();
        expect([one, two].map(reads)).toEqual(['show more', 'show less']);
        expect([...body.querySelectorAll<HTMLElement>('.why > .fold')].filter(el => el.querySelector('.one')).map(el => el.inert)).toEqual([true, false]);
    });

    test('hours behind a bar are drawn to their own most, as a source\'s are', () => {
        const { body } = stood(p => [p.card([p.bar('b', 'B', [row('one', { shows: { hours: [5, 5] } })])])]);
        expect(rowIn(body, 'one').querySelector('polyline')!.getAttribute('points')).toBe('0.60,2.50 99.40,2.50');
    });
});

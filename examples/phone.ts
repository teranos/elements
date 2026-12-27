// 「[Opus 5.6] Phone specimen: Molybdenum, the next element after Niobium, on a page of its own (/phone). It rests in the tray and」
// 「[Opus 5.6] opens as a phone's screen, drawn by @teranos/elements/phone from words and numbers alone. Nothing here is counted.」

import { configureElements } from '../config';
import { tray } from '../tray/tray';
import type { Element } from '../element';
import { phoneFrom, type PhoneRow } from '../phone';

function renderPhoneSpecimen(): void {
    const item: Element = {
        id: 'phone-specimen',
        title: 'Molybdenum',
        symbol: 'Mo',
        color: '#000000',
        renderContent: () => {
            const host = document.createElement('div');
            const until = Date.now() / 1000 + 2 * 86400;
            let ceiling = 3;
            let paused = false;
            let sent = 11;
            const grove = (): PhoneRow => ({
                key: 'grove', name: 'grove', number: '$3.49',
                tone: paused ? 'held' : ceiling <= 3.49 ? 'hit' : '',
                shows: { line: { took: 3.49, of: ceiling, perDay: 0.2, until }, means: 'spent' },
                inside: phone => [
                    phone.limit(`$3.49/$${ceiling.toFixed(2)}`, 'this week'),
                    phone.list('grove', [{ key: 'build', title: 'build', number: '$1.88', whole: '10 jobs, up to 49 minutes each' }]),
                    phone.levers({
                        more: { key: 'grove', says: '+$0.50', label: '$0.50 more this week for grove', does: async () => { ceiling += 0.5; } },
                        own: { key: 'grove', stands: ceiling.toFixed(2), after: '/week', label: 'grove a week in dollars', does: async (n) => { ceiling = n; } },
                        stop: { key: 'grove', says: paused ? 'Resume' : 'Pause', label: `${paused ? 'Resume' : 'Pause'} grove`, does: async () => { paused = !paused; } },
                    }),
                ],
            });
            const phone = phoneFrom(host, {
                stands: () => [ceiling, paused, sent],
                draws: it => [
                    it.heading('Spent'),
                    it.source({
                        key: 'spent', says: ['garden', '$0.72 per day', '$3.98/$20.00', 'lasts to 1 Jan'],
                        rows: [grove(), { key: 'shelf', name: 'shelf', number: '$0.45', shows: { line: { took: 0.45, of: 3, perDay: 0.4, until }, means: 'spent' }, inside: phone => phone.rows([
                            { key: 'in', name: 'In', number: '190 MB', shows: { hours: [9, 4, 0, 0, 132, 20, 0, 0, 1, 2, 3, 4] }, inside: way => [way.limit('190 MB', 'today')] },
                            {
                                key: 'out', name: 'Out', number: '11 MB', tone: sent <= 11 ? 'hit' : '', shows: { hours: [1, 0, 0, 0, 2, 1, 0, 0, 1, 2, 1, 1] },
                                inside: way => way.rows([
                                    {
                                        key: 'out g', name: 'g', number: '11 MB', tone: sent <= 11 ? 'hit' : '', shows: { hours: [1, 0, 0, 0, 2, 1, 0, 0, 1, 2, 1, 1] },
                                        inside: net => [net.limit(`11/${sent} MB`, 'today'), net.levers({
                                            more: { key: 'out g', says: '+10 MB', label: '10 MB more today for g', does: async () => { sent += 10; } },
                                            own: { key: 'out g', stands: String(sent), after: ' MB/day', label: 'g, MB a day', does: async (n) => { sent = n; } },
                                        })],
                                    },
                                    { key: 'out dgn', name: 'dgn', number: '0 MB', shows: { hours: Array<number>(12).fill(0) }, inside: net => [net.limit('0/32 MB', 'today')] },
                                ]),
                            },
                        ]) }],
                    }),
                    it.heading('Counted'),
                    it.source({
                        key: 'counted', says: ['Errors', '26 per day', '1259/2000', 'lasts to 11 Jan'],
                        rows: [{ key: 'node', name: 'node', number: '26', shows: { hours: [0, 0, 0, 1, 3, 0, 0, 0, 1, 0, 1, 1, 1, 7, 3, 1, 0, 0, 1, 0, 4, 1, 0, 1] } }],
                    }),
                    it.heading('Cashed in'),
                    it.source({
                        key: 'cashed-in', says: ['Week', 'at current rate', '9/100%', '73% left after reset'], alarm: true,
                        rows: [{ key: 'all', name: 'All models', number: '+4%', shows: { line: { took: 9, of: 100, perDay: 9, until }, means: 'cashed-in' } }],
                        last: [it.bar('logins', 'Logins', [{ key: 'orchard', name: 'orchard', number: '2 Nov', shows: { stamp: 'Valid until:', tone: 'valid' } }])],
                    }),
                ],
            });
            phone.draw();
            return host;
        },
    };
    tray.add(item);
}

configureElements({ windowBorderRadius: '0', dotSymbol: true });
tray.init();
renderPhoneSpecimen();

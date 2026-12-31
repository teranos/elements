import { configureElements } from '../config';
import { tray } from '../tray/tray';
import { renderPlacementSpecimen } from './placement';
import { renderBorderSpecimen } from './border';
import { renderTooltipSpecimen } from './tooltip';
import { renderButtonSpecimen } from './button';
import { renderPanelSpecimen } from './panel';
import { renderSparklineSpecimen } from './sparkline';
import { renderFieldSpecimen } from './field';
import { renderApproveSpecimen } from './approve';
import { renderTableSpecimen } from './table';
import { renderUsersSpecimen, renderUsersCompactSpecimen } from './users';
import { renderChatSpecimen } from './chat';
import { renderLateSpecimen } from './late';
import { renderSpawnSpecimen } from './spawn';
import { renderSwitchSpecimen } from './switch';
import { renderUsageSpecimen } from './usage';
import { renderChronographSpecimen } from './chronograph';
import { renderRequiredSpecimen } from './required';
import { renderAskedSpecimen } from './asked';
import { renderImageSpecimen, renderPicturesOnCanvas, renderPicturesSpecimen } from './image';

// 「[Opus 5.5] What is open is kept in this browser, so a reload comes back where it was left.」
// "What I think is a fair expectation is to come back where you left off"
const OPEN = 'elements-examples-open';
const kept = (): string[] => {
    try { return JSON.parse(localStorage.getItem(OPEN) ?? '[]') as string[]; } catch { return []; }
};
const keep = (ids: string[]): void => {
    try { localStorage.setItem(OPEN, JSON.stringify(ids)); } catch { /* not kept: the next page opens nothing */ }
};

configureElements({
    persistence: {
        getResting: () => [],
        addResting() {},
        removeResting() {},
        getOpen: kept,
        addOpen: (id) => { if (!kept().includes(id)) keep([...kept(), id]); },
        removeOpen: (id) => keep(kept().filter((each) => each !== id)),
    },
    windowBorderRadius: '0',
    dotSymbol: true,
    // 「[Opus 5.5] Each opening, how long it took and each step, where a host sends it on: here, the console.」
    onOpened: (opening) => console.info(`[Opened] ${JSON.stringify(opening)}`),
});
tray.init();

renderPlacementSpecimen();
renderBorderSpecimen();
renderTooltipSpecimen();
renderButtonSpecimen();
// Selenium rests between the tray's Zinc and Krypton, as it does in the table.
renderFieldSpecimen();
renderPanelSpecimen();
renderChatSpecimen();
renderApproveSpecimen();
renderSparklineSpecimen();
renderTableSpecimen();
renderUsersSpecimen();
renderUsersCompactSpecimen();
renderLateSpecimen();
renderSpawnSpecimen();
renderSwitchSpecimen();
renderUsageSpecimen();
renderChronographSpecimen();
renderRequiredSpecimen();
renderAskedSpecimen();
renderImageSpecimen();
renderPicturesOnCanvas();
renderPicturesSpecimen();

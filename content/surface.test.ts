/**
 * 「[Fable 5.2] A surface an agent says, drawn: A2UI v1.0 messages as one node, with the package's own press, field and choices.」
 *
 * 「[Fable 5.2] Personas:」
 * 「[Fable 5.2] - Tim: Happy path — a question with a choice of one is drawn, chosen, and answered as A2UI's action」
 * 「[Fable 5.2] - Spike: Edge cases — a component it does not draw, a child nobody said, messages that are no surface」
 * 「[Fable 5.2] - Jenny: Complex scenarios — a field typed into, a list drawn from data, the agent saying more after」
 */

import { describe, test, expect, afterEach } from 'bun:test';
import { surfaceFrom, surfacePillFrom, ELEMENTS_CATALOG, type SurfaceAction, type SurfaceImage } from './surface';
import { MEANS, CREATES } from '../forms/press';

afterEach(() => { document.body.innerHTML = ''; });

const CATALOG = 'https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json';

const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

/** What Cumulus says to Rowan's person: valid against A2UI v1.0 at 36725ee (Ajv, 2026-11-27). */
const WHICH_FIRST = {
    version: '1.0',
    createSurface: {
        surfaceId: 'which-first',
        catalogId: CATALOG,
        components: [
            { id: 'root', component: 'Column', children: ['asks', 'choice', 'send'] },
            { id: 'asks', component: 'Text', text: 'Which do I do first?' },
            {
                id: 'choice',
                component: 'ChoicePicker',
                variant: 'mutuallyExclusive',
                options: [
                    { label: 'the split', value: 'split' },
                    { label: "the outside agent's person", value: 'person' },
                    { label: 'neither, wait for me', value: 'wait' },
                ],
                value: { '@path': '/chosen' },
            },
            {
                id: 'send',
                component: 'Button',
                child: 'send_says',
                action: { event: { name: 'chosen', context: { chosen: { '@path': '/chosen' } } } },
            },
            { id: 'send_says', component: 'Text', text: 'answer' },
        ],
        dataModel: { chosen: [] },
    },
};

function drawn(messages: unknown[], onAction?: (action: SurfaceAction) => void | Promise<void>) {
    const surface = surfaceFrom({ messages, onAction });
    document.body.appendChild(surface.element);
    return surface;
}

const option = (root: HTMLElement, says: string) =>
    Array.from(root.querySelectorAll<HTMLButtonElement>('[data-surface-option]')).find((b) => b.textContent === says)!;

describe('Tim: a question with a choice of one', () => {
    test('is one node, named for its surface, saying what was asked and each option', () => {
        const { element } = drawn([WHICH_FIRST]);
        expect(element.dataset.surface).toBe('which-first');
        expect(element.querySelector('[data-surface-component="asks"]')!.textContent).toBe('Which do I do first?');
        expect(Array.from(element.querySelectorAll('[data-surface-option]')).map((b) => b.textContent))
            .toEqual(['the split', "the outside agent's person", 'neither, wait for me']);
        expect(Array.from(element.querySelectorAll('[data-surface-option]')).map((b) => b.getAttribute('aria-pressed')))
            .toEqual(['false', 'false', 'false']);
    });

    test('its options are a list, one under another, each the whole line', () => {
        const { element } = drawn([WHICH_FIRST]);
        const group = element.querySelector<HTMLElement>('[data-surface-component="choice"] [role="group"]')!;
        expect(group.style.getPropertyValue('flex-direction')).toBe('column');
        for (const one of Array.from(group.querySelectorAll<HTMLElement>('[data-surface-option]'))) {
            expect(one.style.getPropertyValue('width')).toBe('100%');
            expect(one.style.getPropertyValue('text-align')).toBe('left');
            // 「[Fable 5.2] Its box is its own: the package's fit does not make it as narrow as its words (fit.ts).」
            expect(one.dataset.ownBox).toBe('');
        }
    });

    test('its button is the package\'s press, saying what its child says', () => {
        const { element } = drawn([WHICH_FIRST]);
        const press = element.querySelector<HTMLButtonElement>('[data-press="which-first-send"]')!;
        expect(press.querySelector('[data-face="title"]')!.textContent).toBe('answer');
    });

    test('an option taken is the one chosen: another taken, the first is let go', () => {
        const { element } = drawn([WHICH_FIRST]);
        option(element, 'the split').click();
        expect(option(element, 'the split').getAttribute('aria-pressed')).toBe('true');
        option(element, 'neither, wait for me').click();
        expect(option(element, 'the split').getAttribute('aria-pressed')).toBe('false');
        expect(option(element, 'neither, wait for me').getAttribute('aria-pressed')).toBe('true');
    });

    test('answered, the host is handed A2UI\'s action, what was chosen in its context', async () => {
        const told: SurfaceAction[] = [];
        const { element } = drawn([WHICH_FIRST], (action) => { told.push(action); });
        option(element, 'the split').click();
        element.querySelector<HTMLButtonElement>('[data-press="which-first-send"]')!.click();
        await settled();
        expect(told.length).toBe(1);
        expect(told[0].name).toBe('chosen');
        expect(told[0].surfaceId).toBe('which-first');
        expect(told[0].sourceComponentId).toBe('send');
        expect(told[0].context).toEqual({ chosen: ['split'] });
        expect(new Date(told[0].timestamp).toISOString()).toBe(told[0].timestamp);
    });

    test('nothing is sent anywhere by choosing: only the press tells the host', async () => {
        const told: SurfaceAction[] = [];
        const { element } = drawn([WHICH_FIRST], (action) => { told.push(action); });
        option(element, 'the split').click();
        await settled();
        expect(told.length).toBe(0);
    });
});

/** "One PR left for you": what an agent says when a merge waits on its person. Valid against A2UI v1.0 with catalog/v1/catalog.json. */
const ONE_PR_LEFT = (press: Record<string, unknown> = {}) => ({
    version: '1.0',
    createSurface: {
        surfaceId: 'one-pr-left',
        catalogId: ELEMENTS_CATALOG,
        components: [
            { id: 'root', component: 'Row', children: ['says', 'merge'] },
            { id: 'says', component: 'Text', text: 'PR #27 moves the lock to main.' },
            {
                id: 'merge', component: 'Press', text: 'merge', again: 'PR #27 is merged',
                action: { event: { name: 'merge', context: { repository: 'example/home', number: 27 } } },
                ...press,
            },
        ],
    },
});

// "To be clear that you're arming the button and can then press to confirm"
describe('Tim: a press of two stages, from the package\'s own catalog', () => {
    const merge = (root: HTMLElement) => root.querySelector<HTMLButtonElement>('[data-press="one-pr-left-merge"]')!;
    /** A colour as this DOM writes it back. */
    const colour = (said: string) => { const probe = document.createElement('i'); probe.style.setProperty('background-color', said); return probe.style.getPropertyValue('background-color'); };

    test('says what it says, in its own text', () => {
        const { element } = drawn([ONE_PR_LEFT()]);
        expect(merge(element).querySelector('[data-face="title"]')!.textContent).toBe('merge');
        expect(merge(element).dataset.stage).toBe('rest');
    });

    test('pressed once, it is armed and says beside it what the second press does; the agent is told nothing', async () => {
        const told: SurfaceAction[] = [];
        const { element } = drawn([ONE_PR_LEFT()], (action) => { told.push(action); });
        merge(element).click();
        await settled();
        expect(merge(element).dataset.stage).toBe('armed');
        expect(element.querySelector('[data-press-again="one-pr-left-merge"]')!.textContent).toBe('again: PR #27 is merged');
        expect(told.length).toBe(0);
    });

    test('pressed again, the agent is told, with what it asked to be told', async () => {
        const told: SurfaceAction[] = [];
        const { element } = drawn([ONE_PR_LEFT()], (action) => { told.push(action); });
        merge(element).click();
        merge(element).click();
        await settled();
        expect(told.map((a) => [a.name, a.sourceComponentId, a.context])).toEqual([['merge', 'merge', { repository: 'example/home', number: 27 }]]);
        expect(merge(element).dataset.stage).toBe('rest');
    });

    test('with no again, one press tells the agent', async () => {
        const told: SurfaceAction[] = [];
        const { element } = drawn([ONE_PR_LEFT({ again: undefined })], (action) => { told.push(action); });
        merge(element).click();
        await settled();
        expect(told.length).toBe(1);
    });

    test('a second press that cannot be undone, or that creates, is the package\'s press of that kind', () => {
        const red = drawn([ONE_PR_LEFT({ irrevocable: true })]).element;
        merge(red).click();
        expect(merge(red).style.getPropertyValue('background-color')).toBe(colour(MEANS.no));
        document.body.innerHTML = '';
        const green = drawn([ONE_PR_LEFT({ creates: true })]).element;
        merge(green).click();
        expect(merge(green).style.getPropertyValue('background-color')).toBe(colour(CREATES.fill));
    });

    test('the basic catalog\'s components are drawn under the package\'s catalog too', () => {
        const { element } = drawn([ONE_PR_LEFT()]);
        expect(element.querySelector('[data-surface-component="says"]')!.textContent).toBe('PR #27 moves the lock to main.');
    });
});

describe('Spike: a press the catalog does not allow', () => {
    test('one that cannot be undone, or creates, with no second stage to say so, is said in place', () => {
        const { element } = drawn([ONE_PR_LEFT({ again: undefined, irrevocable: true })]);
        expect(element.querySelector('[data-press]')).toBeNull();
        expect(element.querySelector('[data-surface-undrawn="Press"]')!.textContent).toBe('Press that cannot be undone, or creates, with no again is not drawn');
    });

    test('a Press on a surface of the basic catalog is said in place: that catalog has none', () => {
        const message = ONE_PR_LEFT();
        const { element } = drawn([{ ...message, createSurface: { ...message.createSurface, catalogId: CATALOG } }]);
        expect(element.querySelector('[data-surface-undrawn="Press"]')!.textContent).toBe('Press is not drawn yet');
    });

    test('a component that names the package\'s catalog itself is drawn on a surface of the basic one', () => {
        const message = ONE_PR_LEFT();
        const components = message.createSurface.components.map((c) => (c.component === 'Press' ? { ...c, '@catalogId': ELEMENTS_CATALOG } : c));
        const { element } = drawn([{ ...message, createSurface: { ...message.createSurface, catalogId: CATALOG, components } }]);
        expect(element.querySelector('[data-press="one-pr-left-merge"]')).not.toBeNull();
    });

    test('a component of a catalog nobody draws is said in place', () => {
        const { element } = drawn([{
            version: '1.0',
            createSurface: { surfaceId: 's', catalogId: 'example.com:theirs', components: [{ id: 'root', component: 'Text', text: 'hello' }] },
        }]);
        expect(element.textContent).toBe('Text is not drawn yet');
    });
});

describe('Spike: what is no surface, or not drawn', () => {
    test('a component it does not draw is said in place, and the rest is drawn', () => {
        const { element } = drawn([{
            version: '1.0',
            createSurface: {
                surfaceId: 's', catalogId: CATALOG,
                components: [
                    { id: 'root', component: 'Column', children: ['a', 'b'] },
                    { id: 'a', component: 'Tabs', value: 3, max: 10 },
                    { id: 'b', component: 'Text', text: 'still here' },
                ],
            },
        }]);
        const undrawn = element.querySelector<HTMLElement>('[data-surface-undrawn]')!;
        expect(undrawn.dataset.surfaceUndrawn).toBe('Tabs');
        expect(undrawn.textContent).toBe('Tabs is not drawn yet');
        expect(element.querySelector('[data-surface-component="b"]')!.textContent).toBe('still here');
    });

    test('a child nobody said is said in place', () => {
        const { element } = drawn([{
            version: '1.0',
            createSurface: { surfaceId: 's', catalogId: CATALOG, components: [{ id: 'root', component: 'Row', children: ['ghost'] }] },
        }]);
        expect(element.querySelector('[data-surface-undrawn]')!.textContent).toBe('ghost was not said');
    });

    test('a component that holds itself is said in place, not drawn forever', () => {
        const { element } = drawn([{
            version: '1.0',
            createSurface: { surfaceId: 's', catalogId: CATALOG, components: [{ id: 'root', component: 'Column', children: ['root'] }] },
        }]);
        expect(element.querySelector('[data-surface-undrawn]')!.textContent).toBe('root holds itself');
    });

    test('an obscured field is never drawn as plain text', () => {
        const { element } = drawn([{
            version: '1.0',
            createSurface: {
                surfaceId: 's', catalogId: CATALOG,
                components: [{ id: 'root', component: 'TextField', label: 'Password', value: { '@path': '/p' }, variant: 'obscured' }],
                dataModel: { p: 'hunter2' },
            },
        }]);
        expect(element.querySelector('input, textarea')).toBeNull();
        expect(element.textContent).toBe('TextField obscured is not drawn yet');
    });

    test('a button that calls a function is said in place: a press that does nothing is not drawn', () => {
        const { element } = drawn([{
            version: '1.0',
            createSurface: {
                surfaceId: 's', catalogId: CATALOG,
                components: [
                    { id: 'root', component: 'Button', child: 't', action: { functionCall: { '@call': 'openUrl', args: { url: 'https://example.com' } } } },
                    { id: 't', component: 'Text', text: 'open' },
                ],
            },
        }]);
        expect(element.querySelector('[data-press]')).toBeNull();
        expect(element.textContent).toBe('Button with a function call is not drawn yet');
    });

    test('messages that create no surface are refused', () => {
        expect(() => surfaceFrom({ messages: [] })).toThrow('a surface is created: no message says createSurface');
        expect(() => surfaceFrom({ messages: [{ version: '1.0', updateDataModel: { surfaceId: 's', value: {} } }] }))
            .toThrow('surface s is told something before it is created');
    });

    test('a message of another version, or for another surface, is refused, and nothing of the list is drawn', () => {
        expect(() => surfaceFrom({ messages: [{ ...WHICH_FIRST, version: '0.9' }] })).toThrow('a surface speaks A2UI 1.0, and message 0 says 0.9');
        const { element, say } = drawn([WHICH_FIRST]);
        expect(() => say([
            { version: '1.0', updateDataModel: { surfaceId: 'which-first', path: '/chosen', value: ['wait'] } },
            { version: '1.0', updateDataModel: { surfaceId: 'another', value: {} } },
        ])).toThrow('this surface is which-first, and message 1 is for another');
        expect(option(element, 'neither, wait for me').getAttribute('aria-pressed')).toBe('false');
    });

    test('what the host could not do with an action is said beside the press', async () => {
        const { element } = drawn([WHICH_FIRST], () => { throw new Error('Rowan is not reached'); });
        element.querySelector<HTMLButtonElement>('[data-press="which-first-send"]')!.click();
        await settled();
        expect(element.querySelector('[data-press-said="which-first-send"]')!.textContent).toBe('Rowan is not reached');
    });
});

// "Go ahead, start with CheckBox"
// "That's a toggle, not a checkbox"
const TOLD = (check: Record<string, unknown>, dataModel: Record<string, unknown> = {}) => ({
    version: '1.0',
    createSurface: {
        surfaceId: 'told', catalogId: CATALOG,
        components: [
            { id: 'root', component: 'Column', children: ['harbour', 'send'] },
            { id: 'harbour', component: 'CheckBox', ...check },
            { id: 'send', component: 'Button', child: 'send_says', action: { event: { name: 'kept', context: { harbour: { '@path': '/harbour' } } } } },
            { id: 'send_says', component: 'Text', text: 'keep' },
        ],
        dataModel,
    },
});
const boxIn = (root: HTMLElement) => root.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
const ticked = (root: HTMLElement) => boxIn(root).checked;

describe('Tim: a CheckBox is a box to tick, and its label after it', () => {
    const AT_PATH = { label: 'Harbour is told', value: { '@path': '/harbour' } };

    test('it is a checkbox and no switch, its label on screen after it and what it is called', () => {
        const { element } = drawn([TOLD(AT_PATH, { harbour: true })]);
        const said = element.querySelector<HTMLElement>('[data-surface-component="harbour"]')!;
        expect(said.querySelector('[role="switch"]')).toBeNull();
        expect(ticked(said)).toBe(true);
        const label = boxIn(said).labels![0];
        expect(label.dataset.checkbox).toBe('told-harbour');
        expect(label.textContent).toBe('Harbour is told');
        expect(boxIn(said).nextElementSibling!.textContent).toBe('Harbour is told');
    });

    test('ticked or unticked, and nothing is sent until a press tells the host', async () => {
        const told: SurfaceAction[] = [];
        const { element } = drawn([TOLD(AT_PATH, { harbour: true })], (action) => { told.push(action); });
        boxIn(element).click();
        await settled();
        expect(ticked(element)).toBe(false);
        expect(told).toEqual([]);
        element.querySelector<HTMLButtonElement>('[data-press="told-send"]')!.click();
        await settled();
        expect(told[0].context).toEqual({ harbour: false });
    });

    test('its label pressed is the box pressed, once', async () => {
        const { element } = drawn([TOLD(AT_PATH, { harbour: false })]);
        (boxIn(element).nextElementSibling as HTMLElement).click();
        await settled();
        expect(ticked(element)).toBe(true);
    });

    test('a value said outright is where it starts, and it is still ticked and unticked', async () => {
        const { element } = drawn([TOLD({ label: 'Harbour is told', value: true })]);
        expect(ticked(element)).toBe(true);
        boxIn(element).click();
        await settled();
        expect(ticked(element)).toBe(false);
    });
});

describe('Spike: a CheckBox that does not say which it is', () => {
    test('data that says nothing yet is unticked, and a press writes it', async () => {
        const { element } = drawn([TOLD({ label: 'Harbour is told', value: { '@path': '/harbour' } })]);
        expect(ticked(element)).toBe(false);
        boxIn(element).click();
        await settled();
        expect(ticked(element)).toBe(true);
    });

    test('with no label it is said in place', () => {
        const { element } = drawn([TOLD({ value: true })]);
        expect(boxIn(element)).toBeNull();
        expect(element.querySelector('[data-surface-undrawn="CheckBox"]')!.textContent).toBe('CheckBox with no label is not drawn yet');
    });

    test('a label its data says later draws it then', () => {
        const { element, say } = drawn([TOLD({ label: { '@path': '/says' }, value: true })]);
        expect(boxIn(element)).toBeNull();
        say([{ version: '1.0', updateDataModel: { surfaceId: 'told', path: '/says', value: 'Harbour is told' } }]);
        expect(boxIn(element).labels![0].textContent).toBe('Harbour is told');
    });

    test('a function call for its value is said in place, never drawn as unticked', () => {
        const { element } = drawn([TOLD({ label: 'Harbour is told', value: { '@call': 'not', args: {} } })]);
        expect(boxIn(element)).toBeNull();
        expect(element.querySelector('[data-surface-undrawn="CheckBox"]')!.textContent).toBe('CheckBox with a function call is not drawn yet');
    });

    test('a value neither true nor false is said in place, and drawn once it is one', () => {
        const { element, say } = drawn([TOLD({ label: 'Harbour is told', value: { '@path': '/harbour' } }, { harbour: 'yes' })]);
        expect(boxIn(element)).toBeNull();
        expect(element.querySelector('[data-surface-undrawn="CheckBox"]')!.textContent).toBe('CheckBox that is neither true nor false is not drawn');
        say([{ version: '1.0', updateDataModel: { surfaceId: 'told', path: '/harbour', value: true } }]);
        expect(ticked(element)).toBe(true);
        say([{ version: '1.0', updateDataModel: { surfaceId: 'told', path: '/harbour', value: 'no' } }]);
        expect(boxIn(element)).toBeNull();
    });
});

describe('Jenny: a CheckBox whose agent says more', () => {
    test('the same box follows what the agent says of it, its label with it', () => {
        const { element, say } = drawn([TOLD({ label: { '@path': '/says' }, value: { '@path': '/harbour' } }, { harbour: true, says: 'Harbour is told' })]);
        const before = boxIn(element);
        say([{ version: '1.0', updateDataModel: { surfaceId: 'told', value: { harbour: false, says: 'Harbour is told first' } } }]);
        expect(boxIn(element)).toBe(before);
        expect(ticked(element)).toBe(false);
        expect(boxIn(element).labels![0].textContent).toBe('Harbour is told first');
    });

    test('one each of a list drawn from data, and a press ticks its own alone', async () => {
        const { element } = drawn([{
            version: '1.0',
            createSurface: {
                surfaceId: 'beds', catalogId: CATALOG,
                components: [
                    { id: 'root', component: 'List', children: { path: '/beds', componentId: 'bed' } },
                    { id: 'bed', component: 'CheckBox', label: { '@path': 'name' }, value: { '@path': 'watered' } },
                ],
                dataModel: { beds: [{ name: 'Garden', watered: false }, { name: 'Shed', watered: false }] },
            },
        }]);
        const [garden, shed] = Array.from(element.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
        shed.click();
        await settled();
        expect([garden, shed].map((b) => [b.labels![0].textContent, b.checked]))
            .toEqual([['Garden', false], ['Shed', true]]);
        expect(garden.labels![0].dataset.checkbox).not.toBe(shed.labels![0].dataset.checkbox);
    });
});

describe('Jenny: fields, lists, and an agent that says more', () => {
    const NOTE = {
        version: '1.0',
        createSurface: {
            surfaceId: 'note', catalogId: CATALOG,
            components: [
                { id: 'root', component: 'Column', children: ['why', 'who', 'send'] },
                { id: 'why', component: 'TextField', label: 'Why', value: { '@path': '/why' }, variant: 'longText' },
                { id: 'who', component: 'ChoicePicker', label: 'Who is told', variant: 'multipleSelection', options: [{ label: 'Rowan', value: 'rowan' }, { label: 'Keeper', value: 'keeper' }], value: { '@path': '/who' } },
                { id: 'send', component: 'Button', child: 'send_says', action: { event: { name: 'noted', userMessage: { '@path': '/why' }, context: { why: { '@path': '/why' }, who: { '@path': '/who' }, kind: 'note' } } } },
                { id: 'send_says', component: 'Text', text: 'send' },
            ],
            dataModel: { why: 'because', who: ['rowan'] },
        },
    };

    test('a long text field is the package\'s field of several lines, holding what the data says', () => {
        const { element } = drawn([NOTE]);
        const field = element.querySelector<HTMLTextAreaElement>('[data-field="note-why"] textarea')!;
        expect(field.value).toBe('because');
        expect(element.querySelector('[data-field="note-why"] label')!.textContent).toBe('Why');
    });

    test('what is typed and what is chosen of many reach the host in the action, with what the agent said literally', async () => {
        const told: SurfaceAction[] = [];
        const { element } = drawn([NOTE], (action) => { told.push(action); });
        const field = element.querySelector<HTMLTextAreaElement>('[data-field="note-why"] textarea')!;
        field.value = 'because of the heron';
        field.dispatchEvent(new Event('input', { bubbles: true }));
        option(element, 'Keeper').click();
        expect(option(element, 'Rowan').getAttribute('aria-pressed')).toBe('true');
        element.querySelector<HTMLButtonElement>('[data-press="note-send"]')!.click();
        await settled();
        expect(told[0].context).toEqual({ why: 'because of the heron', who: ['rowan', 'keeper'], kind: 'note' });
        expect(told[0].userMessage).toBe('because of the heron');
    });

    test('a choice of many names what it chooses, for a screen reader and above its options', () => {
        const { element } = drawn([NOTE]);
        const group = element.querySelector<HTMLElement>('[data-surface-component="who"] [role="group"]')!;
        expect(group.getAttribute('aria-label')).toBe('Who is told');
    });

    const WAITS = {
        version: '1.0',
        createSurface: {
            surfaceId: 'waits', catalogId: CATALOG,
            components: [
                { id: 'root', component: 'List', children: { componentId: 'one', path: '/waiting' } },
                { id: 'one', component: 'Row', children: ['who', 'says'] },
                { id: 'who', component: 'Text', text: { '@path': 'who' }, variant: 'caption' },
                { id: 'says', component: 'Text', text: { '@path': 'says' } },
            ],
            dataModel: { waiting: [{ who: 'Rowan', says: 'the split is done' }, { who: 'Keeper', says: 'k is up' }] },
        },
    };

    test('a list is drawn from the data, each of its paths read from its own item', () => {
        const { element } = drawn([WAITS]);
        const rows = Array.from(element.querySelectorAll('[data-surface-component="one"]'));
        expect(rows.map((r) => r.textContent)).toEqual(['Rowanthe split is done', 'Keeperk is up']);
    });

    test('the agent saying more data, the same node says it: a text is changed where it stands, a list drawn anew', () => {
        const { element, say } = drawn([WAITS]);
        const first = element.querySelector('[data-surface-component="says"]')!;
        say([{ version: '1.0', updateDataModel: { surfaceId: 'waits', path: '/waiting/0/says', value: 'the split is merged' } }]);
        expect(first.textContent).toBe('the split is merged');
        expect(first.isConnected).toBe(true);
        say([{ version: '1.0', updateDataModel: { surfaceId: 'waits', path: '/waiting', value: [{ who: 'Window', says: 'one waits' }] } }]);
        expect(Array.from(element.querySelectorAll('[data-surface-component="one"]')).map((r) => r.textContent)).toEqual(['Windowone waits']);
        expect(element.isConnected).toBe(true);
    });

    test('a value said null is gone, and components said after replace the ones they name', () => {
        const { element, say } = drawn([WHICH_FIRST]);
        say([{ version: '1.0', updateComponents: { surfaceId: 'which-first', components: [{ id: 'asks', component: 'Text', text: 'Which one, then?' }] } }]);
        expect(element.querySelector('[data-surface-component="asks"]')!.textContent).toBe('Which one, then?');
        expect(element.querySelectorAll('[data-surface-option]').length).toBe(3);
        say([{ version: '1.0', updateDataModel: { surfaceId: 'which-first', path: '/chosen', value: null } }]);
        expect(Array.from(element.querySelectorAll('[data-surface-option]')).map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false']);
    });

    test('a surface created with nothing in it is drawn when its components arrive', () => {
        const { element, say } = drawn([{ version: '1.0', createSurface: { surfaceId: 'late', catalogId: CATALOG } }]);
        expect(element.childElementCount).toBe(0);
        say([{ version: '1.0', updateComponents: { surfaceId: 'late', components: [{ id: 'root', component: 'Text', text: 'here now' }] } }]);
        expect(element.textContent).toBe('here now');
    });

    test('deleted, it holds nothing and says so; told anything after, it refuses', () => {
        const { element, say } = drawn([WHICH_FIRST]);
        say([{ version: '1.0', deleteSurface: { surfaceId: 'which-first' } }]);
        expect(element.childElementCount).toBe(0);
        expect(element.dataset.surfaceDeleted).toBe('');
        expect(() => say([{ version: '1.0', updateDataModel: { surfaceId: 'which-first', value: {} } }])).toThrow('surface which-first was deleted');
    });
});

describe('Jenny: a pull request being worked on, a surface of its own', () => {
    const tells = (path: string, value: unknown) => ({ version: '1.0', updateDataModel: { surfaceId: 'pr-27', path, value } });
    const OPENED = (approval: Record<string, unknown> = {}) => ({
        version: '1.0',
        createSurface: {
            surfaceId: 'pr-27',
            catalogId: ELEMENTS_CATALOG,
            components: [
                { id: 'root', component: 'Pill', title: { '@path': '/title' }, child: 'merge' },
                {
                    id: 'merge', component: 'Approval', title: 'Merge PR #27', says: 'Moves the lock to main.',
                    link: { label: 'GitHub', href: 'https://github.com/teranos/elements/pulls' },
                    checks: [{ name: 'TypeScript', state: { '@path': '/checks/0' } }, { name: 'Unit', state: { '@path': '/checks/1' } }],
                    options: [
                        { label: 'Merge', means: 'yes', mark: 'merge', steps: [{ says: 'merge when main CI passes', settles: 'when-ready' }, { says: 'force merge', settles: 'now' }] },
                        { label: 'Don’t merge', means: 'no', mark: 'no', steps: [{ says: 'cancel the merge' }, { says: 'definitely no' }] },
                    ],
                    merges: { label: 'main CI' },
                    value: { '@path': '/stands' },
                    settled: { '@path': '/settled' },
                    action: { event: { name: 'decided', context: { number: 27, stands: { '@path': '/stands' } } } },
                    ...approval,
                },
            ],
            dataModel: { title: 'PR #27 · 0 of 2 checks', checks: ['running', 'waiting'], settled: false },
        },
    });
    const option = (root: HTMLElement, label: string) => root.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
    const pilled = (messages: unknown[], onAction?: (action: SurfaceAction) => void) => {
        const pill = surfacePillFrom({ messages, onAction });
        document.body.appendChild(pill.element);
        return pill;
    };

    test('is a pill, named for its surface, saying at rest what its root says', () => {
        const { element } = pilled([OPENED()]);
        expect(element.dataset.form).toBe('pill');
        expect(element.dataset.elementId).toBe('pr-27');
        expect(element.dataset.surfacePill).toBe('pr-27');
        expect(element.textContent).toBe('PR #27 · 0 of 2 checks');
    });

    test('says where it stands anew as its agent says more, the same node all the way', () => {
        const pill = pilled([OPENED()]);
        pill.say([tells('/checks/0', 'done'), tells('/checks/1', 'running'), tells('/title', 'PR #27 · 1 of 2 checks')]);
        expect(pill.element.textContent).toBe('PR #27 · 1 of 2 checks');
        expect(pill.element.isConnected).toBe(true);
    });

    test('deleted by its agent, it is gone from sight', () => {
        const pill = pilled([OPENED()]);
        pill.say([{ version: '1.0', deleteSurface: { surfaceId: 'pr-27' } }]);
        expect(pill.element.hidden).toBe(true);
    });

    test('a surface whose root is no Pill is no pill', () => {
        expect(() => surfacePillFrom({ messages: [WHICH_FIRST] })).toThrow("surface which-first is no pill: its root is not the package's Pill, or says nothing");
    });

    test('what it holds is the approval: its yes and its no, drawn as every approval is', () => {
        const { element } = drawn([OPENED()]);
        expect(element.querySelector('[data-title]')!.textContent).toBe('Merge PR #27');
        expect(option(element, 'Merge')).not.toBeNull();
        expect(option(element, 'Don’t merge')).not.toBeNull();
        expect(element.querySelector('svg[data-mark="merge"]')).not.toBeNull();
    });

    test('while its checks run nothing can be decided; all done, it can', () => {
        const { element, say } = drawn([OPENED()]);
        expect(option(element, 'Merge').disabled).toBe(true);
        say([tells('/checks/0', 'done'), tells('/checks/1', 'done')]);
        expect(option(element, 'Merge').disabled).toBe(false);
    });

    test('every press is told to the agent, with what now stands; the other option sends again', async () => {
        const told: SurfaceAction[] = [];
        const { element, say } = drawn([OPENED()], (action) => { told.push(action); });
        say([tells('/checks', ['done', 'done'])]);
        option(element, 'Merge').click();
        await settled();
        option(element, 'Don’t merge').click();
        await settled();
        expect(told.map((a) => a.context)).toEqual([
            { number: 27, stands: { option: 'Merge', says: 'merge when main CI passes', settles: 'when-ready' } },
            { number: 27, stands: { option: 'Don’t merge', says: 'cancel the merge' } },
        ]);
        expect(told[0].sourceComponentId).toBe('merge');
    });

    test('the same option pressed again says its next step', async () => {
        const told: SurfaceAction[] = [];
        const { element, say } = drawn([OPENED()], (action) => { told.push(action); });
        say([tells('/checks', ['done', 'done'])]);
        option(element, 'Merge').click();
        option(element, 'Merge').click();
        await settled();
        expect(told.map((a) => (a.context.stands as { says: string }).says)).toEqual(['merge when main CI passes', 'force merge']);
        // 「[Fable 5.2] Forced, it took effect at once: nothing more can be sent.」
        expect(option(element, 'Don’t merge').disabled).toBe(true);
    });

    test('the agent saying what stood took effect, nothing more can be sent', async () => {
        const { element, say } = drawn([OPENED()]);
        say([tells('/checks', ['done', 'done'])]);
        option(element, 'Merge').click();
        await settled();
        expect(option(element, 'Don’t merge').disabled).toBe(false);
        say([tells('/settled', true)]);
        expect(option(element, 'Don’t merge').disabled).toBe(true);
    });

    // "I know agents sometimes like to put a table in their response."
    test('options that are neither yes nor no, and something to open that chooses nothing, are an approval too', () => {
        const { element } = drawn([{
            version: '1.0',
            createSurface: {
                surfaceId: 'stuck', catalogId: ELEMENTS_CATALOG,
                components: [
                    {
                        id: 'root', component: 'Approval', title: 'Agent is stuck: how to proceed?', says: 'The migration fails on 3 rows.',
                        options: [{ label: 'Skip and log' }, { label: 'Backfill' }, { label: 'Stop' }],
                        asides: [{ label: 'The 3 rows', child: 'rows' }],
                        action: { event: { name: 'decided' } },
                    },
                    { id: 'rows', component: 'Table', heads: ['id', 'email'], rows: [['4812', 'null'], ['5090', 'null']] },
                ],
            },
        }]);
        expect(['Skip and log', 'Backfill', 'Stop'].map((label) => option(element, label) !== null)).toEqual([true, true, true]);
        const aside = Array.from(element.querySelectorAll<HTMLElement>('[role="button"]')).find((b) => b.textContent === 'The 3 rows')!;
        expect(aside.getAttribute('aria-expanded')).toBe('false');
        aside.click();
        expect(aside.getAttribute('aria-expanded')).toBe('true');
        expect(Array.from(aside.querySelectorAll('td')).map((td) => td.textContent)).toEqual(['4812', 'null', '5090', 'null']);
    });

    test('an approval with one option is said in place: there is nothing to choose between', () => {
        const { element } = drawn([OPENED({ options: [{ label: 'Merge', means: 'yes' }] })]);
        expect(element.querySelector('button')).toBeNull();
        expect(element.querySelector('[data-surface-undrawn="Approval"]')!.textContent).toBe('Approval with fewer than two options is not drawn');
    });

    test('what the host could not do with a press is said under the approval', async () => {
        const { element, say } = drawn([OPENED()], () => { throw new Error('the agent is not reached'); });
        say([tells('/checks', ['done', 'done'])]);
        option(element, 'Merge').click();
        await settled();
        expect(element.querySelector('[data-surface-said="merge"]')!.textContent).toBe('the agent is not reached');
    });

    test('a Pill that is not the root is said in place', () => {
        const { element } = drawn([{
            version: '1.0',
            createSurface: {
                surfaceId: 's', catalogId: ELEMENTS_CATALOG,
                components: [{ id: 'root', component: 'Column', children: ['p'] }, { id: 'p', component: 'Pill', title: 'x', child: 'root' }],
            },
        }]);
        expect(element.querySelector('[data-surface-undrawn="Pill"]')!.textContent).toBe('Pill is the root of its surface: it is not drawn inside another');
    });
});

// "you see a line, and how much you used is red, and what's available is green, and the burn rate and date is
// like that section that you will be using is orange"
// 「[Opus 5.5] A service's usage, as the island draws it (teranos/ios-common island/shared/Shown.swift, Usage).」
const USAGE = (usage: Record<string, unknown>, more: Record<string, unknown>[] = []) => ({
    version: '1.0',
    createSurface: {
        surfaceId: 'usage', catalogId: ELEMENTS_CATALOG,
        components: [
            { id: 'root', component: 'Pill', title: 'Sentry Usage', child: 'usage' },
            { id: 'usage', component: 'Usage', ...usage },
            ...more,
        ],
    },
});
const DAY = 86400;
const part = (element: HTMLElement, which: string) =>
    parseFloat(element.querySelector<HTMLElement>(`[data-usage-part="${which}"]`)!.style.width);

describe('Tim: a service\'s usage is its line', () => {
    test('red is what was taken, orange what this rate takes before until, green what is left', () => {
        const until = Date.now() / 1000 + 10 * DAY;
        const { element } = drawn([USAGE({ name: 'Sentry Usage', took: 1000, of: 2000, perDay: 50, until })]);
        expect(part(element, 'took')).toBeCloseTo(50, 0);
        expect(part(element, 'will')).toBeCloseTo(25, 0);
        expect(part(element, 'left')).toBeCloseTo(25, 0);
        expect(element.textContent).toContain('Sentry Usage');
        expect(element.textContent).toContain('1000/2000');
        expect(element.textContent).toContain('50 per day');
    });

    test('a rate that takes what is left before until leaves no green, and says the days till quota', () => {
        const until = Date.now() / 1000 + 20 * DAY;
        const { element } = drawn([USAGE({ name: 'Sentry Usage', took: 1064, of: 2000, perDay: 221, until })]);
        expect(part(element, 'took') + part(element, 'will')).toBeCloseTo(100, 0);
        expect(part(element, 'left')).toBeCloseTo(0, 0);
        expect(element.textContent).toContain('4 days till quota');
    });

    test('a quota not hit before until says no days', () => {
        const until = Date.now() / 1000 + 10 * DAY;
        const { element } = drawn([USAGE({ name: 'Sentry Usage', took: 1346, of: 2000, perDay: 12, until })]);
        expect(element.textContent).not.toContain('till quota');
    });

    test('each thing that took it is a Sparkline under the line', () => {
        const until = Date.now() / 1000 + 10 * DAY;
        const { element } = drawn([USAGE({ name: 'Sentry Usage', took: 1, of: 2, perDay: 0, until, children: ['go', 'app'] }, [
            { id: 'go', component: 'Sparkline', name: 'qntx-go', values: [1, 7, 4, 2], rate: '7.9/h' },
            { id: 'app', component: 'Sparkline', name: 'qntx-app', values: [3, 8, 0, 0], rate: '1.3/h' },
        ])]);
        const lines = Array.from(element.querySelectorAll<HTMLElement>('[data-sparkline]'));
        expect(lines.map((l) => l.dataset.sparkline)).toEqual(['qntx-go', 'qntx-app']);
        expect(lines.every((l) => l.querySelector('svg.sparkline-line') !== null)).toBe(true);
    });
});

describe('Jenny: a Usage\'s Sparklines read as one table', () => {
    const two = () => drawn([USAGE({ name: 'Sentry Usage', took: 1, of: 2, perDay: 0, until: Date.now() / 1000 + DAY, children: ['go', 'app'] }, [
        { id: 'go', component: 'Sparkline', name: 'qntx-go', values: [1, 7, 4], rate: '7.9/h' },
        { id: 'app', component: 'Sparkline', name: 'qntx-application', values: [3, 8, 0], rate: '1.3/h' },
    ])]).element;

    test('their lines start and end together, whatever their names: one grid, the Usage\'s', () => {
        const usage = two().querySelector<HTMLElement>('[data-surface-component="usage"]')!;
        expect(usage.style.gridTemplateColumns).toBe('max-content 1fr max-content');
        const sparks = Array.from(usage.querySelectorAll<HTMLElement>('[data-sparkline]'));
        expect(sparks.map((s) => s.style.gridTemplateColumns)).toEqual(['subgrid', 'subgrid']);
    });

    test('their lines are the colour of what was used, as the island draws them', () => {
        const usage = two().querySelector<HTMLElement>('[data-surface-component="usage"]')!;
        expect(usage.style.getPropertyValue('--elements-sparkline-stroke')).toBe('var(--elements-usage-took,#fff)');
    });
});

describe('Spike: usage that cannot be drawn is said in place', () => {
    test('a Usage without took, of, perDay or until', () => {
        const { element } = drawn([USAGE({ name: 'Sentry Usage', took: 1 })]);
        expect(element.querySelector('[data-surface-undrawn="Usage"]')!.textContent).toBe('Usage without took, of, perDay or until is not drawn');
    });

    test('the catalog says Usage, with the fields the island reads', async () => {
        const catalog = await Bun.file(new URL('../catalog/v1/catalog.json', import.meta.url)).json();
        expect(catalog.$defs.anyComponent.oneOf).toContainEqual({ $ref: '#/components/Usage' });
        expect([...catalog.components.Usage.required].sort()).toEqual(['component', 'name', 'of', 'perDay', 'took', 'until']);
        expect(Object.keys(catalog.components.Usage.properties).sort())
            .toEqual(['children', 'component', 'link', 'name', 'of', 'perDay', 'took', 'until']);
    });

    test('a child of a Usage that is not a Sparkline is said in place', () => {
        const until = Date.now() / 1000 + 10 * DAY;
        const { element } = drawn([USAGE({ name: 'Sentry Usage', took: 1, of: 2, perDay: 0, until, children: ['t'] }, [
            { id: 't', component: 'Table', heads: ['a'], rows: [] },
        ])]);
        expect(element.querySelector('[data-surface-undrawn]')!.textContent).toBe('t is not a Sparkline: a Usage holds Sparklines');
    });
});

// "Yeah, and then you could say that like the sparkline should also be in the catalog, right?"
// 「[Opus 5.5] One thing's numbers over time as its line: the package's sparkline (sparkline.ts), named, with its rate.」
const SPARK = (spark: Record<string, unknown>) => ({
    version: '1.0',
    createSurface: { surfaceId: 'spark', catalogId: ELEMENTS_CATALOG, components: [{ id: 'root', component: 'Sparkline', ...spark }] },
});

describe('Tim: a Sparkline is its name, its line and its rate', () => {
    test('the island\'s line, between the name and the rate, taking the room between them', () => {
        const { element } = drawn([SPARK({ name: 'qntx-go', values: [1, 0, 4], rate: '7.9/h' })]);
        const spark = element.querySelector<HTMLElement>('[data-sparkline="qntx-go"]')!;
        expect(Array.from(spark.children).map((c) => c.textContent?.trim() || 'line')).toEqual(['qntx-go', 'line', '7.9/h']);
        expect(spark.querySelector<HTMLElement>('[data-sparkline-line]')!.style.flex).toBe('1 1 0%');
        expect(spark.querySelector('svg')!.getAttribute('preserveAspectRatio')).toBe('none');
    });

    test('given when each step is, the line says the moment under the pointer', () => {
        const { element } = drawn([SPARK({ name: 'qntx-go', values: [1, 0, 3], at: ['13:00', '14:00', '15:00'] })]);
        const line = element.querySelector('svg.sparkline-line')!;
        expect(JSON.parse(line.getAttribute('data-tooltip-series')!)).toEqual([['13:00', 1], ['14:00', 0], ['15:00', 3]]);
        expect(line.getAttribute('data-tooltip-name')).toBe('qntx-go');
    });

    test('shape bars draws a bar a step', () => {
        const { element } = drawn([SPARK({ name: 'Sentry', values: [691, 296, 156], shape: 'bars' })]);
        expect(element.querySelectorAll('[data-spark="bars"] rect').length).toBe(3);
    });
});

describe('Spike: a Sparkline with too little to draw', () => {
    test('a missing value is a gap, not a zero', () => {
        const { element } = drawn([SPARK({ name: 'qntx-app', values: [2, null, 4, 3] })]);
        expect(element.querySelector('[data-spark="line"] path')!.getAttribute('d')).toBe('M2,1 L3,4.5');
    });

    test('nothing but nothing still says its name and rate, over the faint lines alone', () => {
        const { element } = drawn([SPARK({ name: 'qntx-app', values: [0, 0, 0], rate: '0/h' })]);
        const spark = element.querySelector<HTMLElement>('[data-sparkline="qntx-app"]')!;
        expect(spark.textContent).toContain('qntx-app');
        expect(spark.querySelectorAll('[data-spark="steps"] line').length).toBe(3);
    });

    test('a Sparkline without values is said in place', () => {
        const { element } = drawn([SPARK({ name: 'qntx-go' })]);
        expect(element.querySelector('[data-surface-undrawn="Sparkline"]')!.textContent).toBe('Sparkline without values is not drawn');
    });

    // 「[Opus 5.5] CodeRabbit on #136: a count is never below nothing, so a Sparkline below it is said, not misdrawn.」
    test('a value below nothing is said in place, as the catalog allows none', async () => {
        const { element } = drawn([SPARK({ name: 'qntx-go', values: [-2, -1] })]);
        expect(element.querySelector('[data-surface-undrawn="Sparkline"]')!.textContent).toBe('Sparkline with a value below 0 is not drawn');
        const catalog = await Bun.file(new URL('../catalog/v1/catalog.json', import.meta.url)).json();
        expect(catalog.components.Sparkline.properties.values.items.minimum).toBe(0);
    });

    test('the catalog says Sparkline', async () => {
        const catalog = await Bun.file(new URL('../catalog/v1/catalog.json', import.meta.url)).json();
        expect(catalog.$defs.anyComponent.oneOf).toContainEqual({ $ref: '#/components/Sparkline' });
        expect([...catalog.components.Sparkline.required].sort()).toEqual(['component', 'name', 'values']);
        expect(Object.keys(catalog.components.Sparkline.properties).sort()).toEqual(['at', 'component', 'name', 'rate', 'shape', 'values']);
    });
});

// "its more important to me that laye actually gets it"
// 「[Opus 5.5] Every mark the catalog lets an agent say is one the package draws, and none it draws goes unsaid:」
// 「[Opus 5.5] laye says 'later' on what it puts off, and the island draws it (teranos/ios-common island/shared/Shown.swift).」
describe('Spike: the catalog\'s marks and the drawn ones are one list', () => {
    test('each mark an option may say is drawn, and each drawn mark may be said', async () => {
        const { MARKS } = await import('../approvals/approvals');
        const catalog = await Bun.file(new URL('../catalog/v1/catalog.json', import.meta.url)).json();
        const said: string[] = catalog.components.Approval.properties.options.items.properties.mark.enum;
        expect([...said].sort()).toEqual(Object.keys(MARKS).sort());
        expect(said).toContain('later');
    });
});

// "So how could you cohere"
// 「[Opus 5.5] The catalog's own messages (catalog/v1/examples/): what Zirconium draws, and what the island draws in」
// 「[Opus 5.5] the iPhone Simulator (teranos/ios-common ci/island-draw), from the same file at a pinned commit. Each」
// 「[Opus 5.5] says only what the catalog says, and is drawn whole.」
describe('Jenny: the catalog\'s examples are said as the catalog says, and drawn whole', () => {
    const folder = new URL('../catalog/v1/examples/', import.meta.url);
    const names = Array.from(new Bun.Glob('*.json').scanSync(folder.pathname)).sort();

    test('there are examples, the island\'s among them', () => {
        expect(names).toContain('usage.json');
    });

    test('the island\'s is said as remote-notification-service carries it: a Pill holding the Usage', async () => {
        const message = await Bun.file(new URL('usage.json', folder)).json();
        const root = message.createSurface.components.find((c: { id: string }) => c.id === 'root');
        expect([root.component, message.createSurface.components.find((c: { id: string }) => c.id === root.child).component]).toEqual(['Pill', 'Usage']);
    });

    for (const name of names) {
        test(`${name}: each component is the catalog's, with what the catalog requires of it`, async () => {
            const catalog = await Bun.file(new URL('../catalog/v1/catalog.json', import.meta.url)).json();
            const message = await Bun.file(new URL(name, folder)).json();
            expect(message.createSurface.catalogId).toBe(ELEMENTS_CATALOG);
            for (const c of message.createSurface.components) {
                const said = catalog.components[c.component];
                expect(said, `${c.id} is a ${c.component}, which the catalog does not say`).toBeDefined();
                for (const field of said.required) expect(c[field], `${c.id} has no ${field}`).toBeDefined();
                for (const field of Object.keys(c).filter((k) => k !== 'id')) {
                    expect(said.properties[field], `${c.id} says ${field}, which a ${c.component} has not`).toBeDefined();
                }
            }
        });

        test(`${name}: drawn with nothing said in place`, async () => {
            const message = await Bun.file(new URL(name, folder)).json();
            const { element } = drawn([message]);
            expect(element.querySelector('[data-surface-undrawn]')?.textContent ?? null).toBeNull();
        });
    }
});

// "Chronograph is like the massive beefed up version of the Sparkline here"
const CHRONO = (chrono: Record<string, unknown>) => ({
    version: '1.0',
    createSurface: { surfaceId: 'chrono', catalogId: ELEMENTS_CATALOG, components: [{ id: 'root', component: 'Chronograph', ...chrono }] },
});

describe('Tim: a Chronograph, drawn as chronograph draws it', () => {
    test('a panel a series, in name order, on one scale', () => {
        const { element } = drawn([CHRONO({ title: 'Sentry', unit: 'events an hour', from: 0, bin: 3600,
            series: [{ name: 'qntx-go', values: [0, 2, 1] }, { name: 'island', values: [1, 0, 0] }] })]);
        const panels = Array.from(element.querySelectorAll('[data-chronograph-panel]')).map((p) => p.getAttribute('data-chronograph-panel'));
        expect(panels).toEqual(['island', 'qntx-go']);
        expect(element.querySelector('[data-chronograph="unit"]')!.textContent).toBe('each panel: events an hour, 0 to 10');
    });

    // "can't you just make them side scrollable like the graphs?"
    test('on a narrow screen it keeps the size it is drawn at, and its place scrolls sideways', () => {
        const { element } = drawn([CHRONO({ title: 'Sentry', unit: 'u', from: 0, bin: 3600, series: [{ name: 'a', values: [1] }] })]);
        const place = element.querySelector<HTMLElement>('[data-chronograph]')!;
        expect(place.style.overflowX).toBe('auto');
        // 「[Opus 5.5] Sideways, as the package's table is: no second scroller (content/scroll.ts).」
        expect(place.dataset.scroller).toBe('sideways');
        expect(place.querySelector('svg')!.style.minWidth).toBe('940px');
    });
});

describe('Spike: a Chronograph with nothing to draw, or less than nothing', () => {
    test('without series it is said in place', () => {
        const { element } = drawn([CHRONO({ title: 'Sentry', unit: 'events an hour', from: 0, bin: 3600 })]);
        expect(element.querySelector('[data-surface-undrawn="Chronograph"]')!.textContent).toBe('Chronograph without series, from or bin is not drawn');
    });

    test('a value below nothing is said in place', () => {
        const { element } = drawn([CHRONO({ title: 'Sentry', unit: 'u', from: 0, bin: 3600, series: [{ name: 'a', values: [1, -1] }] })]);
        expect(element.querySelector('[data-surface-undrawn="Chronograph"]')!.textContent).toBe('Chronograph with a value below 0 is not drawn');
    });

    test('the catalog says Chronograph, and what it holds', async () => {
        const catalog = await Bun.file(new URL('../catalog/v1/catalog.json', import.meta.url)).json();
        expect(catalog.$defs.anyComponent.oneOf).toContainEqual({ $ref: '#/components/Chronograph' });
        expect([...catalog.components.Chronograph.required].sort()).toEqual(['bin', 'component', 'from', 'series', 'title', 'unit']);
        expect(Object.keys(catalog.components.Chronograph.properties).sort()).toEqual(['bands', 'bin', 'component', 'from', 'marks', 'series', 'ticks', 'title', 'unit']);
    });
});

// "a field can't say by itself that it's empty or wrong"
// 「[Opus 5.6] A2UI's @checks, on a TextField and a Button, with its `required`: the one function answered here so far.」
const NEEDED = (path: string, message?: string) => ({
    condition: { '@call': 'required', args: { value: { '@path': path } } },
    ...(message === undefined ? {} : { message }),
});
const NAMED = (checks: unknown = [NEEDED('/name', 'A name is needed')], dataModel: Record<string, unknown> = { name: '' }) => ({
    version: '1.0',
    createSurface: {
        surfaceId: 'named',
        catalogId: CATALOG,
        components: [
            { id: 'root', component: 'Column', children: ['name', 'send'] },
            { id: 'name', component: 'TextField', label: 'Your name', value: { '@path': '/name' }, '@checks': checks },
            { id: 'send', component: 'Button', child: 'send_says', '@checks': checks, action: { event: { name: 'named', context: { name: { '@path': '/name' } } } } },
            { id: 'send_says', component: 'Text', text: 'This is my name' },
        ],
        dataModel,
    },
});
const inputIn = (root: HTMLElement, id = 'name') => root.querySelector<HTMLInputElement>(`[data-surface-component="${id}"] input`)!;
const wrongIn = (root: HTMLElement, id = 'name') => (inputIn(root, id).getAttribute('aria-invalid') === 'true' ? inputIn(root, id).getAttribute('aria-description') : null);
const sendIn = (root: HTMLElement) => root.querySelector<HTMLButtonElement>('[data-press="named-send"]')!;
const typed = (input: HTMLInputElement, says: string) => {
    input.value = says;
    input.dispatchEvent(new Event('input', { bubbles: true }));
};
const left = (input: HTMLInputElement) => { input.focus(); input.blur(); };
const nameIs = (value: unknown) => ({ version: '1.0', updateDataModel: { surfaceId: 'named', path: '/name', value } });

describe('Tim: a field that is required says it is empty', () => {
    test('left empty, it says so at itself; typed into, it no longer does', () => {
        const { element } = drawn([NAMED()]);
        left(inputIn(element));
        expect(wrongIn(element)).toBe('A name is needed');
        typed(inputIn(element), 'T');
        expect(wrongIn(element)).toBeNull();
    });

    // "Stop cheating with adding more ui surface and text"
    test('a press with a check that fails tells the host nothing: the field it waits for is wrong, and nothing is added', async () => {
        const told: SurfaceAction[] = [];
        const { element } = drawn([NAMED()], (action) => { told.push(action); });
        expect(sendIn(element).getAttribute('aria-disabled')).toBe('true');
        const [nodes, says] = [element.querySelectorAll('*').length, element.textContent];
        sendIn(element).click();
        await settled();
        expect(told).toEqual([]);
        expect(wrongIn(element)).toBe('A name is needed');
        expect([element.querySelectorAll('*').length, element.textContent]).toEqual([nodes, says]);
    });

    test('filled, the press tells the host, once', async () => {
        const told: SurfaceAction[] = [];
        const { element } = drawn([NAMED()], (action) => { told.push(action); });
        typed(inputIn(element), 'Tim');
        expect(sendIn(element).getAttribute('aria-disabled')).toBe('false');
        sendIn(element).click();
        await settled();
        expect(told.map((action) => action.context)).toEqual([{ name: 'Tim' }]);
    });
});

describe('Spike: when a check is said, and which are answered', () => {
    test('a field nobody has been in says nothing, whatever its data does', () => {
        const { element, say } = drawn([NAMED()]);
        expect(wrongIn(element)).toBeNull();
        say([nameIs('Tim'), nameIs('')]);
        expect(wrongIn(element)).toBeNull();
    });

    test('being typed into for the first time, it is not told off before it is left', () => {
        const { element } = drawn([NAMED()]);
        inputIn(element).focus();
        typed(inputIn(element), 'T');
        typed(inputIn(element), '');
        expect(wrongIn(element)).toBeNull();
        inputIn(element).blur();
        expect(wrongIn(element)).toBe('A name is needed');
    });

    test('a check only the press has makes the field bound to what it names wrong, once pressed', async () => {
        const message = NAMED();
        delete (message.createSurface.components[1] as Record<string, unknown>)['@checks'];
        const { element } = drawn([message]);
        left(inputIn(element));
        expect(wrongIn(element)).toBeNull();
        sendIn(element).click();
        await settled();
        expect(wrongIn(element)).toBe('A name is needed');
        typed(inputIn(element), 'Tim');
        expect(wrongIn(element)).toBeNull();
    });

    // 「[Opus 5.6] CodeRabbit on #143: held, pressed, and nothing was seen.」
    test('a press that waits for what no field shows says why over the page, until it is there', async () => {
        const message = NAMED();
        (message.createSurface.components[0] as Record<string, unknown>).children = ['send'];
        const { element, say } = drawn([message]);
        sendIn(element).click();
        await settled();
        expect(sendIn(element).nextElementSibling!.textContent).toBe('A name is needed');
        say([nameIs('Tim')]);
        expect(sendIn(element).nextElementSibling).toBeNull();
        expect(sendIn(element).getAttribute('aria-disabled')).toBe('false');
    });

    test('a press that waits for a field that is there writes nothing', async () => {
        const { element } = drawn([NAMED()]);
        sendIn(element).click();
        await settled();
        expect(sendIn(element).nextElementSibling).toBeNull();
    });

    test('its data filled by the agent takes back what it said, and holds the press no longer', () => {
        const { element, say } = drawn([NAMED()]);
        left(inputIn(element));
        say([nameIs('Tim')]);
        expect(wrongIn(element)).toBeNull();
        expect(sendIn(element).getAttribute('aria-disabled')).toBe('false');
    });

    for (const [what, value, needed] of [
        ['null', null, true], ['an empty list', [], true], ['a space', ' ', false], ['0', 0, false], ['false', false, false],
    ] as const) {
        test(`${what} is ${needed ? 'empty' : 'not empty'}, as A2UI's required says`, () => {
            const { element } = drawn([NAMED(undefined, { name: value })]);
            expect(sendIn(element).getAttribute('aria-disabled')).toBe(String(needed));
        });
    }

    test('a name every object has is no data: it is empty, and nothing is written on every object', () => {
        const message = NAMED([NEEDED('/toString')]);
        const { element, say } = drawn([message]);
        expect(sendIn(element).getAttribute('aria-disabled')).toBe('true');
        for (const path of ['/__proto__/spilled', '/constructor/spilled']) {
            say([{ version: '1.0', updateDataModel: { surfaceId: 'named', path, value: 'yes' } }]);
        }
        const spilled = [({} as Record<string, unknown>).spilled, (Object as unknown as Record<string, unknown>).spilled];
        delete (Object.prototype as unknown as Record<string, unknown>).spilled;
        delete (Object as unknown as Record<string, unknown>).spilled;
        expect(spilled).toEqual([undefined, undefined]);
    });

    // 「[Opus 5.6] CodeRabbit on #143: a name JSON may hold as any other.」
    test('a field bound to a name every object has is filled as any other', () => {
        for (const path of ['/__proto__/name', '/__proto__']) {
            const message = NAMED([NEEDED(path)]);
            (message.createSurface.components[1] as Record<string, unknown>).value = { '@path': path };
            const { element } = drawn([message]);
            typed(inputIn(element), 'Tim');
            expect(inputIn(element).value).toBe('Tim');
            expect(sendIn(element).getAttribute('aria-disabled')).toBe('false');
        }
        expect(({} as Record<string, unknown>).name).toBeUndefined();
    });

    test('a check with no message says a value is needed', () => {
        const { element } = drawn([NAMED([NEEDED('/name')])]);
        left(inputIn(element));
        expect(wrongIn(element)).toBe('a value is needed');
    });

    for (const [what, checks, says] of [
        ['a function not answered yet', [{ condition: { '@call': 'email', args: { value: { '@path': '/name' } } } }], 'with a check of email is not drawn yet'],
        ['one it answers beside one it does not', [NEEDED('/name'), { condition: { '@call': 'length', args: { value: { '@path': '/name' }, min: 2 } } }], 'with a check of length is not drawn yet'],
        ['a function of another catalog', [{ condition: { '@call': 'required', catalogId: 'https://example.com/other', args: { value: '' } } }], 'with a check of another catalog is not drawn yet'],
        ['a path', [{ condition: { '@path': '/ok' } }], 'with a check of a path is not drawn yet'],
        ['a call within the call', [{ condition: { '@call': 'required', args: { value: { '@call': 'formatString', args: { value: '' } } } } }], 'with a check of a function call is not drawn yet'],
        ['nothing it can read', [{ condition: { '@call': 'required' } }], 'with a check that names no value is not drawn'],
        ['no list', 'required', 'with checks that are no list is not drawn'],
    ] as const) {
        test(`checked by ${what}, a field and a press are said in place, never drawn as if unchecked`, () => {
            const { element } = drawn([NAMED(checks)]);
            expect(element.querySelector('[data-surface-undrawn="TextField"]')!.textContent).toBe(`TextField ${says}`);
            expect(element.querySelector('[data-surface-undrawn="Button"]')!.textContent).toBe(`Button ${says}`);
        });
    }
});

describe('Jenny: two fields that are required, and an agent that says more', () => {
    const TWO = {
        version: '1.0',
        createSurface: {
            surfaceId: 'named',
            catalogId: CATALOG,
            components: [
                { id: 'root', component: 'Column', children: ['name', 'mail', 'send'] },
                { id: 'name', component: 'TextField', label: 'Your name', value: { '@path': '/name' }, '@checks': [NEEDED('/name', 'A name is needed')] },
                { id: 'mail', component: 'TextField', label: 'Your mail', value: { '@path': '/mail' }, '@checks': [NEEDED('/mail', 'A mail is needed')] },
                { id: 'send', component: 'Button', child: 'send_says', '@checks': [NEEDED('/name', 'A name is needed'), NEEDED('/mail', 'A mail is needed')], action: { event: { name: 'named' } } },
                { id: 'send_says', component: 'Text', text: 'send' },
            ],
        },
    };

    test('each is wrong for its own, and the press makes every one it waits for wrong', async () => {
        const { element } = drawn([TWO]);
        left(inputIn(element, 'mail'));
        expect([wrongIn(element, 'name'), wrongIn(element, 'mail')]).toEqual([null, 'A mail is needed']);
        sendIn(element).click();
        await settled();
        expect([wrongIn(element, 'name'), wrongIn(element, 'mail')]).toEqual(['A name is needed', 'A mail is needed']);
        typed(inputIn(element, 'name'), 'Tim');
        typed(inputIn(element, 'mail'), 'tim@example.com');
        expect([wrongIn(element, 'name'), wrongIn(element, 'mail')]).toEqual([null, null]);
        expect(sendIn(element).getAttribute('aria-disabled')).toBe('false');
    });

    test('drawn anew while one says it is empty, that one still does, and the other still does not', () => {
        const { element, say } = drawn([TWO]);
        left(inputIn(element, 'name'));
        inputIn(element, 'mail').focus();
        say([{ version: '1.0', updateComponents: { surfaceId: 'named', components: [{ id: 'send_says', component: 'Text', text: 'send it' }] } }]);
        expect([wrongIn(element, 'name'), wrongIn(element, 'mail')]).toEqual(['A name is needed', null]);
    });

    // 「[Opus 5.6] CodeRabbit on #143: what a press waited for outlived the press.」
    test('a press that no longer checks, or is gone and back, leaves no field wrong', async () => {
        const message = NAMED();
        const [, field, button] = message.createSurface.components as Record<string, unknown>[];
        delete field!['@checks'];
        const says = (...components: unknown[]) => ({ version: '1.0', updateComponents: { surfaceId: 'named', components } });
        const { element, say } = drawn([message]);
        const root = message.createSurface.components[0]!;
        sendIn(element).click();
        await settled();
        expect(wrongIn(element)).toBe('A name is needed');
        say([says({ ...root })]);
        expect(wrongIn(element)).toBe('A name is needed');
        const { '@checks': _, ...unchecked } = button!;
        say([says(unchecked)]);
        expect(wrongIn(element)).toBeNull();
        say([says(button)]);
        expect(wrongIn(element)).toBeNull();
        sendIn(element).click();
        await settled();
        expect(wrongIn(element)).toBe('A name is needed');
        say([says({ ...root, children: ['name'] })]);
        expect(wrongIn(element)).toBeNull();
        say([says({ ...root })]);
        expect(wrongIn(element)).toBeNull();
    });

    describe('in a list', () => {
        const PEOPLE = {
            version: '1.0',
            createSurface: {
                surfaceId: 'named',
                catalogId: CATALOG,
                components: [
                    { id: 'root', component: 'Column', children: { componentId: 'one', path: '/people' } },
                    { id: 'one', component: 'Row', children: ['name', 'send'] },
                    { id: 'name', component: 'TextField', label: 'Name', value: { '@path': 'name' }, '@checks': [NEEDED('name', 'A name is needed')] },
                    { id: 'send', component: 'Button', child: 'send_says', '@checks': [NEEDED('name', 'A name is needed')], action: { event: { name: 'named' } } },
                    { id: 'send_says', component: 'Text', text: 'send' },
                ],
                dataModel: { people: [{ name: '' }, { name: '' }, { name: '' }] },
            },
        };
        const people = (...names: string[]) => ({ version: '1.0', updateDataModel: { surfaceId: 'named', path: '/people', value: names.map((name) => ({ name })) } });
        const inputs = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLInputElement>('input'));
        const wrong = (root: HTMLElement) => inputs(root).map((input) => input.getAttribute('aria-invalid') === 'true');

        // 「[Opus 5.6] CodeRabbit on #143: as many as there were, and yet others.」
        const who = (...ids: string[]) => ids.map((id) => ({ id, name: '' }));
        const told = (path: string, value: unknown) => ({ version: '1.0', updateDataModel: { surfaceId: 'named', path, value } });
        for (const [what, message, still] of [
            ['two that change places', told('/people', who('b', 'a', 'c')), false],
            ['another in its place', told('/people/1', { id: 'd', name: '' }), false],
            ['all of the data, with another in its place', told('/', { people: who('a', 'd', 'c') }), false],
            ['another in the place of the first', told('/people', who('d', 'b', 'c')), true],
            ['the same again', told('/people', who('a', 'b', 'c')), true],
            ['its own name, empty', told('/people/1/name', ''), true],
        ] as const) {
            test(`the second left empty, then told ${what}: ${still ? 'it is still wrong' : 'none is'}`, () => {
                const { element, say } = drawn([PEOPLE, told('/people', who('a', 'b', 'c'))]);
                left(inputs(element)[1]!);
                expect(wrong(element)).toEqual([false, true, false]);
                say([message]);
                expect(wrong(element)).toEqual([false, still, false]);
            });
        }

        // 「[Opus 5.6] CodeRabbit on #143: two lists of one row told their first items apart by nothing.」
        const TWO_LISTS = {
            version: '1.0',
            createSurface: {
                surfaceId: 'named',
                catalogId: CATALOG,
                components: [
                    { id: 'root', component: 'Column', children: ['left', 'right'] },
                    { id: 'left', component: 'Column', children: { componentId: 'one', path: '/left' } },
                    { id: 'right', component: 'Column', children: { componentId: 'one', path: '/right' } },
                    ...PEOPLE.createSurface.components.slice(1),
                ],
                dataModel: { left: [{ name: '' }], right: [{ name: '' }] },
            },
        };
        for (const at of [0, 1]) {
            const only = [at === 0, at === 1];
            test(`two lists of the same row: the field left, or its press pressed, is wrong and the other list's is not (${at})`, async () => {
                const by = drawn([TWO_LISTS]);
                left(inputs(by.element)[at]!);
                expect(wrong(by.element)).toEqual(only);
                const pressed = drawn([TWO_LISTS]);
                pressed.element.querySelectorAll<HTMLElement>('[data-press]')[at]!.click();
                await settled();
                expect(wrong(pressed.element)).toEqual(only);
                pressed.say([{ version: '1.0', updateComponents: { surfaceId: 'named', components: [{ id: 'send_says', component: 'Text', text: 'send it' }] } }]);
                expect(wrong(pressed.element)).toEqual(only);
            });
        }

        test('a press that waits for an item itself waits no longer once another is there', async () => {
            const { element, say } = drawn([{
                version: '1.0',
                createSurface: {
                    surfaceId: 'named',
                    catalogId: CATALOG,
                    components: [
                        { id: 'root', component: 'Column', children: ['all', 'first', 'send'] },
                        { id: 'all', component: 'Column', children: { componentId: 'said', path: '/names' } },
                        { id: 'said', component: 'Text', text: 'one' },
                        { id: 'first', component: 'TextField', label: 'The first', value: { '@path': '/names/0' } },
                        { id: 'send', component: 'Button', child: 'said', '@checks': [NEEDED('/names/0')], action: { event: { name: 'named' } } },
                    ],
                    dataModel: { names: ['', 'b'] },
                },
            }]);
            sendIn(element).click();
            await settled();
            expect(wrong(element)).toEqual([true]);
            say([told('/names', [null, 'b'])]);
            expect(wrong(element)).toEqual([false]);
        });

        // 「[Opus 5.6] CodeRabbit on #143: what it waited for is not in the item, and the press that waited was.」
        test('a press in an item waits for a field that is no item\'s: another item\'s press has not been pressed', async () => {
            const { element, say } = drawn([{
                version: '1.0',
                createSurface: {
                    surfaceId: 'named',
                    catalogId: CATALOG,
                    components: [
                        { id: 'root', component: 'Column', children: ['name', 'all'] },
                        { id: 'name', component: 'TextField', label: 'Name', value: { '@path': '/name' } },
                        { id: 'all', component: 'Column', children: { componentId: 'send', path: '/people' } },
                        { id: 'send', component: 'Button', child: 'send_says', '@checks': [NEEDED('/name')], action: { event: { name: 'named' } } },
                        { id: 'send_says', component: 'Text', text: 'send' },
                    ],
                    dataModel: { name: '', people: who('a', 'b') },
                },
            }]);
            element.querySelector<HTMLElement>('[data-press]')!.click();
            await settled();
            expect(wrong(element)).toEqual([true]);
            say([told('/people/1', { id: 'c' })]);
            expect(wrong(element)).toEqual([true]);
            say([told('/people/0', { id: 'd' })]);
            expect(wrong(element)).toEqual([false]);
        });

        test('a list that is gone, and back as another, tells nobody off for the one that was', () => {
            const { element, say } = drawn([PEOPLE]);
            const root = PEOPLE.createSurface.components[0]!;
            const says = (component: unknown) => ({ version: '1.0', updateComponents: { surfaceId: 'named', components: [component] } });
            left(inputs(element)[1]!);
            expect(wrong(element)).toEqual([false, true, false]);
            say([says({ id: 'root', component: 'Column', children: [] })]);
            say([told('/people', who('x', 'y', 'z'))]);
            say([says(root)]);
            expect(wrong(element)).toEqual([false, false, false]);
        });

        test('typed into and emptied again, an item is still its own', () => {
            const { element } = drawn([PEOPLE]);
            left(inputs(element)[1]!);
            typed(inputs(element)[1]!, 'Tim');
            expect(wrong(element)).toEqual([false, false, false]);
            typed(inputs(element)[1]!, '');
            expect(wrong(element)).toEqual([false, true, false]);
        });

        for (const [what, act] of [
            ['its press pressed', (root: HTMLElement) => root.querySelectorAll<HTMLElement>('[data-press]')[1]!.click()],
            ['left empty', (root: HTMLElement) => left(inputs(root)[1]!)],
        ] as const) {
            test(`${what}, the second is wrong, still when one is added, and what moves into its place is not`, async () => {
                const { element, say } = drawn([PEOPLE]);
                act(element);
                await settled();
                expect(wrong(element)).toEqual([false, true, false]);
                say([people('', '', '', '')]);
                expect(wrong(element)).toEqual([false, true, false, false]);
                say([people('', '', '')]);
                expect(wrong(element)).toEqual([false, false, false]);
            });
        }
    });

    test('a press the host refused says so, and a check that then fails holds it', async () => {
        const { element, say } = drawn([NAMED(undefined, { name: 'Tim' })], () => { throw new Error('that name is taken'); });
        sendIn(element).click();
        await settled();
        expect(sendIn(element).nextElementSibling!.textContent).toBe('that name is taken');
        say([nameIs('')]);
        expect(sendIn(element).getAttribute('aria-disabled')).toBe('true');
    });
});

// "Why can't the divider be a divider?"
describe('Tim: a Divider is a line between two things', () => {
    const between = (root: string, divider: Record<string, unknown> = {}) => ({
        version: '1.0',
        createSurface: {
            surfaceId: 'beds', catalogId: CATALOG,
            components: [
                { id: 'root', component: root, children: ['garden', 'line', 'shed'] },
                { id: 'garden', component: 'Text', text: 'Garden' },
                { id: 'line', component: 'Divider', ...divider },
                { id: 'shed', component: 'Text', text: 'Shed' },
            ],
        },
    });
    const line = (element: HTMLElement) => element.querySelector<HTMLElement>('[data-surface-component="line"]')!;

    test('lying, where the agent says no axis', () => {
        const drew = line(drawn([between('Column')]).element);
        expect([drew.tagName, drew.dataset.divider]).toEqual(['HR', 'horizontal']);
        expect(drew.previousElementSibling!.textContent).toBe('Garden');
        expect(drew.nextElementSibling!.textContent).toBe('Shed');
    });

    test('standing, where the agent says vertical', () => {
        expect(line(drawn([between('Row', { axis: 'vertical' })]).element).dataset.divider).toBe('vertical');
    });

    test('an axis there is none of is said, never guessed', () => {
        const { element } = drawn([between('Column', { axis: 'diagonal' })]);
        expect(element.querySelector('[data-surface-undrawn="Divider"]')!.textContent).toBe('Divider with axis diagonal is not drawn');
    });
});

// "Slider and date time input are approved actually"
const ASKED = (component: string, says: Record<string, unknown>, dataModel: Record<string, unknown> = {}) => ({
    version: '1.0',
    createSurface: {
        surfaceId: 'asked', catalogId: CATALOG,
        components: [
            { id: 'root', component: 'Column', children: ['it', 'send'] },
            { id: 'it', component, ...says },
            { id: 'send', component: 'Button', child: 'send_says', action: { event: { name: 'kept', context: { it: { '@path': '/it' } } } } },
            { id: 'send_says', component: 'Text', text: 'keep' },
        ],
        dataModel,
    },
});
const tellAsked = (value: unknown) => [{ version: '1.0', updateDataModel: { surfaceId: 'asked', path: '/it', value } }];
const rangeIn = (root: HTMLElement) => root.querySelector<HTMLInputElement>('input[type="range"]');
const undrawnIn = (root: HTMLElement, kind: string) => root.querySelector(`[data-surface-undrawn="${kind}"]`)?.textContent;
const typedIn = (input: HTMLInputElement, says: string) => { input.value = says; input.dispatchEvent(new Event('input', { bubbles: true })); };
const AT_IT = { '@path': '/it' };

describe('Tim: a Slider is a number moved along a line', () => {
    test('moved, nothing is sent until a press tells the host its number', async () => {
        const told: SurfaceAction[] = [];
        const { element } = drawn([ASKED('Slider', { label: 'How alike', min: 0, max: 1, steps: 20, value: AT_IT }, { it: 0.6 })], (action) => { told.push(action); });
        expect(element.querySelector('[data-slider="asked-it"] [data-slider-value]')!.textContent).toBe('0.60');
        typedIn(rangeIn(element)!, '0.25');
        await settled();
        expect(told).toEqual([]);
        element.querySelector<HTMLButtonElement>('[data-press="asked-send"]')!.click();
        await settled();
        expect(told[0]!.context).toEqual({ it: 0.25 });
    });
});

describe('Spike: a Slider with less than it needs', () => {
    test('data that says nothing yet stands at its least', () => {
        const { element } = drawn([ASKED('Slider', { label: 'Beds', min: 2, max: 12, value: AT_IT })]);
        expect(rangeIn(element)!.value).toBe('2');
    });

    for (const [says, slider, data] of [
        ['Slider with no label is not drawn yet', { max: 1, value: 0 }, {}],
        ['Slider with a function call is not drawn yet', { label: 'Beds', max: 1, value: { '@call': 'half', args: {} } }, {}],
        ['Slider whose value is no number is not drawn', { label: 'Beds', max: 1, value: AT_IT }, { it: 'most' }],
        ['Slider at 7 is not between 0 and 1', { label: 'Beds', max: 1, value: AT_IT }, { it: 7 }],
        ['Slider with no max above its min is not drawn', { label: 'Beds', min: 3, max: 1, value: 3 }, {}],
        ['Slider with checks is not drawn yet', { label: 'Beds', max: 1, value: AT_IT, '@checks': [{ condition: { '@call': 'required', args: { value: AT_IT } }, message: 'how many' }] }, {}],
    ] as const) {
        test(says, () => {
            const { element } = drawn([ASKED('Slider', slider, data)]);
            expect(rangeIn(element)).toBeNull();
            expect(undrawnIn(element, 'Slider')).toBe(says);
        });
    }
});

describe('Jenny: a Slider whose agent says more', () => {
    test('the same one follows its data, is said in place while it cannot, and comes back', () => {
        const { element, say } = drawn([ASKED('Slider', { label: 'How alike', max: 1, steps: 20, value: AT_IT }, { it: 0.6 })]);
        const before = rangeIn(element);
        say(tellAsked(0.1));
        expect(rangeIn(element)).toBe(before);
        expect(element.querySelector('[data-slider-value]')!.textContent).toBe('0.10');
        say(tellAsked(9));
        expect(rangeIn(element)).toBeNull();
        say(tellAsked(1));
        expect(rangeIn(element)!.value).toBe('1');
    });
});

const dayField = (root: HTMLElement) => root.querySelector<HTMLInputElement>('[data-field="asked-it-day"] input')!;
const timeField = (root: HTMLElement) => root.querySelector<HTMLInputElement>('[data-field="asked-it-time"] input')!;

describe('Tim: a DateTimeInput is a day and a time', () => {
    test('a day pressed is on the surface, and a press tells the host', async () => {
        const told: SurfaceAction[] = [];
        const { element } = drawn([ASKED('DateTimeInput', { value: AT_IT, enableDate: true, enableTime: true }, { it: '2026-12-30T14:30' })], (action) => { told.push(action); });
        element.querySelector<HTMLButtonElement>('[data-day="2026-12-25"]')!.click();
        await settled();
        expect(told).toEqual([]);
        element.querySelector<HTMLButtonElement>('[data-press="asked-send"]')!.click();
        await settled();
        expect(told[0]!.context).toEqual({ it: '2026-12-25T14:30' });
    });
});

describe('Spike: a DateTimeInput with less than it needs', () => {
    for (const [says, asks, data] of [
        ['DateTimeInput that asks for neither a day nor a time is not drawn', { value: AT_IT }, {}],
        ['DateTimeInput with a function call is not drawn yet', { value: { '@call': 'now', args: {} }, enableDate: true }, {}],
        ['DateTimeInput: "soon" is no day', { value: AT_IT, enableDate: true }, { it: 'soon' }],
    ] as const) {
        test(says, () => {
            const { element } = drawn([ASKED('DateTimeInput', asks, data)]);
            expect(element.querySelector('[data-day]')).toBeNull();
            expect(undrawnIn(element, 'DateTimeInput')).toBe(says);
        });
    }

    test('data that says nothing yet is empty', () => {
        expect(dayField(drawn([ASKED('DateTimeInput', { value: AT_IT, enableDate: true })]).element).value).toBe('');
    });
});

describe('Jenny: a DateTimeInput whose surface goes on', () => {
    const BOTH = { value: AT_IT, enableDate: true, enableTime: true };

    test('half of it filled in stays when something else on the surface changes', () => {
        const { element, say } = drawn([ASKED('DateTimeInput', BOTH, { it: '' })]);
        typedIn(timeField(element), '08:');
        say([{ version: '1.0', updateDataModel: { surfaceId: 'asked', path: '/other', value: 1 } }]);
        expect(timeField(element).value).toBe('08:');
    });

    test('it follows its data, the same one', () => {
        const { element, say } = drawn([ASKED('DateTimeInput', BOTH, { it: '2026-12-30T14:30' })]);
        const before = dayField(element);
        say(tellAsked('2027-01-04T09:00'));
        expect(dayField(element)).toBe(before);
        expect([dayField(element).value, timeField(element).value]).toEqual(['2027-01-04', '09:00']);
        say(tellAsked('soon'));
        expect(dayField(element)).toBeNull();
    });

    test('required and empty, a press that waits for it is held, and its fields show it', async () => {
        const told: SurfaceAction[] = [];
        const check = [{ condition: { '@call': 'required', args: { value: AT_IT } }, message: 'when is it' }];
        const asked = ASKED('DateTimeInput', { ...BOTH, '@checks': check }, { it: '' });
        Object.assign(asked.createSurface.components.find((c) => c.id === 'send')!, { '@checks': check });
        const { element } = drawn([asked], (action) => { told.push(action); });
        expect(dayField(element).getAttribute('aria-invalid')).toBeNull();
        element.querySelector<HTMLButtonElement>('[data-press="asked-send"]')!.click();
        await settled();
        expect(told).toEqual([]);
        expect([dayField(element), timeField(element)].map((f) => f.getAttribute('aria-invalid'))).toEqual(['true', 'true']);
        typedIn(dayField(element), '2026-12-30');
        expect([dayField(element), timeField(element)].map((f) => f.getAttribute('aria-invalid'))).toEqual([null, 'true']);
        typedIn(timeField(element), '14:30');
        expect(timeField(element).getAttribute('aria-invalid')).toBeNull();
        element.querySelector<HTMLButtonElement>('[data-press="asked-send"]')!.click();
        await settled();
        expect(told[0]!.context).toEqual({ it: '2026-12-30T14:30' });
    });
});

// "i want it to be directly accesible"
const BY_BYTES = `sha256:${'cd'.repeat(32)}`;
const PICTURED = (says: Record<string, unknown>, dataModel: Record<string, unknown> = {}, more: unknown[] = []) => ({
    version: '1.0',
    createSurface: { surfaceId: 'pictured', catalogId: CATALOG, components: [{ id: 'root', component: 'Column', children: ['it', 'about'] }, { id: 'it', component: 'Image', ...says }, { id: 'about', component: 'Text', text: 'the quay' }, ...more], dataModel },
});
const tellPictured = (kind: string, says: Record<string, unknown>) => [{ version: '1.0', [kind]: { surfaceId: 'pictured', ...says } }];
/** 「[Opus 5.6] Somebody outside the package who draws pictures: what it is handed is kept, and what it is of is drawn in words.」 */
function pictured(says: Record<string, unknown>, dataModel: Record<string, unknown> = {}) {
    const handed: SurfaceImage[] = [], asked: string[] = [], left: string[] = [];
    const surface = surfaceFrom({
        messages: [PICTURED(says, dataModel)],
        image(said) {
            handed.push(said);
            const element = document.createElement('figure');
            let now = said.url;
            const say = (url: string, description: string) => { asked.push(url); now = url; element.textContent = description; };
            say(said.url, said.description);
            return { element, say, dispose: () => { left.push(now); } };
        },
    });
    document.body.appendChild(surface.element);
    return { ...surface, handed, asked, left, image: () => surface.element.querySelector<HTMLElement>('figure') };
}

// 「[Opus 5.6] An Image is drawn by a package outside this one: teranos/media-assets.」
describe('Tim: an Image is drawn by whoever its host says draws one', () => {
    test('it is handed what the agent named, once, and what it draws is on screen', () => {
        const { handed, image } = pictured({ url: BY_BYTES, description: 'A quay', variant: 'header', fit: 'scaleDown' });
        expect(handed).toEqual([{ id: 'pictured-it', url: BY_BYTES, description: 'A quay', size: 'header', fit: 'scaleDown' }]);
        expect(image()!.dataset.surfaceComponent).toBe('it');
        expect(image()!.textContent).toBe('A quay');
    });

    test('what the agent said nothing of is left out', () => {
        expect(pictured({ url: BY_BYTES }).handed).toEqual([{ id: 'pictured-it', url: BY_BYTES, description: '' }]);
    });

    test('it follows the data it is bound to', () => {
        const { asked, left, say } = pictured({ url: AT_IT }, { it: 'one' });
        say(tellPictured('updateDataModel', { path: '/it', value: 'two' }));
        expect([asked, left]).toEqual([['one', 'two'], []]);
    });
});

describe('Spike: an Image with less than it needs', () => {
    for (const [why, says, data] of [
        ['Image of nothing yet is not drawn', { url: AT_IT }, {}],
        ['Image with a function call is not drawn yet', { url: { '@call': 'find', args: {} } }, {}],
        ['Image whose url is no text is not drawn', { url: AT_IT }, { it: 7 }],
        ['Image huge is not drawn', { url: BY_BYTES, variant: 'huge' }, {}],
        ['Image that is to squash is not drawn', { url: BY_BYTES, fit: 'squash' }, {}],
    ] as [string, Record<string, unknown>, Record<string, unknown>][]) {
        test(why, () => {
            const { element, asked } = pictured(says, data);
            expect(undrawnIn(element, 'Image')).toBe(why);
            expect(asked).toEqual([]);
        });
    }

    test('where nobody draws one, it is said, and the browser is asked for nothing', () => {
        const { element } = drawn([PICTURED({ url: 'https://pictures.example/a.png?said=the+door+code' })]);
        expect(undrawnIn(element, 'Image')).toBe('Image is not drawn: nobody here draws a picture');
        expect(element.querySelector('img')).toBeNull();
    });

    test('named later, it is drawn then', () => {
        const { asked, image, say } = pictured({ url: AT_IT });
        say(tellPictured('updateDataModel', { path: '/it', value: BY_BYTES }));
        expect(asked).toEqual([BY_BYTES]);
        expect(image()).not.toBeNull();
    });
});

describe('Jenny: an Image while its agent says more', () => {
    test('told more around it, it is the same node, and is drawn no second time', () => {
        const { handed, left, image, say } = pictured({ url: BY_BYTES, description: 'A quay' });
        const was = image();
        say(tellPictured('updateComponents', { components: [{ id: 'about', component: 'Text', text: 'the quay at noon' }] }));
        expect(image()).toBe(was);
        expect([handed.length, left]).toEqual([1, []]);
    });

    test('taken out, or its surface deleted, it is let go of', () => {
        const taken = pictured({ url: BY_BYTES });
        taken.say(tellPictured('updateComponents', { components: [{ id: 'root', component: 'Column', children: ['about'] }] }));
        expect(taken.left).toEqual([BY_BYTES]);
        const deleted = pictured({ url: BY_BYTES });
        deleted.say(tellPictured('deleteSurface', {}));
        expect(deleted.left).toEqual([BY_BYTES]);
    });

    test('its host is done with the surface, and its pictures are let go of; taken from the page and put back, they are not', () => {
        const { element, handed, left, image, say, dispose } = pictured({ url: BY_BYTES });
        element.remove();
        document.body.append(element);
        expect([left, image()!.isConnected]).toEqual([[], true]);
        dispose();
        dispose();
        expect(left).toEqual([BY_BYTES]);
        // 「[Opus 5.6] What its agent says late brings none back.」
        say(tellPictured('updateComponents', { components: [{ id: 'about', component: 'Text', text: 'the quay at noon' }] }));
        expect(handed).toHaveLength(1);
    });

    test('whoever draws them throws at one, and the others are let go of all the same', () => {
        const left: string[] = [];
        const image = ({ url }: SurfaceImage) => {
            if (url === 'sha256:03') throw new Error('no such picture');
            return { element: document.createElement('figure'), say() {}, dispose: () => { left.push(url); } };
        };
        const of = (...urls: string[]) => [{ id: 'root', component: 'Column', children: urls.map((_, i) => `p${urls.length}${i}`) }, ...urls.map((url, i) => ({ id: `p${urls.length}${i}`, component: 'Image', url }))];
        const opened = (...urls: string[]) => [{ version: '1.0', createSurface: { surfaceId: 'pictured', catalogId: CATALOG, components: of(...urls) } }];
        const { say, dispose } = surfaceFrom({ image, messages: opened('sha256:01', 'sha256:02') });
        expect(() => say(tellPictured('updateComponents', { components: of('sha256:04', 'sha256:05', 'sha256:03') }))).toThrow('no such picture');
        expect(left).toEqual(['sha256:01', 'sha256:02']);
        dispose();
        expect(left).toEqual(['sha256:01', 'sha256:02', 'sha256:04', 'sha256:05']);
        left.length = 0;
        expect(() => surfaceFrom({ image, messages: opened('sha256:01', 'sha256:03') })).toThrow('no such picture');
        expect(left).toEqual(['sha256:01']);
    });

    test('so are a pill\'s, and those of a surface that turned out to be no pill', () => {
        const left: string[] = [];
        const image = ({ url }: SurfaceImage) => ({ element: document.createElement('figure'), say() {}, dispose: () => { left.push(url); } });
        const pill = surfacePillFrom({ image, messages: [{ version: '1.0', createSurface: { surfaceId: 'quay', catalogId: ELEMENTS_CATALOG, components: [
            { id: 'root', component: 'Pill', title: 'The quay', child: 'it' }, { id: 'it', component: 'Image', url: 'sha256:01' },
        ] } }] });
        pill.dispose();
        expect(left).toEqual(['sha256:01']);
        expect(() => surfacePillFrom({ image, messages: [PICTURED({ url: 'sha256:02' })] })).toThrow('is no pill');
        expect(left).toEqual(['sha256:01', 'sha256:02']);
    });
});

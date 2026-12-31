// A press: Button Form's variation that does what it says, once or in two stages.
// Personas: Tim (one press, two stages), Spike (rest is never red, arming runs out, a failure beside it, misuse), Jenny (every face from the start).

import { describe, test, expect, beforeEach } from 'bun:test';
import { sayOver } from './said';
import { pressFrom, pressSizeFor, AtField, AX, HELD, MEANS, ON_MEANS, CREATES, PRESS_SIZES, type Press } from './press';

/** JSDOM says a colour back as rgb(); happy-dom as it was set. Either is the colour. */
const isColor = (got: string, hex: string): boolean => {
    const n = parseInt(hex.slice(1), 16);
    const rgb = hex.length === 4
        ? `rgb(${[0, 1, 2].map((i) => parseInt(hex[i + 1]! + hex[i + 1]!, 16)).join(', ')})`
        : `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
    return got.includes(hex) || got.includes(rgb);
};

const shown = (press: HTMLElement) => Array.from(press.querySelectorAll<HTMLElement>('[data-face]'))
    .filter((face) => face.style.visibility !== 'hidden')
    .map((face) => face.textContent);

const shownFaces = (press: HTMLElement) => Array.from(press.querySelectorAll<HTMLElement>('[data-face]'))
    .filter((face) => face.style.visibility !== 'hidden')
    .map((face) => face.dataset.face);

const faces = (press: HTMLElement) => Array.from(press.querySelectorAll<HTMLElement>('[data-face]')).map((face) => face.dataset.face);

let done: string[];

const place = (press: Press) => {
    const handle = pressFrom(press);
    document.body.appendChild(handle.element);
    return handle;
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
    document.body.innerHTML = '';
    done = [];
});

describe('Tim: one press does it, two stages arm and then do it', () => {
    test('a press is a button that says its title, part of its element and not a second one', () => {
        const { element } = place({ id: 'save', title: 'Save', does: () => { done.push('save'); } });
        expect(element.tagName).toBe('BUTTON');
        expect(element.dataset.press).toBe('save');
        expect(element.hasAttribute('data-element-id')).toBe(false);
        expect(element.hasAttribute('data-form')).toBe(false);
        expect(shown(element)).toEqual(['Save']);
    });

    test('a press can wear a mark instead of its words, and its title is still its name', () => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        const drawn = place({ id: 'github', title: 'Sign in with GitHub', mark: svg, does: () => {} }).element;
        expect(drawn.querySelector('[data-face="title"]')!.firstChild).toBe(svg);
        expect(drawn.getAttribute('aria-label')).toBe('Sign in with GitHub');
        const glyph = place({ id: 'birth', title: 'A subcanvas', mark: '⧉', does: () => {} }).element;
        expect(glyph.querySelector('[data-face="title"]')!.textContent).toBe('⧉');
        expect(glyph.getAttribute('aria-label')).toBe('A subcanvas');
    });

    test('one press does it', async () => {
        const { element } = place({ id: 'save', title: 'Save', does: () => { done.push('save'); } });
        element.click();
        await settle();
        expect(done).toEqual(['save']);
    });

    test('two stages: the first press arms and says what the second does; the second does it', async () => {
        const { element } = place({ id: 'revoke', title: 'Revoke', again: 'the token stops working', does: () => { done.push('revoke'); } });
        element.click();
        await settle();
        expect(done).toEqual([]);
        expect(element.dataset.stage).toBe('armed');
        expect(shown(element)).toEqual(['Revoke']);
        const again = element.nextElementSibling as HTMLElement;
        expect(again.dataset.pressAgain).toBe('revoke');
        expect(again.textContent).toBe('again: the token stops working');
        element.click();
        await settle();
        expect(done).toEqual(['revoke']);
        expect(element.dataset.stage).toBe('rest');
        expect(element.nextElementSibling).toBeNull();
    });

    test('while it is being done it says so and takes no press', async () => {
        let finish!: () => void;
        const { element } = place({ id: 'save', title: 'Save', does: () => new Promise<void>((resolve) => { finish = resolve; }) });
        element.click();
        await settle();
        expect(element.dataset.stage).toBe('doing');
        expect((element as HTMLButtonElement).disabled).toBe(false);
        expect(element.getAttribute('aria-busy')).toBe('true');
        expect(shownFaces(element)).toEqual(['doing']);
        expect(element.textContent).toBe('Save');
        element.click();
        await settle();
        expect(element.dataset.stage).toBe('doing');
        finish();
        await settle();
        expect(element.dataset.stage).toBe('rest');
        expect(shown(element)).toEqual(['Save']);
    });
});

describe('Spike: "the immediate red communicates, irrevocable click, which is wrong for this."', () => {
    test('at rest every press wears the ax element\'s look, the irrevocable one too', () => {
        const presses: Press[] = [
            { id: 'a', title: 'Save', does: () => {} },
            { id: 'b', title: 'Unbind', again: 'it is unbound', does: () => {} },
            { id: 'c', title: 'Nuke', again: 'gone, for good', irrevocable: true, does: () => {} },
        ];
        for (const press of presses) {
            const { element } = place(press);
            expect(element.style.borderColor).toBe(AX.frame);
            // "how discordant the black button is compared to everything else": the ax ground, an element's own dark.
            expect(element.style.backgroundColor).toBe(AX.ground);
            expect(isColor(element.style.color, AX.ink)).toBe(true);
        }
    });

    test('armed, the irrevocable one turns no\'s colour; the one that can be undone takes the ax ink', async () => {
        const nuke = place({ id: 'nuke', title: 'Nuke', again: 'gone, for good', irrevocable: true, does: () => {} }).element;
        const unbind = place({ id: 'unbind', title: 'Unbind', again: 'it is unbound', does: () => {} }).element;
        nuke.click();
        unbind.click();
        await settle();
        expect(isColor(nuke.style.borderColor, MEANS.no)).toBe(true);
        expect(isColor(unbind.style.borderColor, AX.ink)).toBe(true);
    });

    test('a press that creates is at rest as every press and, armed, creates\' colour and shimmering', async () => {
        const plus = place({ id: 'plus', title: '+', again: 'the canvas is made', creates: true, does: () => {} }).element;
        expect(plus.style.borderColor).toBe(AX.frame);
        expect(plus.dataset.creates).toBeUndefined();
        plus.click();
        await settle();
        expect(isColor(plus.style.borderColor, CREATES.fill)).toBe(true);
        expect(plus.style.backgroundImage).toContain('linear-gradient');
        expect(plus.style.animationName).toBe('elements-press-shimmer');
    });

    test('the arming runs out, and the press is at rest again having done nothing', async () => {
        const { element } = place({ id: 'revoke', title: 'Revoke', again: 'the token stops working', armedForMs: 5, does: () => { done.push('revoke'); } });
        element.click();
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(element.dataset.stage).toBe('rest');
        expect(done).toEqual([]);
    });

    test('a failure is said beside the press, not in it, and the next press takes it away', async () => {
        let fail = true;
        const { element } = place({ id: 'save', title: 'Save', does: () => { if (fail) throw new Error('502 from the node'); } });
        element.click();
        await settle();
        const said = element.nextElementSibling as HTMLElement;
        expect(said.dataset.pressSaid).toBe('save');
        expect(said.textContent).toBe('502 from the node');
        expect(element.dataset.stage).toBe('rest');
        expect(shown(element)).toEqual(['Save']);
        fail = false;
        element.click();
        await settle();
        expect(element.nextElementSibling).toBeNull();
    });

    // "The fact that things can jump from under your finger and allow you to mishit"
    test('a failure is out of the flow, and pressed it goes and presses nothing under it', async () => {
        let under = 0;
        document.body.addEventListener('click', () => { under++; });
        const { element } = place({ id: 'save', title: 'Save', does: () => { throw new Error('502 from the node'); } });
        element.click();
        await settle();
        const said = element.nextElementSibling as HTMLElement;
        expect(said.style.getPropertyValue('position')).toBe('absolute');
        const before = under;
        said.click();
        expect(element.nextElementSibling).toBeNull();
        expect(under).toBe(before);
    });

    test('a press can be held back: never disabled, and pressed it says why beside it', async () => {
        const handle = place({ id: 'save', title: 'Save', does: () => { done.push('save'); } });
        handle.hold('nothing changed yet');
        expect((handle.element as HTMLButtonElement).disabled).toBe(false);
        expect(handle.element.getAttribute('aria-disabled')).toBe('true');
        expect(handle.element.title).toBe('nothing changed yet');
        handle.element.click();
        await settle();
        expect(done).toEqual([]);
        const said = handle.element.nextElementSibling as HTMLElement;
        expect(said.textContent).toBe('nothing changed yet');
        expect(said.getAttribute('role')).toBe('alert');
        handle.hold(null);
        expect(handle.element.getAttribute('aria-disabled')).toBe('false');
        expect(handle.element.hasAttribute('title')).toBe(false);
        handle.element.click();
        await settle();
        expect(done).toEqual(['save']);
        expect(handle.element.nextElementSibling).toBeNull();
    });

    // 「[Opus 5.5] CodeRabbit on #115: held at 0.4 opacity, Selenium's Invite read 3.32 to 1. "A colour that fails it is fixed, never」
    // 「[Opus 5.5] excused": held, it is drawn in HELD, which reads, not faded.」
    test('held, it is drawn in HELD, not faded; let go, in its ink again', () => {
        const handle = place({ id: 'invite', title: 'Invite', does: () => {} });
        handle.hold('only a session invites');
        expect(handle.element.style.getPropertyValue('opacity')).toBe('1');
        expect(isColor(handle.element.style.getPropertyValue('color'), HELD)).toBe(true);
        handle.hold(null);
        expect(isColor(handle.element.style.getPropertyValue('color'), HELD)).toBe(false);
    });

    // What a flow walked in a browser showed: the reason stood in red after the step was done.
    test('why it was held goes the moment the hold is lifted, without another press', async () => {
        const handle = place({ id: 'done', title: 'Done', does: () => {} });
        handle.hold("paste the wizard's snippet");
        handle.element.click();
        await settle();
        expect(handle.element.nextElementSibling?.textContent).toBe("paste the wizard's snippet");
        handle.hold(null);
        expect(handle.element.nextElementSibling).toBeNull();
    });

    test('held with something else to do, pressed it does that, and adds nothing beside it', async () => {
        let asked = 0;
        const handle = place({ id: 'done', title: 'Done', does: () => {} });
        handle.hold('a name is needed', () => { asked++; });
        handle.element.click();
        await settle();
        expect(asked).toBe(1);
        expect(handle.element.nextElementSibling).toBeNull();
        expect(handle.element.title).toBe('');
        expect(handle.element.getAttribute('aria-description')).toBe('a name is needed');
        handle.hold(null);
        expect(handle.element.hasAttribute('aria-description')).toBe(false);
    });

    // 「[Opus 5.6] CodeRabbit on #143: a press that waits for what no field shows was pressed, and nothing was seen.」
    test('held with something else to do that shows nothing, pressed it says why, until it is held no longer', async () => {
        const handle = place({ id: 'done', title: 'Done', does: () => {} });
        handle.hold('a name is needed', () => false);
        handle.element.click();
        await settle();
        expect(handle.element.nextElementSibling!.textContent).toBe('a name is needed');
        handle.hold(null);
        expect(handle.element.nextElementSibling).toBeNull();
    });

    test('a failure that is a field\'s is said at that field, which points to it, and the next press takes it away', async () => {
        const field = document.createElement('div');
        field.setAttribute('aria-describedby', 'hint');
        document.body.appendChild(field);
        let fail = true;
        const { element } = place({ id: 'save', title: 'Save', does: () => { if (fail) throw new AtField(field, 'a name is needed'); } });
        element.click();
        await settle();
        const said = field.nextElementSibling as HTMLElement;
        // "If the inputfield became red border, that communicates it."
        expect(isColor(field.style.getPropertyValue('border-color'), MEANS.no)).toBe(true);
        expect(said.style.getPropertyValue('clip-path')).toBe('inset(50%)');
        expect(said.textContent).toBe('a name is needed');
        expect(said.getAttribute('role')).toBe('alert');
        expect(field.getAttribute('aria-invalid')).toBe('true');
        expect(field.getAttribute('aria-describedby')).toBe(`hint ${said.id}`);
        expect(element.nextElementSibling).toBeNull();
        fail = false;
        element.click();
        await settle();
        expect(field.nextElementSibling).toBe(element);
        expect(field.style.getPropertyValue('border-color')).toBe('');
        expect(field.hasAttribute('aria-invalid')).toBe(false);
        expect(field.getAttribute('aria-describedby')).toBe('hint');
    });

    // 「[Opus 5.6] CodeRabbit on #143: each put back what it found, and the second found the first's red.」
    for (const order of [[0, 1], [1, 0]] as const) {
        test(`two presses that find one field wrong: it is wrong until both are done with it (${order.join(', then ')})`, async () => {
            const field = document.createElement('input');
            field.setAttribute('aria-describedby', 'hint');
            document.body.appendChild(field);
            let fail = true;
            const two = ['save', 'send'].map((id) => place({ id, title: id, does: () => { if (fail) throw new AtField(field, `${id} needs a name`); } }).element);
            for (const element of two) { element.click(); await settle(); }
            expect(field.getAttribute('aria-describedby')!.split(' ')).toHaveLength(3);
            fail = false;
            two[order[0]]!.click();
            await settle();
            expect(isColor(field.style.getPropertyValue('border-color'), MEANS.no)).toBe(true);
            expect(field.getAttribute('aria-invalid')).toBe('true');
            two[order[1]]!.click();
            await settle();
            expect(field.style.getPropertyValue('border-color')).toBe('');
            expect(field.hasAttribute('aria-invalid')).toBe(false);
            expect(field.getAttribute('aria-describedby')).toBe('hint');
        });
    }

    // 「[Opus 5.6] CodeRabbit on #143.」
    test('a field its host said is wrong already is still wrong after a press that found it so too', async () => {
        const field = document.createElement('input');
        field.setAttribute('aria-invalid', 'grammar');
        document.body.appendChild(field);
        let fail = true;
        const { element } = place({ id: 'save', title: 'Save', does: () => { if (fail) throw new AtField(field, 'a name is needed'); } });
        element.click();
        await settle();
        expect(field.getAttribute('aria-invalid')).toBe('true');
        fail = false;
        element.click();
        await settle();
        expect(field.getAttribute('aria-invalid')).toBe('grammar');
    });

    // 「[Opus 5.6] CodeRabbit on #143: what a host wrote for one side was lost. And what is written while it is red is kept.」
    test('a field\'s own style is as it was once it is no longer wrong, with what was written on it since', async () => {
        const field = document.createElement('input');
        field.style.setProperty('border-top-color', 'blue', 'important');
        field.style.setProperty('height', '40px');
        document.body.appendChild(field);
        let fail = true;
        const { element } = place({ id: 'save', title: 'Save', does: () => { if (fail) throw new AtField(field, 'a name is needed'); } });
        element.click();
        await settle();
        expect(isColor(field.style.getPropertyValue('border-color'), MEANS.no)).toBe(true);
        field.style.setProperty('width', '80px');
        field.style.removeProperty('height');
        fail = false;
        element.click();
        await settle();
        expect(['border-top-color', 'border-left-color', 'outline-offset', 'width', 'height'].map((name) => field.style.getPropertyValue(name)))
            .toEqual(['blue', '', '', '80px', '']);
        expect(field.style.getPropertyPriority('border-top-color')).toBe('important');
    });

    // 「[Opus 5.6] CodeRabbit on #143: it failed once its window was gone, and listened to the page all the same.」
    test('a press that fails out of the page listens to nothing, and is said over it once it is in', async () => {
        let heard = 0;
        const add = document.addEventListener;
        document.addEventListener = ((type: string, ...rest: [never, never]) => { if (type === 'scroll') heard++; add.call(document, type, ...rest); }) as never;
        const Real = globalThis.ResizeObserver;
        const told: (() => void)[] = [];
        globalThis.ResizeObserver = class { constructor(tell: () => void) { told.push(tell); } observe() {} unobserve() {} disconnect() {} } as never;
        try {
            const { element } = pressFrom({ id: 'save', title: 'Save', does: () => { throw new Error('502 from the node'); } });
            const window_ = document.createElement('div');
            window_.appendChild(element);
            element.click();
            await settle();
            expect(element.nextElementSibling!.textContent).toBe('502 from the node');
            expect(heard).toBe(0);
            document.body.appendChild(window_);
            for (const tell of told) tell();
            for (const tell of told) tell();
            expect(heard).toBe(1);
            // 「[Opus 5.6] Put away with its window, and back.」
            window_.remove();
            for (const tell of told) tell();
            document.body.appendChild(window_);
            for (const tell of told) tell();
            expect(heard).toBe(2);
            window_.remove();
        } finally {
            document.addEventListener = add;
            globalThis.ResizeObserver = Real;
        }
    });

    test('Escape on a press that said why takes it back, and is heard by nothing else; elsewhere it is not the press\'s', async () => {
        const { element } = place({ id: 'save', title: 'Save', does: () => { throw new Error('502 from the node'); } });
        const other = document.body.appendChild(document.createElement('button'));
        const heard: string[] = [];
        const hear = (e: Event) => { heard.push((e as KeyboardEvent).key); };
        document.addEventListener('keydown', hear, true);
        const key = (at: HTMLElement, name: string) => { at.focus(); at.dispatchEvent(Object.assign(new Event('keydown', { bubbles: true, cancelable: true }), { key: name })); };
        try {
            element.click();
            await settle();
            key(other, 'Escape');
            key(element, 'a');
            expect(element.nextElementSibling!.textContent).toBe('502 from the node');
            key(element, 'Escape');
            expect(element.nextElementSibling).toBe(other);
            expect(heard).toEqual(['Escape', 'a']);
            key(element, 'Escape');
            expect(heard).toEqual(['Escape', 'a', 'Escape']);
        } finally {
            document.removeEventListener('keydown', hear, true);
        }
    });

    // 「[Opus 5.6] CodeRabbit on #143: a press that failed in an approval that failed. One Escape took both.」
    for (const order of [['outer', 'inner'], ['inner', 'outer']] as const) {
        test(`one said inside what another is said of: Escape takes the inner one, the next the outer (${order[0]} said first)`, () => {
            const outer = document.body.appendChild(document.createElement('div'));
            const inner = outer.appendChild(document.createElement('button'));
            const went: string[] = [];
            const away: Record<string, () => void> = {};
            for (const which of order) {
                const line = document.body.appendChild(document.createElement('div'));
                away[which] = sayOver(line, which === 'outer' ? outer : inner, () => { went.push(which); away[which]!(); });
            }
            const escape = () => inner.dispatchEvent(Object.assign(new Event('keydown', { bubbles: true, cancelable: true }), { key: 'Escape' }));
            inner.focus();
            escape();
            expect(went).toEqual(['inner']);
            escape();
            expect(went).toEqual(['inner', 'outer']);
        });
    }

    test('what is said listens to the page only while it is there', async () => {
        const on = new Set<unknown>();
        const undo = [document, window].map((target) => {
            const { addEventListener: add, removeEventListener: remove } = target;
            target.addEventListener = ((type: string, heard: unknown, how: never) => { if (type === 'scroll' || type === 'resize') on.add(`${type}`); add.call(target, type, heard as never, how); }) as never;
            target.removeEventListener = ((type: string, heard: unknown, how: never) => { on.delete(`${type}`); remove.call(target, type, heard as never, how); }) as never;
            return () => { target.addEventListener = add; target.removeEventListener = remove; };
        });
        try {
            const { element } = place({ id: 'save', title: 'Save', does: () => { throw new Error('502 from the node'); } });
            element.click();
            await settle();
            expect(on.size).toBe(2);
            (element.nextElementSibling as HTMLElement).click();
            expect(on.size).toBe(0);
        } finally {
            for (const back of undo) back();
        }
    });

    // What does not compile is press.misuse.ts's, under bun run typecheck.
    test('a caller with no types is stopped where the compiler stops a typed one', () => {
        const untyped = (said: Record<string, unknown>) => () => pressFrom(said as unknown as Press);
        expect(untyped({ id: 'x', title: 'Nuke', irrevocable: true, does: () => {} })).toThrow(TypeError);
        expect(untyped({ id: 'y', title: 'Save', variant: 'danger', does: () => {} })).toThrow(TypeError);
        expect(untyped({ id: 'z', title: 'Revoke', again: '', does: () => {} })).toThrow(TypeError);
        expect(untyped({ id: '', title: 'Save', does: () => {} })).toThrow(TypeError);
        expect(untyped({ id: 'c', title: '+', creates: true, does: () => {} })).toThrow(TypeError);
        expect(untyped({ id: 'd', title: 'Nuke', again: 'x', creates: true, irrevocable: true, does: () => {} })).toThrow(TypeError);
    });
});

describe('Spike: "To be clear that you\'re arming the button and can then press to confirm"', () => {
    test('armed, it is filled with what its outline said: the ink, or no\'s colour', async () => {
        const unbind = place({ id: 'unbind', title: 'Unbind', again: 'it is unbound', does: () => {} }).element;
        const nuke = place({ id: 'nuke', title: 'Nuke', again: 'gone, for good', irrevocable: true, does: () => {} }).element;
        unbind.click();
        nuke.click();
        await settle();
        expect(isColor(unbind.style.backgroundColor, AX.ink)).toBe(true);
        expect(isColor(unbind.style.color, '#000')).toBe(true);
        expect(isColor(nuke.style.backgroundColor, MEANS.no)).toBe(true);
        expect(isColor(nuke.style.color, ON_MEANS.no)).toBe(true);
    });

    test('armed, a bar runs out across its foot for as long as it stays armed, and is gone at rest', async () => {
        const { element } = place({ id: 'revoke', title: 'Revoke', again: 'the token stops working', armedForMs: 3000, does: () => {} });
        const bar = element.querySelector<HTMLElement>('[data-press-runs-out]')!;
        expect(bar.style.visibility).toBe('hidden');
        expect(bar.style.position).toBe('absolute');
        element.click();
        await settle();
        expect(bar.style.visibility).toBe('visible');
        expect(bar.style.animationDuration).toBe('3000ms');
        element.click();
        await settle();
        expect(bar.style.visibility).toBe('hidden');
    });

    test('the arming that runs out takes what it said beside the press with it', async () => {
        const { element } = place({ id: 'revoke', title: 'Revoke', again: 'the token stops working', armedForMs: 5, does: () => {} });
        element.click();
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(element.nextElementSibling).toBeNull();
    });
});

describe('Jenny: "I just want a preselection of sizes"', () => {
    test('there are three boxes, the square and the circle, each a width and a height', () => {
        expect(Object.keys(PRESS_SIZES)).toEqual(['sm', 'md', 'lg', 'square', 'circle']);
        for (const box of Object.values(PRESS_SIZES)) {
            expect(box.width).toBeGreaterThan(0);
            expect(box.height).toBeGreaterThanOrEqual(44);
        }
    });

    test('the package picks the box by the form the press stands in', () => {
        expect(pressSizeFor('window')).toBe('sm');
        expect(pressSizeFor('canvasPlaced')).toBe('sm');
        expect(pressSizeFor('panel')).toBe('md');
        expect(pressSizeFor('workspace')).toBe('md');
        expect(pressSizeFor('canvasExpanded')).toBe('md');
        expect(pressSizeFor(null)).toBe('lg');
    });

    test('the box is the page rule\'s, by form; the press carries no size of its own', () => {
        const { element } = place({ id: 'save', title: 'Save', does: () => {} });
        const rule = document.getElementById('elements-press-size')!.textContent!;
        expect(rule).toContain('@layer elements');
        expect(rule).toContain(`[data-form="panel"] [data-press]`);
        expect(rule).toContain(`width: ${PRESS_SIZES.md.width}px !important; height: ${PRESS_SIZES.md.height}px !important;`);
        expect(rule).toContain(`[data-form="window"] [data-press]`);
        for (const name of ['width', 'height', 'min-height', 'min-width', 'padding']) {
            expect(element.style.getPropertyValue(name)).toBe('');
        }
    });

    test('nothing is reserved in it: a press holds its title and its doing, whatever it is', async () => {
        const single = place({ id: 'save', title: 'Save', does: () => {} }).element;
        const twice = place({ id: 'revoke', title: 'Revoke', again: 'the token stops working', does: () => {} }).element;
        expect(faces(single)).toEqual(['title', 'doing']);
        expect(faces(twice)).toEqual(['title', 'doing']);
        twice.click();
        await settle();
        expect(faces(twice)).toEqual(['title', 'doing']);
    });

    test('a face is never taken out of the layout: it is unseen, not gone', async () => {
        const { element } = place({ id: 'revoke', title: 'Revoke', again: 'the token stops working', does: () => {} });
        element.click();
        await settle();
        for (const face of element.querySelectorAll<HTMLElement>('[data-face]')) {
            expect(face.hidden).toBe(false);
            expect(face.style.display).not.toBe('none');
        }
    });
});

describe('"the square buttons you know, each with their logo and so on,"', () => {
    const logo = () => document.createElementNS('http://www.w3.org/2000/svg', 'svg');

    test('Tim: a square wears its mark, says its name to who cannot see it, and does it', async () => {
        const mark = logo();
        const { element } = place({ id: 'google', title: 'Google', square: true, mark, does: () => { done.push('google'); } });
        expect(element.dataset.pressSquare).toBe('');
        expect(element.querySelector('[data-face="title"]')!.firstChild).toBe(mark);
        expect(element.getAttribute('aria-label')).toBe('Google');
        expect(element.title).toBe('Google');
        element.click();
        await settle();
        expect(done).toEqual(['google']);
    });

    test('Tim: the one that was picked stays picked through its press, until it is not', async () => {
        const handle = pressFrom({ id: 'google', title: 'Google', square: true, mark: logo(), does: () => { handle.pick(true); } });
        document.body.appendChild(handle.element);
        expect(handle.element.hasAttribute('data-picked')).toBe(false);
        handle.element.click();
        await settle();
        expect(handle.element.hasAttribute('data-picked')).toBe(true);
        handle.pick(false);
        expect(handle.element.hasAttribute('data-picked')).toBe(false);
    });

    test('Spike: a failure is said beside it, as beside every press', async () => {
        const { element } = place({ id: 'google', title: 'Google', square: true, mark: logo(), does: () => { throw new Error('502 from the node'); } });
        element.click();
        await settle();
        expect(element.nextElementSibling?.textContent).toBe('502 from the node');
    });

    test('Spike: held and let go, it still says its name on a hover', () => {
        const { element, hold } = place({ id: 'google', title: 'Google', square: true, mark: logo(), does: () => {} });
        hold('the key does not exist yet');
        expect(element.title).toBe('the key does not exist yet');
        hold(null);
        expect(element.title).toBe('Google');
    });

    test('Spike: a square has a mark and one stage', () => {
        const untyped = (said: Record<string, unknown>) => () => pressFrom(said as unknown as Press);
        expect(untyped({ id: 'a', title: 'Google', square: true, does: () => {} })).toThrow(TypeError);
        expect(untyped({ id: 'b', title: 'Google', square: false, mark: 'G', does: () => {} })).toThrow(TypeError);
        expect(untyped({ id: 'c', title: 'Google', square: true, mark: 'G', again: 'x', does: () => {} })).toThrow(TypeError);
    });

    test('Jenny: its box and its look are the page rule\'s, whatever form it stands in', () => {
        const { element } = place({ id: 'google', title: 'Google', square: true, mark: logo(), does: () => {} });
        const rule = document.getElementById('elements-press-size')!.textContent!;
        const { width, height } = PRESS_SIZES.square;
        expect(width).toBe(height);
        expect(rule.lastIndexOf(`width: ${width}px !important; height: ${height}px !important;`)).toBeGreaterThan(rule.lastIndexOf('[data-form='));
        for (const name of ['width', 'height', 'padding', 'border-color', 'background-color']) {
            expect(element.style.getPropertyValue(name)).toBe('');
        }
    });
});

// "two circle buttons could represent the respective meanings ios already uses"
describe('a press that is a circle', () => {
    const untyped = (press: unknown) => () => pressFrom(press as Press);

    test('Tim: it wears its mark, says its name to who cannot see it, and does it', async () => {
        const done: string[] = [];
        const { element } = pressFrom({ id: 'shares', title: 'Share', circle: true, mark: 'S', does: () => { done.push('shared'); } });
        document.body.appendChild(element);
        expect(element.dataset.pressCircle).toBe('');
        expect(element.getAttribute('aria-label')).toBe('Share');
        element.click();
        await Promise.resolve();
        expect(done).toEqual(['shared']);
    });

    test('Tim: it is as large as a square, and round', () => {
        pressFrom({ id: 'shares', title: 'Share', circle: true, mark: 'S', does: () => {} });
        const rule = document.getElementById('elements-press-size')!.textContent!;
        expect(PRESS_SIZES.circle).toEqual(PRESS_SIZES.square);
        expect(rule).toMatch(/\[data-press-circle\] \{ width: 52px !important; height: 52px !important;[^}]*border-radius: 50% !important/);
    });

    test('Spike: a circle has a mark and one stage, and is no square', () => {
        expect(untyped({ id: 'a', title: 'Share', circle: true, does: () => {} })).toThrow(TypeError);
        expect(untyped({ id: 'b', title: 'Share', circle: false, mark: 'S', does: () => {} })).toThrow(TypeError);
        expect(untyped({ id: 'c', title: 'Share', circle: true, mark: 'S', again: 'x', does: () => {} })).toThrow(TypeError);
        expect(untyped({ id: 'd', title: 'Share', circle: true, square: true, mark: 'S', does: () => {} })).toThrow(TypeError);
    });
});

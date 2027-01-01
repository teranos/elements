/**
 * 「[Fable 5.2] A surface an agent says, drawn: A2UI v1.0 messages as one node.」
 *
 * 「[Fable 5.2] An agent says what is on it, as data (https://a2ui.org/specification/v1.0-a2ui/): its components by name, and the」
 * 「[Fable 5.2] data they read. How each looks is the package's: a Button is a press (forms/press.ts), a TextField a field」
 * 「[Fable 5.2] (forms/field.ts), a ChoicePicker a list of its options, one under another. What a person types or」
 * 「[Fable 5.2] chooses is kept on the surface and sent nowhere; a press hands the host A2UI's action, with it in its context.」
 * 「[Fable 5.2] Where that goes is the host's. A component not drawn yet is said in place, and what is around it is drawn.」
 *
 * 「[Fable 5.2] A surface is not a message, and a chat holds many. It has a name and a life of its own: created once, told more as often as its agent」
 * 「[Fable 5.2] likes, deleted when it is done.」
 * 「[Fable 5.2] A surface whose root is the package's Pill is one (surfacePillFrom).」
 */

import { checkboxFrom } from '../forms/checkbox';
import { dividerFrom } from '../divider';
import { pressFrom } from '../forms/press';
import { failure, sayOver } from '../forms/said';
import { pillFrom } from '../forms/pill';
import { fieldFrom } from '../forms/field';
import { sliderFrom } from '../forms/slider';
import { dateTimeFrom, dateTimeRefused, type DateTime } from '../forms/date-time';
import { sizeText } from '../text';
import { gapAt } from '../gap';
import { approvalFrom, renderApprovals, MARKS, type Approval, type ApprovalHandle, type ApprovalOption, type ApprovalRoll, type ApprovalStep } from '../approvals/approvals';
import { declareScroller } from './scroll';
import type { SegmentState } from '../approvals/segments';
import { table } from '../approvals/grow';
import { sparklineFrom } from '../sparkline';
import { chronographFrom } from '../chronograph';

/** A2UI's basic catalog: what a surface is drawn from when it names no other. */
export const SURFACE_CATALOG = 'https://a2ui.org/specification/v1_0/catalogs/basic/catalog.json';

/**
 * 「[Fable 5.2] The package's own catalog (catalog/v1/catalog.json): the basic one, and what the basic one has no word for. A」
 * 「[Fable 5.2] Press is the package's press, of one stage or two (forms/press.ts). A component of any other catalog is said」
 * 「[Fable 5.2] not drawn.」
 */
export const ELEMENTS_CATALOG = 'https://github.com/teranos/elements/blob/main/catalog/v1/catalog.json';

/** What a renderer tells an agent of a press: A2UI's `action` (renderer_to_agent.json). */
export interface SurfaceAction {
    name: string;
    surfaceId: string;
    sourceComponentId: string;
    /** When it was pressed, ISO 8601. */
    timestamp: string;
    /** What the agent asked to be told, every path read from the surface's data as it is now. */
    context: Record<string, unknown>;
    userMessage?: string;
}

const IMAGE_SIZES = ['icon', 'avatar', 'smallFeature', 'mediumFeature', 'largeFeature', 'header'] as const;
const IMAGE_FITS = ['contain', 'cover', 'fill', 'none', 'scaleDown'] as const;

/** An Image as the agent said it, in A2UI's names, each one that A2UI has. */
export interface SurfaceImage {
    id: string;
    /** Which picture: whatever the agent named it by. */
    url: string;
    /** What is on it, in words; empty where the agent said nothing of it. */
    description: string;
    size?: typeof IMAGE_SIZES[number];
    fit?: typeof IMAGE_FITS[number];
}

/** A picture, drawn. */
export interface SurfaceImageHandle {
    /** One node for its whole life. */
    element: HTMLElement;
    /** Another picture, or other words for this one. */
    say(url: string, description: string): void;
    /** It is shown no longer. */
    dispose(): void;
}

const among = <T extends string>(all: readonly T[], said: unknown): said is T => (all as readonly unknown[]).includes(said);

export interface Surface {
    /** A2UI messages, in order; one of them creates the surface. */
    messages: readonly unknown[];
    /** Handed each action. A throw is said beside the press that was pressed. */
    onAction?: (action: SurfaceAction) => void | Promise<void>;
    /** Who draws an Image: a package outside this one, teranos/media-assets. Without it none is drawn, and nobody is asked for it. */
    image?: (said: SurfaceImage) => SurfaceImageHandle;
    /** Told whenever what the surface says of itself may have changed: its title, or that it is deleted. */
    onChange?: () => void;
}

export interface SurfaceHandle {
    /** The surface: one node for its whole life. */
    element: HTMLElement;
    /** What the agent says after: more components, more data, or that it is deleted. Refused whole, or taken whole. */
    say(messages: readonly unknown[]): void;
    /** What it says at rest, when its root is the package's Pill: null when it is not, or says nothing. */
    title(): string | null;
    /** Its agent deleted it. */
    deleted(): boolean;
    /** Its host shows it no more: what draws its pictures lets go of them, and what is said after draws nothing. Not for one only taken from the page to be put elsewhere. */
    dispose(): void;
}

/** A surface as a pill: what an agent keeps standing in a chat's input field while the thing it is about lasts. */
export interface SurfacePill {
    /** The pill: one node for its whole life (forms/pill.ts). Gone from sight once its surface is deleted. */
    element: HTMLElement;
    say(messages: readonly unknown[]): void;
    /** As its surface's. */
    dispose(): void;
}

const STATES: readonly string[] = ['waiting', 'running', 'done', 'failed'];

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

const owns = (of: object, key: PropertyKey): boolean => Object.prototype.hasOwnProperty.call(of, key);

const copy = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

/** A JSON Pointer's steps (RFC 6901). */
function steps(pointer: string): string[] {
    if (pointer === '' || pointer === '/') return [];
    return pointer.split('/').slice(1).map((step) => step.split('~1').join('/').split('~0').join('~'));
}

function read(data: unknown, pointer: string): unknown {
    let at = data;
    for (const step of steps(pointer)) {
        if (Array.isArray(at)) at = at[Number(step)];
        // 「[Opus 5.6] What every object has, `toString` say, is no data.」
        else if (isObject(at)) at = owns(at, step) ? at[step] : undefined;
        else return undefined;
    }
    return at;
}

/** 「[Opus 5.6] As its own, whatever it is called: `__proto__` assigned would be what it is made of, not what it holds.」 */
const put = (at: object, key: PropertyKey, value: unknown): void => {
    Object.defineProperty(at, key, { value, writable: true, enumerable: true, configurable: true });
};

/** Writes a value where a pointer says, making what holds it on the way; undefined takes it away. Returns the data. */
function written(data: unknown, pointer: string, value: unknown): unknown {
    const path = steps(pointer);
    if (!path.length) return value === undefined ? {} : value;
    const root: unknown = isObject(data) || Array.isArray(data) ? data : {};
    let at = root as Json | unknown[];
    path.forEach((step, i) => {
        const key = (Array.isArray(at) ? Number(step) : step) as never;
        if (i === path.length - 1) {
            if (value === undefined && !Array.isArray(at)) delete at[key];
            else put(at, key, value);
            return;
        }
        // 「[Opus 5.6] Only what is its own is written into, never what every object shares.」
        const next = owns(at, key) ? at[key] as unknown : undefined;
        if (!isObject(next) && !Array.isArray(next)) put(at, key, {});
        at = at[key] as Json | unknown[];
    });
    return root;
}

/** A path as said in a component, from where that component stands: one not starting at the root is its own item's. */
const from = (scope: string, path: string): string => (path.startsWith('/') ? path : `${scope}/${path}`);

const KINDS = ['createSurface', 'updateComponents', 'updateDataModel', 'deleteSurface'] as const;
type Kind = typeof KINDS[number];
const UNTOLD = ['callRendererFunction', 'agentFunctionResponse'];

const JUSTIFY: Record<string, string> = {
    start: 'flex-start', end: 'flex-end', center: 'center', stretch: 'stretch',
    spaceBetween: 'space-between', spaceAround: 'space-around', spaceEvenly: 'space-evenly',
};
const ALIGN: Record<string, string> = { start: 'flex-start', end: 'flex-end', center: 'center', stretch: 'stretch' };

/** A choice's options: a list, one under another. */
const LIST: Record<string, string> = { display: 'flex', 'flex-direction': 'column' };
/** An option in that list: the whole line, its words at its start. */
const IN_LIST: Record<string, string> = { display: 'block', width: '100%', 'text-align': 'left' };

/** A function call where a value goes: not answered yet. */
const CALLED = Symbol('called');

/** 「[Opus 5.6] One of a component's checks: what must hold, and what is said when it does not.」 */
interface Check {
    holds: () => boolean;
    says: string;
    /** 「[Opus 5.6] Where in the data what it checks is: a field bound there is what shows it.」 */
    path: string | null;
}

/** 「[Opus 5.6] A2UI's `required`: not null, not undefined, not empty. A space is something, and so are 0 and false.」 */
const isThere = (v: unknown): boolean => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0);

/** A surface, to put where what an element holds goes. */
export function surfaceFrom(surface: Surface): SurfaceHandle {
    const element = document.createElement('div');
    let id: string | null = null;
    let catalog: string | undefined;
    let deleted = false;
    let data: unknown = {};
    const components = new Map<string, Json>();
    /** What reads the data again when it changes: true when what it drew can no longer say it, and all is drawn anew. */
    let readers: (() => boolean | void)[] = [];
    /** The roll being drawn, while one is: its approvals put themselves in it. */
    let rolling: { roll: ApprovalRoll; pressed: Map<Approval, (option: ApprovalOption, step: ApprovalStep) => void> } | null = null;

    /** 「[Opus 5.6] The fields a person has been in and left, each by its component and where in the data it stands, and that place: these show that they are wrong, drawn anew or not.」 */
    const beenIn = new Map<string, string>();
    /** 「[Opus 5.6] Where in the data each held press that was pressed waits, by its component and where in the data it stands, and that place: a field bound there shows it.」 */
    const waitedFor = new Map<string, { scope: string; paths: Set<string> }>();
    /** 「[Opus 5.6] Where in the data the fields that are drawn are bound.」 */
    const fieldsAt = new Set<string>();
    /** 「[Opus 5.6] The checks of each press that is drawn, by the same.」 */
    let pressChecks = new Map<string, Check[]>();
    /** 「[Opus 5.6] The fields that are drawn, each showing whether it is wrong: asked once every press is drawn too.」 */
    let shows: (() => void)[] = [];
    /** 「[Opus 5.6] Where in the data each list is that was drawn.」 */
    const lists = new Set<string>();
    /** 「[Opus 5.6] The pictures that are drawn, each by its name and how it is drawn: drawn anew it is the same one.」 */
    let pictures = new Map<string, SurfaceImageHandle>();
    let hadPictures = new Map<string, SurfaceImageHandle>();
    /** 「[Opus 5.6] All is being drawn anew: an input that loses the focus by being taken out was not left by anybody.」 */
    let drawing = false;

    /** Each message's kind and what it says, or a throw: nothing of a list is taken unless all of it can be. */
    const understood = (messages: readonly unknown[]): { kind: Kind; says: Json }[] => {
        let created = id !== null;
        let gone = deleted;
        let named = id;
        const all = messages.map((message, i) => {
            if (!isObject(message)) throw new TypeError(`message ${i} of a surface is no object`);
            if (message.version !== '1.0') throw new TypeError(`a surface speaks A2UI 1.0, and message ${i} says ${String(message.version)}`);
            const untold = UNTOLD.find((kind) => kind in message);
            if (untold) throw new TypeError(`a surface is not told ${untold} yet`);
            const kind = KINDS.find((k) => k in message);
            const says = kind ? message[kind] : undefined;
            if (!kind || !isObject(says) || typeof says.surfaceId !== 'string' || !says.surfaceId) {
                throw new TypeError(`message ${i} of a surface says none of ${KINDS.join(', ')} for a surface it names`);
            }
            if (named !== null && says.surfaceId !== named) throw new TypeError(`this surface is ${named}, and message ${i} is for another`);
            if (gone) throw new TypeError(`surface ${says.surfaceId} was deleted`);
            if (kind === 'createSurface') {
                if (created) throw new TypeError(`surface ${says.surfaceId} is created once`);
                created = true;
                named = says.surfaceId;
            } else if (!created) {
                throw new TypeError(`surface ${says.surfaceId} is told something before it is created`);
            }
            if (kind === 'deleteSurface') gone = true;
            if (says.components !== undefined) {
                if (!Array.isArray(says.components) || says.components.some((c) => !isObject(c) || typeof c.id !== 'string' || typeof c.component !== 'string')) {
                    throw new TypeError(`message ${i} of surface ${says.surfaceId}: each component has an id and says which component it is`);
                }
            }
            return { kind, says };
        });
        if (!created) throw new TypeError('a surface is created: no message says createSurface');
        return all;
    };

    const value = (said: unknown, scope: string): unknown => {
        if (isObject(said) && typeof said['@path'] === 'string') return read(data, from(scope, said['@path']));
        if (isObject(said) && '@call' in said) return CALLED;
        return said;
    };
    const words = (said: unknown, scope: string): string => {
        const v = value(said, scope);
        return v === undefined || v === null || v === CALLED ? '' : String(v);
    };
    const bound = (said: unknown, scope: string): string | null =>
        (isObject(said) && typeof said['@path'] === 'string' ? from(scope, said['@path']) : null);

    /**
     * 「[Opus 5.6] A component's `@checks`, in order, or why it cannot be drawn with them: a check that is not answered is said in」
     * 「[Opus 5.6] place, never passed over, or what is wrong would be taken for right.」
     */
    const checksOf = (c: Json, scope: string): Check[] | string => {
        const said = c['@checks'];
        if (said === undefined) return [];
        if (!Array.isArray(said)) return 'with checks that are no list is not drawn';
        const checks: Check[] = [];
        for (const rule of said) {
            const condition = isObject(rule) ? rule.condition : undefined;
            if (isObject(condition) && '@path' in condition) return 'with a check of a path is not drawn yet';
            if (!isObject(condition) || typeof condition['@call'] !== 'string') return 'with a check that calls nothing is not drawn';
            const of = condition.catalogId ?? catalog;
            if (of !== undefined && of !== SURFACE_CATALOG && of !== ELEMENTS_CATALOG) return 'with a check of another catalog is not drawn yet';
            if (condition['@call'] !== 'required') return `with a check of ${condition['@call']} is not drawn yet`;
            const args = condition.args;
            if (!isObject(args) || !('value' in args)) return 'with a check that names no value is not drawn';
            if (value(args.value, scope) === CALLED) return 'with a check of a function call is not drawn yet';
            checks.push({
                holds: () => isThere(value(args.value, scope)),
                path: bound(args.value, scope),
                says: typeof rule.message === 'string' && rule.message ? rule.message : 'a value is needed',
            });
        }
        return checks;
    };
    /** 「[Opus 5.6] What the first check that fails says, or null: they all hold.」 */
    const failing = (checks: Check[]): string | null => checks.find((check) => !check.holds())?.says ?? null;

    /** Said where something would stand, of what is not drawn. */
    const undrawn = (what: string, says: string): HTMLElement => {
        const node = document.createElement('div');
        node.dataset.surfaceUndrawn = what;
        node.textContent = says;
        sizeText(node, 'sm');
        return node;
    };

    const changed = () => {
        if (readers.map((reader) => reader()).some((anew) => anew === true)) draw();
        surface.onChange?.();
    };
    const write = (path: string, v: unknown) => {
        data = written(data, path, v);
        changed();
    };

    /** 「[Opus 5.6] What is asked of a field by the presses that were pressed, or null.」 */
    const askedOf = (path: string): string | null => {
        for (const [key, { paths }] of waitedFor) {
            const says = paths.has(path) ? failing((pressChecks.get(key) ?? []).filter((check) => check.path === path)) : null;
            if (says !== null) return says;
        }
        return null;
    };

    /** 「[Opus 5.6] What stands here is another now: what was so of the one that stood in its place is not so of it.」 */
    const forget = (path: string) => {
        const under = (at: string) => `${at}/`.startsWith(`${path}/`);
        for (const [key, scope] of beenIn) if (under(scope)) beenIn.delete(key);
        for (const [key, { scope, paths }] of waitedFor) {
            if (under(scope)) waitedFor.delete(key);
            for (const at of paths) if (under(at)) paths.delete(at);
        }
    };
    /**
     * 「[Opus 5.6] The agent writes the data. An item it says anew, whole, may be another; one it writes in is the same one still.」
     * 「[Opus 5.6] Added to at its end, a list's items stand where they stood. Fewer, which one went is not known, and none is told」
     * 「[Opus 5.6] off for another.」
     */
    const told = (path: string, v: unknown) => {
        // 「[Opus 5.6] Only a list that is written whole, or has one item written whole, can have others in it.」
        const at = `/${steps(path).map((step) => step.split('~').join('~0').split('/').join('~1')).join('/')}`;
        const items = (list: string) => { const is = read(data, list); return Array.isArray(is) ? is.map((item) => JSON.stringify(item) ?? '') : []; };
        const whole = (list: string) => at === '/' || `${list}/`.startsWith(`${at}/`) || at.slice(0, at.lastIndexOf('/')) === list;
        const were = Array.from(lists).filter(whole).map((list) => [list, items(list)] as const);
        data = written(data, path, v);
        for (const [list, was] of were) {
            const now = items(list);
            const others = was.flatMap((item, i) => (item === now[i] ? [] : [`${list}/${i}`]));
            if (now.length < was.length || (now.length > was.length && others.length)) forget(list);
            else others.forEach(forget);
        }
    };

    const holds = (c: Json, node: HTMLElement, scope: string, held: ReadonlySet<string>, nth: string) => {
        const children = c.children;
        if (Array.isArray(children)) {
            for (const child of children) node.appendChild(drawn(String(child), scope, held, nth));
            return;
        }
        if (isObject(children) && typeof children.componentId === 'string' && typeof children.path === 'string') {
            const path = from(scope, children.path);
            const many = () => { const list = read(data, path); return Array.isArray(list) ? list.length : -1; };
            const was = many();
            lists.add(path);
            for (let i = 0; i < was; i++) node.appendChild(drawn(children.componentId, `${path}/${i}`, held, `${nth}-${i}`));
            // 「[Fable 5.2] As many as it drew: each still reads its own item. More or fewer, the surface is drawn anew.」
            readers.push(() => many() !== was);
        }
    };

    const laid = (c: Json, direction: 'row' | 'column', node: HTMLElement) => {
        node.style.setProperty('display', 'flex');
        node.style.setProperty('flex-direction', direction);
        gapAt(node, 'md');
        if (direction === 'row') node.style.setProperty('flex-wrap', 'wrap');
        if (typeof c.justify === 'string' && JUSTIFY[c.justify]) node.style.setProperty('justify-content', JUSTIFY[c.justify]);
        if (typeof c.align === 'string' && ALIGN[c.align]) node.style.setProperty('align-items', ALIGN[c.align]);
    };

    /** What a press tells the host: A2UI's action, every path of its context read from the data as it is now. */
    const tells = (event: Json, componentId: string, scope: string) => async (): Promise<void> => {
        const context: Record<string, unknown> = {};
        for (const [key, said] of Object.entries(isObject(event.context) ? event.context : {})) {
            const v = value(said, scope);
            if (v === CALLED) throw new Error(`${key} of this action is a function call, which is not answered yet`);
            context[key] = copy(v);
        }
        const action: SurfaceAction = {
            name: String(event.name),
            surfaceId: id!,
            sourceComponentId: componentId,
            timestamp: new Date().toISOString(),
            context,
        };
        if (event.userMessage !== undefined) action.userMessage = words(event.userMessage, scope);
        await surface.onAction?.(action);
    };

    function drawn(componentId: string, scope: string, holding: ReadonlySet<string>, nth: string): HTMLElement {
        const c = components.get(componentId);
        if (!c) return undrawn(componentId, `${componentId} was not said`);
        if (holding.has(componentId)) return undrawn(componentId, `${componentId} holds itself`);
        const held = new Set(holding).add(componentId);
        const kind = String(c.component);
        const of = typeof c['@catalogId'] === 'string' ? c['@catalogId'] : catalog;
        if (of !== undefined && of !== SURFACE_CATALOG && of !== ELEMENTS_CATALOG) return undrawn(kind, `${kind} is not drawn yet`);
        const name = `${id}-${componentId}${nth}`;
        // 「[Opus 5.6] What is kept of it is by where it stands in the data: two lists may draw the same row.」
        const key = `${componentId} ${scope}`;
        const node = document.createElement('div');
        node.dataset.surfaceComponent = componentId;

        if (kind === 'Text') {
            // 「[Fable 5.2] Body text is the size of what is around it, as the element says it; a caption is the smallest.」
            if (c.variant === 'caption') sizeText(node, 'xs');
            const say = () => { node.textContent = words(c.text, scope); };
            say();
            readers.push(say);
            return node;
        }

        if (kind === 'Row' || kind === 'Column' || kind === 'List') {
            laid(c, kind === 'Row' || (kind === 'List' && c.direction === 'horizontal') ? 'row' : 'column', node);
            holds(c, node, scope, held, nth);
            return node;
        }

        // 「[Opus 5.6] The line itself is the component: nothing around it, so it reaches as far as what holds it.」
        if (kind === 'Divider') {
            const axis = c.axis ?? 'horizontal';
            if (axis !== 'horizontal' && axis !== 'vertical') return undrawn(kind, `Divider with axis ${String(axis)} is not drawn`);
            const line = dividerFrom({ axis });
            line.dataset.surfaceComponent = componentId;
            return line;
        }

        // 「[Opus 5.6] Which picture is the agent's to name; a package outside this one draws it (teranos/media-assets).」
        if (kind === 'Image') {
            if (!surface.image) return undrawn(kind, 'Image is not drawn: nobody here draws a picture');
            const said = () => value(c.url, scope);
            const cannot = (): string | null => {
                const url = said();
                if (url === CALLED) return 'Image with a function call is not drawn yet';
                if (url === undefined || url === null || url === '') return 'Image of nothing yet is not drawn';
                return typeof url === 'string' ? null : 'Image whose url is no text is not drawn';
            };
            const { variant, fit } = c;
            if (variant !== undefined && !among(IMAGE_SIZES, variant)) return undrawn(kind, `Image ${String(variant)} is not drawn`);
            if (fit !== undefined && !among(IMAGE_FITS, fit)) return undrawn(kind, `Image that is to ${String(fit)} is not drawn`);
            const why = cannot();
            if (why !== null) {
                readers.push(() => cannot() !== why);
                return undrawn(kind, why);
            }
            const url = said() as string;
            const about = words(c.description, scope);
            let as = JSON.stringify([name, scope, variant, fit]);
            while (pictures.has(as)) as += ' ';
            let image = hadPictures.get(as);
            hadPictures.delete(as);
            if (image) image.say(url, about);
            else {
                image = surface.image({
                    id: name, url, description: about,
                    ...(variant === undefined ? {} : { size: variant }), ...(fit === undefined ? {} : { fit }),
                });
                image.element.dataset.surfaceComponent = componentId;
            }
            pictures.set(as, image);
            const shown = image;
            let was = [url, about];
            readers.push(() => {
                if (cannot() !== null) return true;
                const now = [said() as string, words(c.description, scope)];
                if (now.some((one, i) => one !== was[i])) { was = now; shown.say(now[0]!, now[1]!); }
                return false;
            });
            return image.element;
        }

        if (kind === 'Button') {
            const child = components.get(String(c.child));
            if (!child) return undrawn(String(c.child), `${String(c.child)} was not said`);
            if (child.component !== 'Text') return undrawn(kind, 'Button with a child that is not Text is not drawn yet');
            const event = isObject(c.action) && isObject(c.action.event) ? c.action.event : null;
            if (!event) return undrawn(kind, 'Button with a function call is not drawn yet');
            const title = () => words(child.text, scope);
            if (!title()) return undrawn(kind, 'Button that says nothing is not drawn yet');
            const checks = checksOf(c, scope);
            if (typeof checks === 'string') return undrawn(kind, `${kind} ${checks}`);
            const press = pressFrom({ id: name, title: title(), does: tells(event, componentId, scope) });
            node.appendChild(press.element);
            readers.push(() => {
                const face = press.element.querySelector('[data-face="title"]');
                if (face && title() && face.textContent !== title()) face.textContent = title();
            });
            // 「[Opus 5.6] A2UI: "If any check fails, the button is automatically disabled." Here a press is held: pressed, it sends」
            // 「[Opus 5.6] nothing, and the fields it waits for show it. Where none is drawn, why is said over the page.」
            pressChecks.set(key, checks);
            let held: string | null = null;
            const hold = () => {
                const why = failing(checks);
                if (why === held) return;
                held = why;
                press.hold(why, () => {
                    const paths = new Set(checks.flatMap((check) => (check.path !== null && !check.holds() ? [check.path] : [])));
                    waitedFor.set(key, { scope, paths });
                    changed();
                    return Array.from(paths).some((path) => fieldsAt.has(path));
                });
            };
            hold();
            readers.push(hold);
            return node;
        }

        // 「[Fable 5.2] The root of a surface that stands as a pill: at rest its title, open what it holds.」
        if (kind === 'Pill' && of === ELEMENTS_CATALOG) {
            if (componentId !== 'root') return undrawn(kind, 'Pill is the root of its surface: it is not drawn inside another');
            node.appendChild(drawn(String(c.child), scope, held, nth));
            return node;
        }

        // 「[Fable 5.2] Something that waits on a person, as the package's approvals are (approvals/approvals.ts): something to」
        // 「[Fable 5.2] look at, options, maybe something to open that chooses nothing.」
        if (kind === 'Approval' && of === ELEMENTS_CATALOG) {
            const said = Array.isArray(c.options) ? c.options.filter(isObject) : [];
            const options: ApprovalOption[] = said.map((o) => ({
                label: String(o.label),
                ...(o.means === 'yes' || o.means === 'no' ? { means: o.means } : {}),
                ...(typeof o.mark === 'string' && o.mark in MARKS ? { mark: o.mark as keyof typeof MARKS } : {}),
                ...(Array.isArray(o.steps) && o.steps.length ? {
                    steps: o.steps.filter(isObject).map((s): ApprovalStep => ({
                        says: String(s.says),
                        ...(s.settles === 'now' || s.settles === 'when-ready' ? { settles: s.settles } : {}),
                    })),
                } : {}),
            }));
            if (options.length < 2) return undrawn(kind, 'Approval with fewer than two options is not drawn');
            const event = isObject(c.action) && isObject(c.action.event) ? c.action.event : null;
            if (!event) return undrawn(kind, 'Approval with a function call is not drawn yet');
            const named = Array.isArray(c.checks) ? c.checks.filter(isObject) : [];
            const states = (): SegmentState[] => named.map((check) => {
                const state = words(check.state, scope);
                return (STATES.includes(state) ? state : 'waiting') as SegmentState;
            });
            const approval: Approval = {
                title: words(c.title, scope),
                arrivedMinutesAgo: typeof c.arrivedMinutesAgo === 'number' ? c.arrivedMinutesAgo : 0,
                context: () => {
                    const about = document.createElement('div');
                    about.textContent = words(c.says, scope);
                    return about;
                },
                options,
                ...(isObject(c.link) && typeof c.link.label === 'string' && typeof c.link.href === 'string'
                    ? { link: { label: c.link.label, href: c.link.href } } : {}),
                ...(named.length ? { checks: named.map((check, i) => ({ name: String(check.name), state: states()[i]! })) } : {}),
                ...(isObject(c.merges) && typeof c.merges.label === 'string'
                    ? { merges: { label: c.merges.label, ...(typeof c.merges.seconds === 'number' ? { seconds: c.merges.seconds } : {}) } } : {}),
                ...(typeof c.openForSeconds === 'number' ? { openForSeconds: c.openForSeconds } : {}),
                ...(Array.isArray(c.asides) && c.asides.length ? {
                    asides: c.asides.filter(isObject).map((aside) => ({
                        label: String(aside.label),
                        open: () => drawn(String(aside.child), scope, held, nth),
                    })),
                } : {}),
            };
            const path = bound(c.value, scope);
            let away: (() => void) | null = null;
            // 「[Fable 5.2] Every press is sent, as every approval's is: what stands is written where the agent bound it, then told.」
            const unsay = () => {
                away?.();
                away = null;
            };
            const pressed = (option: ApprovalOption, step: ApprovalStep) => {
                unsay();
                if (path !== null) write(path, { option: option.label, says: step.says, ...(step.settles ? { settles: step.settles } : {}) });
                tells(event, componentId, scope)().catch((err: unknown) => {
                    unsay();
                    const failed = failure(err);
                    failed.dataset.surfaceSaid = componentId;
                    handle.card.appendChild(failed);
                    // 「[Opus 5.6] Across its head, where none of its presses are.」
                    away = sayOver(failed, handle.card, unsay, 'head');
                });
            };
            // 「[Fable 5.2] In a roll it is one of the roll's, in the roll's order; on its own, it stands where it was said.」
            let handle: ApprovalHandle;
            if (rolling) {
                rolling.pressed.set(approval, pressed);
                handle = rolling.roll.add(approval);
                node.dataset.surfaceRolled = '';
            } else {
                handle = approvalFrom(approval, { pressed: (_, option, step) => pressed(option, step) });
                node.appendChild(handle.card);
            }
            handle.card.dataset.surfaceComponent = componentId;
            let was = JSON.stringify(states());
            readers.push(() => {
                const now = JSON.stringify(states());
                if (now !== was) {
                    was = now;
                    handle.checks(states());
                }
                // 「[Fable 5.2] The agent says what stood took effect: nothing more can be sent.」
                if (value(c.settled, scope) === true) handle.settled();
            });
            return node;
        }

        // "Most recent undecided sorted first." "After I press, the approval doesn't shift down; everything moves up, like a filmroll."
        // 「[Fable 5.2] Everything that waits on a person, as one: the package's roll (approvals/approvals.ts), scrolled in itself.」
        if (kind === 'Roll' && of === ELEMENTS_CATALOG) {
            const pressed = new Map<Approval, (option: ApprovalOption, step: ApprovalStep) => void>();
            const roll = renderApprovals({ pressed: (approval, option, step) => pressed.get(approval)?.(option, step) });
            const outer = rolling;
            rolling = { roll, pressed };
            for (const child of Array.isArray(c.children) ? c.children : []) {
                const one = drawn(String(child), scope, held, nth);
                // 「[Fable 5.2] An approval put itself in the roll. Anything else in a roll is said above it, not drawn.」
                if (one.dataset.surfaceRolled === undefined) {
                    node.appendChild(one.dataset.surfaceUndrawn !== undefined ? one : undrawn(String(child), `${String(child)} is not an approval: a roll holds approvals`));
                }
            }
            rolling = outer;
            roll.settle();
            node.style.setProperty('max-height', '50vh');
            node.style.setProperty('overflow-y', 'auto');
            declareScroller(node);
            node.appendChild(roll.body);
            return node;
        }

        if (kind === 'Table' && of === ELEMENTS_CATALOG) {
            const heads = Array.isArray(c.heads) ? c.heads.map(String) : [];
            const rows = Array.isArray(c.rows) ? c.rows.filter(Array.isArray).map((row) => (row as unknown[]).map(String)) : [];
            if (!heads.length) return undrawn(kind, 'Table with no heads is not drawn');
            node.appendChild(table(heads, rows));
            return node;
        }

        // "you see a line, and how much you used is red, and what's available is green, and the burn rate and date is
        // like that section that you will be using is orange"
        // 「[Opus 5.5] As the island draws it (teranos/ios-common island/shared/Shown.swift): the same numbers, the same line.」
        if (kind === 'Usage' && of === ELEMENTS_CATALOG) {
            const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
            const took = n(c.took), most = n(c.of), perDay = n(c.perDay), until = n(c.until);
            if (took === null || most === null || most <= 0 || perDay === null || until === null) {
                return undrawn(kind, 'Usage without took, of, perDay or until is not drawn');
            }
            const now = Date.now() / 1000;
            const left = Math.max(0, most - took);
            const will = Math.min(perDay * Math.max(0, until - now) / 86400, left);
            const days = perDay > 0 && now + (left / perDay) * 86400 < until ? Math.floor(left / perDay) : null;
            // 「[Opus 5.5] As slot 1 of the island: whose and how much on the left, how fast and how soon on the right.」
            const head = document.createElement('div');
            head.dataset.usageHead = '';
            for (const [prop, v] of Object.entries({ display: 'flex', 'justify-content': 'space-between', 'align-items': 'flex-start' })) head.style.setProperty(prop, v);
            gapAt(head, 'md');
            // 「[Opus 5.5] Two short lines a side, so neither ever wraps: whose and how much; how fast and how soon.」
            const side = (lines: string[], end: boolean) => {
                const column = document.createElement('div');
                for (const [prop, v] of Object.entries({ display: 'flex', 'flex-direction': 'column', 'align-items': end ? 'flex-end' : 'flex-start' })) column.style.setProperty(prop, v);
                gapAt(column, 'none');
                for (const said of lines) {
                    const one = document.createElement('span');
                    one.style.setProperty('white-space', 'nowrap');
                    one.textContent = said;
                    column.appendChild(one);
                }
                return column;
            };
            const whose = side([String(c.name ?? ''), `${took}/${most}`], false);
            const how = side([`${perDay} per day`, ...(days === null ? [] : [`${days} days till quota`])], true);
            head.append(whose, how);
            const line = document.createElement('div');
            line.dataset.usageLine = '';
            for (const [prop, v] of Object.entries({ display: 'flex', height: '6px', 'border-radius': '3px', overflow: 'hidden', background: 'rgba(255,255,255,0.16)' })) line.style.setProperty(prop, v);
            // 「[Opus 5.5] Its three parts touch: one strip.」
            gapAt(line, 'none');
            const share = (v: number) => `${Math.min(100, Math.max(0, (v / most) * 100))}%`;
            for (const [which, colour, width] of [['took', 'var(--elements-usage-took,#fff)', share(took)], ['will', 'var(--elements-usage-will,#ffffff99)', share(will)], ['left', 'var(--elements-usage-left,#ffffff4d)', share(left - will)]] as const) {
                const piece = document.createElement('div');
                piece.dataset.usagePart = which;
                piece.style.setProperty('width', width);
                piece.style.setProperty('background', colour);
                line.appendChild(piece);
            }
            // "Can you see how like the hour lines don't line up, and then how the spark lines are like different horizontal widths"
            // 「[Opus 5.5] One grid, the Usage's: a column as wide as the widest name, one as wide as the widest rate, and every」
            // 「[Opus 5.5] line the same width between them, so each step stands over the same step of the next.」
            node.style.setProperty('display', 'grid');
            node.style.setProperty('grid-template-columns', 'max-content 1fr max-content');
            // 「[Opus 5.6] Their lines are the colour of what was used, as the island draws them.」
            node.style.setProperty('--elements-sparkline-stroke', 'var(--elements-usage-took,#fff)');
            for (const across of [head, line]) across.style.setProperty('grid-column', '1 / -1');
            node.append(head, line);
            // 「[Opus 5.5] Each thing that took it, by id, as a Roll holds its approvals: a Sparkline each.」
            for (const child of Array.isArray(c.children) ? c.children.map(String) : []) {
                const one = components.get(child)?.component === 'Sparkline'
                    ? drawn(child, scope, held, nth)
                    : undrawn(child, `${child} is not a Sparkline: a Usage holds Sparklines`);
                one.style.setProperty('grid-column', '1 / -1');
                if (one.dataset.sparkline !== undefined) {
                    one.style.setProperty('display', 'grid');
                    one.style.setProperty('grid-template-columns', 'subgrid');
                }
                node.appendChild(one);
            }
            gapAt(node, 'md');
            return node;
        }

        // "Chronograph is like the massive beefed up version of the Sparkline here"
        // 「[Opus 5.5] chronograph.ts, as wide as its place: what the sender binned, on one scale.」
        if (kind === 'Chronograph' && of === ELEMENTS_CATALOG) {
            if (!Array.isArray(c.series) || typeof c.from !== 'number' || typeof c.bin !== 'number' || !(c.bin > 0)) {
                return undrawn(kind, 'Chronograph without series, from or bin is not drawn');
            }
            const series = c.series.map((s: { name?: unknown; values?: unknown }) => ({
                name: String(s?.name ?? ''),
                values: Array.isArray(s?.values) ? s.values.map((v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)) : [],
            }));
            if (series.some((s) => s.values.some((v) => v != null && v < 0))) return undrawn(kind, 'Chronograph with a value below 0 is not drawn');
            const list = <T,>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
            node.dataset.chronograph = String(c.title ?? '');
            // "can't you just make them side scrollable like the graphs?"
            // 「[Opus 5.5] Never drawn smaller than chronograph draws it: on a narrow screen its place scrolls sideways.」
            node.style.overflowX = 'auto';
            // 「[Opus 5.5] It scrolls sideways, as the package's table does: no second scroller (content/scroll.ts).」
            node.dataset.scroller = 'sideways';
            node.innerHTML = chronographFrom({ title: String(c.title ?? ''), unit: String(c.unit ?? ''), from: c.from, bin: c.bin, series,
                bands: list(c.bands), marks: list(c.marks), ticks: list(c.ticks) });
            return node;
        }

        // "Yeah, and then you could say that like the sparkline should also be in the catalog, right?"
        // 「[Opus 5.5] Its name, the package's line (sparkline.ts) and its rate, on one row. Too little for a line is a flat dash.」
        if (kind === 'Sparkline' && of === ELEMENTS_CATALOG) {
            if (!Array.isArray(c.values)) return undrawn(kind, 'Sparkline without values is not drawn');
            if (c.values.some((v) => typeof v === 'number' && v < 0)) return undrawn(kind, 'Sparkline with a value below 0 is not drawn');
            const values = c.values.map((v) => (typeof v === 'number' && Number.isFinite(v) ? v : null));
            const at = Array.isArray(c.at) ? c.at.map(String) : undefined;
            const said = String(c.name ?? '');
            node.dataset.sparkline = said;
            node.style.setProperty('display', 'flex');
            node.style.setProperty('align-items', 'center');
            gapAt(node, 'md');
            const label = document.createElement('span');
            label.style.setProperty('white-space', 'nowrap');
            label.textContent = said;
            // 「[Opus 5.5] As the island draws it: the line takes the room between the name and the rate.」
            const line = document.createElement('span');
            line.dataset.sparklineLine = '';
            for (const [prop, v] of Object.entries({ flex: '1 1 0%', 'min-width': '0', display: 'block' })) line.style.setProperty(prop, v);
            line.innerHTML = sparklineFrom(values, { at, name: said, shape: c.shape === 'bars' ? 'bars' : 'line' });
            node.append(label, line);
            if (typeof c.rate === 'string' && c.rate) {
                const rate = document.createElement('span');
                for (const [prop, v] of Object.entries({ 'min-width': '5ch', 'text-align': 'right', 'font-variant-numeric': 'tabular-nums', 'white-space': 'nowrap' })) rate.style.setProperty(prop, v);
                rate.textContent = c.rate;
                node.appendChild(rate);
            }
            return node;
        }

        // "To be clear that you're arming the button and can then press to confirm": the package's own, of two stages.
        if (kind === 'Press' && of === ELEMENTS_CATALOG) {
            const event = isObject(c.action) && isObject(c.action.event) ? c.action.event : null;
            if (!event) return undrawn(kind, 'Press with a function call is not drawn yet');
            const title = () => words(c.text, scope);
            if (!title()) return undrawn(kind, 'Press that says nothing is not drawn yet');
            const again = typeof c.again === 'string' && c.again ? c.again : null;
            if (again === null && (c.irrevocable === true || c.creates === true)) {
                return undrawn(kind, 'Press that cannot be undone, or creates, with no again is not drawn');
            }
            if (c.irrevocable === true && c.creates === true) return undrawn(kind, 'Press that both creates and cannot be undone is not drawn');
            const said = { id: name, title: title(), does: tells(event, componentId, scope) };
            const press = again === null ? pressFrom(said)
                : c.irrevocable === true ? pressFrom({ ...said, again, irrevocable: true })
                : c.creates === true ? pressFrom({ ...said, again, creates: true })
                : pressFrom({ ...said, again });
            node.appendChild(press.element);
            readers.push(() => {
                const face = press.element.querySelector('[data-face="title"]');
                if (face && title() && face.textContent !== title()) face.textContent = title();
            });
            return node;
        }

        if (kind === 'TextField') {
            const variant = typeof c.variant === 'string' ? c.variant : 'shortText';
            // 「[Fable 5.2] The package's field is text (forms/field.ts): what is obscured is never drawn as text.」
            if (variant !== 'shortText' && variant !== 'longText') return undrawn(kind, `TextField ${variant} is not drawn yet`);
            const label = words(c.label, scope);
            if (!label) return undrawn(kind, 'TextField with no label is not drawn yet');
            const checks = checksOf(c, scope);
            if (typeof checks === 'string') return undrawn(kind, `${kind} ${checks}`);
            const placeholder = words(c.placeholder, scope);
            const field = fieldFrom({
                id: name,
                label,
                value: words(c.value, scope),
                ...(placeholder ? { placeholder } : {}),
                ...(variant === 'longText' ? { lines: 3 } : {}),
            });
            field.element.dataset.surfaceComponent = componentId;
            const path = bound(c.value, scope);
            if (path !== null) {
                fieldsAt.add(path);
                field.input.addEventListener('input', () => write(path, field.input.value));
                readers.push(() => {
                    const says = words(c.value, scope);
                    if (field.input.value !== says) field.input.value = says;
                });
            }
            // 「[Opus 5.6] A field is never wrong before a person has been in it and left, or pressed what waits for it. From then on it」
            // 「[Opus 5.6] shows what is so.」
            const show = () => {
                field.wrong((beenIn.has(key) ? failing(checks) : null) ?? (path === null ? null : askedOf(path)));
            };
            field.input.addEventListener('blur', () => {
                // 「[Opus 5.6] Taken out by a redraw, or the window itself lost the focus: nobody left it.」
                if (drawing || document.activeElement === field.input) return;
                beenIn.set(key, scope);
                show();
            });
            shows.push(show);
            readers.push(show);
            return field.element;
        }

        // 「[Opus 5.6] The package's checkbox (forms/checkbox.ts). Whether it is ticked is kept on the surface, as what is typed is: a press」
        // 「[Opus 5.6] elsewhere tells the host.」
        if (kind === 'CheckBox') {
            const label = () => words(c.label, scope);
            if (!label()) {
                readers.push(() => label() !== '');
                return undrawn(kind, 'CheckBox with no label is not drawn yet');
            }
            // 「[Opus 5.6] Data that says nothing yet is unticked. Anything else that is no boolean is no answer, and is never shown as one.」
            const stands = (): boolean | null => {
                const v = value(c.value, scope) ?? false;
                return typeof v === 'boolean' ? v : null;
            };
            const now = stands();
            if (now === null) {
                readers.push(() => stands() !== null);
                return undrawn(kind, value(c.value, scope) === CALLED ? 'CheckBox with a function call is not drawn yet' : 'CheckBox that is neither true nor false is not drawn');
            }
            const path = bound(c.value, scope);
            const box = checkboxFrom({ id: name, label: label(), value: now });
            if (path !== null) box.input.addEventListener('change', () => write(path, box.input.checked));
            node.appendChild(box.element);
            readers.push(() => {
                const is = stands();
                if (is === null || !label()) return true;
                if (path !== null) box.set(is);
                box.retitle(label());
                return false;
            });
            return node;
        }

        // 「[Opus 5.6] The package's slider (forms/slider.ts). Where it stands is kept on the surface, as a tick is.」
        if (kind === 'Slider') {
            const label = () => words(c.label, scope);
            const min = c.min ?? 0;
            const stands = () => value(c.value, scope) ?? min;
            // 「[Opus 5.6] Why it cannot be drawn as it is said now, or null: a number it cannot stand at is never shown as another.」
            const cannot = (): string | null => {
                const at = stands();
                if (!label()) return 'Slider with no label is not drawn yet';
                if (typeof min !== 'number' || typeof c.max !== 'number' || c.max <= min) return 'Slider with no max above its min is not drawn';
                if (c.steps !== undefined && !(Number.isInteger(c.steps) && (c.steps as number) > 0)) return 'Slider whose steps are no whole number is not drawn';
                if (at === CALLED) return 'Slider with a function call is not drawn yet';
                if (typeof at !== 'number' || !Number.isFinite(at)) return 'Slider whose value is no number is not drawn';
                if (at < min || at > c.max) return `Slider at ${at} is not between ${min} and ${c.max}`;
                return Array.isArray(c['@checks']) && c['@checks'].length === 0 || c['@checks'] === undefined ? null : 'Slider with checks is not drawn yet';
            };
            const why = cannot();
            if (why !== null) {
                readers.push(() => cannot() !== why);
                return undrawn(kind, why);
            }
            const path = bound(c.value, scope);
            const slider = sliderFrom({ id: name, label: label(), min: min as number, max: c.max as number, value: stands() as number, ...(c.steps === undefined ? {} : { steps: c.steps as number }) });
            if (path !== null) slider.input.addEventListener('input', () => write(path, slider.value()));
            node.appendChild(slider.element);
            readers.push(() => {
                if (cannot() !== null) return true;
                if (path !== null && slider.value() !== stands()) slider.set(stands() as number);
                slider.retitle(label());
                return false;
            });
            return node;
        }

        // 「[Opus 5.6] The package's day and time (forms/date-time.ts). Half filled in, the surface holds nothing yet, as A2UI's empty string.」
        if (kind === 'DateTimeInput') {
            const checks = checksOf(c, scope);
            if (typeof checks === 'string') return undrawn(kind, `${kind} ${checks}`);
            if (c.enableDate !== true && c.enableTime !== true) return undrawn(kind, 'DateTimeInput that asks for neither a day nor a time is not drawn');
            if ([c.value, c.min, c.max].some((said) => value(said, scope) === CALLED)) return undrawn(kind, 'DateTimeInput with a function call is not drawn yet');
            const asks = (): DateTime => ({
                id: name,
                ...(words(c.label, scope) ? { label: words(c.label, scope) } : {}),
                date: c.enableDate === true,
                time: c.enableTime === true,
                value: words(c.value, scope),
                min: words(c.min, scope),
                max: words(c.max, scope),
            });
            const drawnOf = asks();
            const why = dateTimeRefused(drawnOf);
            if (why !== null) {
                readers.push(() => dateTimeRefused(asks()) !== why);
                return undrawn(kind, `DateTimeInput: ${why}`);
            }
            const path = bound(c.value, scope);
            let said = drawnOf.value!;
            const moment = dateTimeFrom({ ...drawnOf, onChange: (is) => { if (path !== null) { said = is; write(path, is); } } });
            node.appendChild(moment.element);
            if (path !== null) fieldsAt.add(path);
            readers.push(() => {
                const now = asks();
                if (dateTimeRefused(now) !== null || now.label !== drawnOf.label || now.min !== drawnOf.min || now.max !== drawnOf.max) return true;
                // 「[Opus 5.6] Only what the data says anew: what is half typed is not in it, and stays.」
                if (now.value !== said) moment.set(said = now.value!);
                return false;
            });
            // 「[Opus 5.6] As a field: never wrong before a person has been in it and left, or pressed what waits for it.」
            const show = () => { moment.wrong((beenIn.has(key) ? failing(checks) : null) ?? (path === null ? null : askedOf(path))); };
            moment.element.addEventListener('focusout', (e) => {
                if (drawing || moment.element.contains(e.relatedTarget as Node | null) || moment.element.contains(document.activeElement)) return;
                beenIn.set(key, scope);
                show();
            });
            shows.push(show);
            readers.push(show);
            return node;
        }

        if (kind === 'ChoicePicker') {
            const many = c.variant === 'multipleSelection';
            const path = bound(c.value, scope);
            let own: string[] = Array.isArray(c.value) ? c.value.map(String) : [];
            const chosen = (): string[] => {
                if (path === null) return own;
                const v = read(data, path);
                return Array.isArray(v) ? v.map(String) : [];
            };
            const label = words(c.label, scope);
            if (label) {
                const over = document.createElement('div');
                over.textContent = label;
                sizeText(over, 'sm');
                node.appendChild(over);
            }
            const group = document.createElement('div');
            group.setAttribute('role', 'group');
            if (label) group.setAttribute('aria-label', label);
            // 「[Fable 5.2] A list: one under another, each saying what it is.」
            for (const [prop, v] of Object.entries(LIST)) group.style.setProperty(prop, v, 'important');
            // 「[Opus 5.5] Spaced by the package's set, as everything inside an element is (gap.ts).」
            gapAt(group, 'sm');
            const presses: HTMLButtonElement[] = [];
            const mark = () => {
                const are = chosen();
                for (const press of presses) press.setAttribute('aria-pressed', String(are.includes(press.dataset.surfaceOption!)));
            };
            for (const option of Array.isArray(c.options) ? c.options : []) {
                if (!isObject(option) || typeof option.value !== 'string') continue;
                const of_ = option.value;
                const press = document.createElement('button');
                press.type = 'button';
                press.dataset.surfaceOption = of_;
                press.textContent = words(option.label, scope);
                press.dataset.ownBox = '';
                for (const [prop, v] of Object.entries(IN_LIST)) press.style.setProperty(prop, v, 'important');
                press.addEventListener('click', () => {
                    const are = chosen();
                    const next = !many ? [of_] : are.includes(of_) ? are.filter((v) => v !== of_) : [...are, of_];
                    if (path === null) { own = next; mark(); } else write(path, next);
                });
                presses.push(press);
                group.appendChild(press);
            }
            node.appendChild(group);
            mark();
            readers.push(mark);
            return node;
        }

        return undrawn(kind, `${kind} is not drawn yet`);
    }

    function draw(): void {
        readers = [];
        shows = [];
        pressChecks = new Map();
        fieldsAt.clear();
        const were = new Set(lists);
        hadPictures = pictures;
        pictures = new Map();
        lists.clear();
        drawing = true;
        element.replaceChildren();
        drawing = false;
        try {
            if (components.has('root')) element.appendChild(drawn('root', '', new Set(), ''));
        } finally {
            // 「[Opus 5.6] Drawn no longer, whether or not all of it could be drawn.」
            for (const image of hadPictures.values()) image.dispose();
            hadPictures.clear();
        }
        // 「[Opus 5.6] A list drawn no longer is not followed: what was so of its items is not kept.」
        for (const list of were) if (!lists.has(list)) forget(list);
        // 「[Opus 5.6] A press that is gone, or no longer checks that, waits for nothing there.」
        for (const [key, { paths }] of waitedFor) {
            const checked = new Set((pressChecks.get(key) ?? []).map((check) => check.path));
            for (const path of paths) if (!checked.has(path)) paths.delete(path);
            if (!paths.size) waitedFor.delete(key);
        }
        for (const show of shows) show();
    }

    let left = false;
    const say = (messages: readonly unknown[]): void => {
        if (left) return;
        let anew = false;
        for (const { kind, says } of understood(messages)) {
            if (kind === 'createSurface') {
                id = says.surfaceId as string;
                catalog = typeof says.catalogId === 'string' ? says.catalogId : undefined;
                element.dataset.surface = id;
                if (isObject(says.dataModel)) data = copy(says.dataModel);
            }
            if (kind === 'createSurface' || kind === 'updateComponents') {
                for (const c of (says.components as Json[] | undefined) ?? []) components.set(c.id as string, copy(c));
                anew = true;
            }
            if (kind === 'updateDataModel') {
                // 「[Fable 5.2] A value said null is taken away (agent_to_renderer.json, updateDataModel).」
                told(typeof says.path === 'string' ? says.path : '/', says.value === null ? undefined : copy(says.value));
            }
            if (kind === 'deleteSurface') {
                deleted = true;
                components.clear();
                data = {};
                element.dataset.surfaceDeleted = '';
                anew = true;
            }
        }
        if (anew) {
            draw();
            surface.onChange?.();
        } else changed();
    };

    const title = (): string | null => {
        const root = components.get('root');
        if (!root || root.component !== 'Pill') return null;
        return words(root.title, '') || null;
    };

    const dispose = (): void => {
        left = true;
        for (const image of pictures.values()) image.dispose();
        pictures.clear();
    };

    try {
        say(surface.messages);
    } catch (err) {
        // 「[Opus 5.6] Nobody is handed this one, to let go of it.」
        dispose();
        throw err;
    }
    return { element, say, title, deleted: () => deleted, dispose };
}

/**
 * 「[Fable 5.2] A surface as a pill (forms/pill.ts): at rest it says what its root, the package's Pill, says, and says it anew as」
 * 「[Fable 5.2] its agent changes it; pressed, it is across its row and holds the surface. Deleted by its agent, it is gone.」
 * 「[Fable 5.2] Put in a chat's field as any pill is: `declareSay(field, { waiting: [pill.element] })` (content/say.ts).」
 */
export function surfacePillFrom(surface: Surface): SurfacePill {
    let pill: ReturnType<typeof pillFrom> | null = null;
    let held: SurfaceHandle | null = null;
    const look = () => {
        if (!pill || !held) return;
        const title = held.title();
        if (title !== null) pill.retitle(title);
        if (held.deleted()) {
            pill.rest();
            pill.element.hidden = true;
        }
    };
    const drawn = surfaceFrom({ ...surface, onChange: () => { look(); surface.onChange?.(); } });
    held = drawn;
    const title = drawn.title();
    const name = drawn.element.dataset.surface!;
    if (title === null) {
        drawn.dispose();
        throw new TypeError(`surface ${name} is no pill: its root is not the package's Pill, or says nothing`);
    }
    pill = pillFrom({ id: name, title, renderContent: () => drawn.element });
    pill.element.dataset.surfacePill = name;
    look();
    return { element: pill.element, say: drawn.say, dispose: drawn.dispose };
}

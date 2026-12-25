// A field: one line of text with its label. The chat's field is its own (content/say.ts).
// Personas: Tim (a field and its label), Spike (what is wrong is said at it, misuse), Jenny (the chat's field).

import { describe, test, expect, beforeEach } from 'bun:test';
import { fieldFrom, type Field } from './field';
import { pressFrom, AtField } from './press';
import { sayFrom } from '../content/say';

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
    document.body.innerHTML = '';
});

describe('Tim: a field says what it asks for, above it', () => {
    test('its label is shown and points to its input', () => {
        const { element, input } = fieldFrom({ id: 'email', label: 'Email', placeholder: 'you@example.com', keyboard: 'email' });
        document.body.appendChild(element);
        const label = element.querySelector('label')!;
        expect(label.textContent).toBe('Email');
        expect(label.htmlFor).toBe(input.id);
        expect(input.type).toBe('email');
        expect(input.placeholder).toBe('you@example.com');
        expect(element.dataset.field).toBe('email');
    });

    test('two fields of one name are two inputs, each its own label\'s', () => {
        const a = fieldFrom({ id: 'name', label: 'Name' });
        const b = fieldFrom({ id: 'name', label: 'Name' });
        expect(a.input.id).not.toBe(b.input.id);
    });

    test('it is as tall as a finger', () => {
        const { input } = fieldFrom({ id: 'name', label: 'Name' });
        expect(input.style.minHeight).toBe('44px');
    });
});

describe('Spike: what is wrong is said at the field', () => {
    test('a press that throws AtField says it at the field, and the field is marked wrong', async () => {
        const email = fieldFrom({ id: 'email', label: 'Email', keyboard: 'email' });
        const send = pressFrom({ id: 'send', title: 'Send', does: () => {
            if (!email.input.value.includes('@')) throw new AtField(email.input, 'an email has an @ in it');
        } });
        document.body.append(email.element, send.element);
        send.element.click();
        await settle();
        const said = email.input.nextElementSibling as HTMLElement;
        expect(said.textContent).toBe('an email has an @ in it');
        expect(email.input.getAttribute('aria-invalid')).toBe('true');
        email.input.value = 'tim@example.com';
        send.element.click();
        await settle();
        expect(email.input.nextElementSibling).toBeNull();
        expect(email.input.hasAttribute('aria-invalid')).toBe(false);
    });

    test('a field with no label, a keyboard it has not, or a key it does not say is stopped', () => {
        const untyped = (field: unknown) => () => fieldFrom(field as Field);
        expect(untyped({ id: 'x', label: '' })).toThrow(TypeError);
        expect(untyped({ id: '', label: 'Name' })).toThrow(TypeError);
        expect(untyped({ id: 'x', label: 'Name', keyboard: 'color' })).toThrow(TypeError);
        expect(untyped({ id: 'x', label: 'Name', type: 'checkbox' })).toThrow(TypeError);
    });
});

describe('Jenny: the chat\'s field is not a field', () => {
    test('it is lines of text, named by its label, and the element\'s chat field', () => {
        const says = sayFrom({ id: 'xenon', label: 'say something' });
        expect(says.tagName).toBe('TEXTAREA');
        expect(says.getAttribute('aria-label')).toBe('say something');
        expect(says.dataset.say).toBe('');
    });

    test('a chat field with no label is stopped', () => {
        expect(() => sayFrom({ id: 'xenon', label: '' })).toThrow(TypeError);
    });
});

// "ban unstyled inputfield"
describe('Spike: a field of several lines', () => {
    test('is a textarea of the lines asked for, drawn as every field is', () => {
        const one = fieldFrom({ id: 'one', label: 'One' });
        const many = fieldFrom({ id: 'snippet', label: 'Snippet', lines: 6 });
        expect(many.input.tagName).toBe('TEXTAREA');
        expect(Number((many.input as HTMLTextAreaElement).rows)).toBe(6);
        for (const name of ['border-width', 'border-style', 'border-color', 'background-color', 'color', 'padding', 'border-radius']) {
            expect(many.input.style.getPropertyValue(name), name).toBe(one.input.style.getPropertyValue(name));
        }
    });

    test('a number of lines that is no whole number above one is refused', () => {
        expect(() => fieldFrom({ id: 'x', label: 'X', lines: 1 })).toThrow(TypeError);
        expect(() => fieldFrom({ id: 'x', label: 'X', lines: 2.5 })).toThrow(TypeError);
    });
});

// 「[Opus 5.6] Said by whoever knows it is wrong, with no press thrown: a surface's check (content/surface.ts).」
describe('Tim: a field is told it is wrong, and right again', () => {
    test('why is said under its input, which is marked wrong and points to it', () => {
        const name = fieldFrom({ id: 'name', label: 'Name' });
        document.body.appendChild(name.element);
        const edge = name.input.style.getPropertyValue('border-color');
        name.wrong('A name is needed');
        const said = name.input.nextElementSibling as HTMLElement;
        expect(said.textContent).toBe('A name is needed');
        expect(said.getAttribute('role')).toBe('alert');
        expect(name.input.getAttribute('aria-invalid')).toBe('true');
        expect(name.input.getAttribute('aria-describedby')).toBe(said.id);
        expect(name.input.style.getPropertyValue('border-color')).not.toBe(edge);
        name.wrong(null);
        expect(name.input.nextElementSibling).toBeNull();
        expect(name.input.hasAttribute('aria-invalid')).toBe(false);
        expect(name.input.hasAttribute('aria-describedby')).toBe(false);
        expect(name.input.style.getPropertyValue('border-color')).toBe(edge);
    });

    // 「[Opus 5.6] MEANS.no reads at 4.5 to 1 as words on black (forms/means-contrast.test.ts), and at less on an element's own ground.」
    test('why it is wrong stands on black, whatever the element is drawn on', () => {
        const name = fieldFrom({ id: 'name', label: 'Name' });
        name.wrong('A name is needed');
        const said = name.input.nextElementSibling as HTMLElement;
        expect(['#000', '#000000', 'rgb(0, 0, 0)']).toContain(said.style.getPropertyValue('background-color'));
    });
});

describe('Spike: a field told it is wrong more than once', () => {
    test('says the last why, once, and keeps what it pointed to before', () => {
        const name = fieldFrom({ id: 'name', label: 'Name' });
        name.input.setAttribute('aria-describedby', 'hint');
        name.wrong('A name is needed');
        const said = name.input.nextElementSibling as HTMLElement;
        name.wrong('A longer name is needed');
        expect(name.input.nextElementSibling).toBe(said);
        expect(name.element.querySelectorAll('[role="alert"]').length).toBe(1);
        expect(said.textContent).toBe('A longer name is needed');
        expect(name.input.getAttribute('aria-describedby')).toBe(`hint ${said.id}`);
        name.wrong(null);
        name.wrong(null);
        expect(name.input.getAttribute('aria-describedby')).toBe('hint');
    });
});

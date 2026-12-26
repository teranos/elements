// Field specimen — Selenium, the next element after the sparkline's Arsenic.
// It opens as a window holding one field, the first thing here a keyboard comes up for.
// Apple Human Interface Guidelines, Text fields: a label beside the placeholder,
// "because placeholder text disappears when people start typing", and the keyboard
// that matches what is asked for.

// "and demonstrate it in one of the example elements"

import { tray } from '../tray/tray';
import { dividerFrom } from '../divider';
import { fieldFrom } from '../forms/field';
import { pressFrom, AtField } from '../forms/press';
import { surfaceFrom } from '../content/surface';
import type { Element } from '../element';
import { gapAt } from '../gap';

export function renderFieldSpecimen(): void {
    const item: Element = {
        id: 'field-specimen',
        title: 'Selenium',
        symbol: 'Se',
        opensAs: 'window',
        renderContent: () => {
            const body = document.createElement('div');
            body.className = 'content';
            // "elements should own gaps right? So no consumers can disagree": the field and its presses a column, md apart.
            body.style.display = 'flex';
            body.style.flexDirection = 'column';
            gapAt(body, 'md');
            const email = fieldFrom({ id: 'selenium-email', label: 'Email', placeholder: 'you@example.com', keyboard: 'email' });
            // The keyboard is the field's; what the browser may fill in is the autocomplete's.
            email.input.autocomplete = 'email';
            // 「[Opus 5.6] What is wrong is the field's red border, never a send that cannot be pressed.」
            const send = pressFrom({ id: 'selenium-send', title: 'Send', does: () => {
                if (!email.input.value.includes('@')) throw new AtField(email.input, 'an email has an @ in it');
            } });
            // Held back, it can still be reached, and pressed it says why.
            const invite = pressFrom({ id: 'selenium-invite', title: 'Invite', does: () => {} });
            invite.hold('only a session invites, and this page reaches the node as a token');
            const presses = document.createElement('div');
            presses.style.display = 'flex';
            presses.style.flexWrap = 'wrap';
            gapAt(presses, 'md');
            presses.append(send.element, dividerFrom({ axis: 'vertical' }), invite.element);
            // 「[Opus 5.6] A2UI's CheckBox, as an agent says it: ticked, nothing is told until a press tells it.」
            const copy = surfaceFrom({ messages: [{
                version: '1.0',
                createSurface: {
                    surfaceId: 'selenium-copy',
                    components: [{ id: 'root', component: 'CheckBox', label: 'Send me a copy', value: { '@path': '/copy' } }],
                    dataModel: { copy: false },
                },
            }] });
            body.append(email.element, copy.element, dividerFrom(), presses);
            return body;
        },
    };
    tray.add(item);
}

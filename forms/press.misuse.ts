// What does not compile, held so by bun run typecheck: an expected error that stops being one fails it.
// Never imported and never published (jsr.json).

import { pressFrom } from './press';

export function misuse(): void {
    // @ts-expect-error a single press cannot be irrevocable: that is a second stage's to say
    pressFrom({ id: 'nuke', title: 'Nuke', irrevocable: true, does: () => {} });
    // @ts-expect-error a press has no colour to choose
    pressFrom({ id: 'save', title: 'Save', variant: 'danger', does: () => {} });
    // @ts-expect-error a press has no size to choose
    pressFrom({ id: 'save', title: 'Save', minWidth: '80px', does: () => {} });
    // @ts-expect-error a single press cannot create: that is a second stage's to say
    pressFrom({ id: 'plus', title: '+', creates: true, does: () => {} });
    // @ts-expect-error a second press creates, or cannot be undone, not both
    pressFrom({ id: 'plus', title: '+', again: 'made', creates: true, irrevocable: true, does: () => {} });
    // @ts-expect-error armed for a while is a second stage's
    pressFrom({ id: 'save', title: 'Save', armedForMs: 8000, does: () => {} });
    // @ts-expect-error 「[Opus 5.6] a square wears a mark」
    pressFrom({ id: 'google', title: 'Google', square: true, does: () => {} });
    // @ts-expect-error 「[Opus 5.6] a square has one stage」
    pressFrom({ id: 'google', title: 'Google', square: true, mark: 'G', again: 'linked', does: () => {} });
    // @ts-expect-error 「[Opus 5.6] a circle wears a mark」
    pressFrom({ id: 'share', title: 'Share', circle: true, does: () => {} });
    // @ts-expect-error 「[Opus 5.6] only a square is picked out of the ones beside it」
    pressFrom({ id: 'save', title: 'Save', does: () => {} }).pick(true);
}

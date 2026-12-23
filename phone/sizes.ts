// 「[Opus 5.6] The sets a phone's text and gaps are from. They are the phone's own: TEXT_SIZES and GAPS are for elements without it.」

/** 「[Opus 5.6] px. Under 16 in a field, iOS zooms the page when it is tapped.」 */
export const PHONE_TEXT: Readonly<{ xs: 12; sm: 13; md: 14; field: 16 }> = Object.freeze({ xs: 12, sm: 13, md: 14, field: 16 } as const);

/**
 * 「[Opus 5.6] px. line: between two lines that say one thing; near: a thing and what labels it; column: a line's words and its」
 * 「[Opus 5.6] number; side: what stands left and right; between: one source and the next; group: a source and the next title.」
 */
export const PHONE_GAPS: Readonly<{ line: 2; near: 8; column: 10; side: 12; between: 14; group: 26 }> =
    Object.freeze({ line: 2, near: 8, column: 10, side: 12, between: 14, group: 26 } as const);

/** 「[Opus 5.6] px. out: from the screen's edge to a source; in: from a source's edge to its words; tall: what a finger presses.」 */
export const PHONE_INSETS: Readonly<{ out: 11; in: 22; tall: 44 }> = Object.freeze({ out: 11, in: 22, tall: 44 } as const);

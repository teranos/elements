/** 「[Opus 5.6] A finger for the tests: set down on `on`, moved in four, lifted.」 */
export async function finger(on: Element, dx: number, dy: number, how: { slowly?: boolean; second?: boolean } = {}): Promise<void> {
    const at = (x: number, y: number) => ({ clientX: x, clientY: y });
    const say = (type: string, touches: unknown[]) => {
        const ev = new Event(type, { bubbles: true, cancelable: true });
        Object.assign(ev, { touches });
        on.dispatchEvent(ev);
    };
    const from = dx < 0 ? 300 : 100;
    say('touchstart', [at(from, 100)]);
    for (let i = 1; i <= 4; i++) say('touchmove', [at(from + (dx * i) / 4, 100 + (dy * i) / 4)]);
    if (how.second) say('touchmove', [at(from + dx, 100), at(10, 10)]);
    if (how.slowly) await new Promise((resolve) => setTimeout(resolve, Math.hypot(dx, dy) / 0.5 + 60));
    say('touchend', []);
}

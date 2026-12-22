/**
 * 「[Opus 5.5] A Chronograph on any screen, in a real browser: drawn as large as chronograph draws it, its place」
 * 「[Opus 5.5] scrolling sideways where the screen is narrower, and the page no wider than the screen.」
 *
 * "can't you just make them side scrollable like the graphs?"
 * "its really important information presented to me is readable"
 *
 * 「[Opus 5.5] Personas:」
 * 「[Opus 5.5] - Tim: Happy path — Niobium's chart is 940 wide, whatever the screen」
 * 「[Opus 5.5] - Spike: Edge cases — the page is no wider than the screen」
 * 「[Opus 5.5] - Jenny: Complex scenarios — the chart's far end is reached by scrolling its place」
 */

import { test, expect, type Page } from '@playwright/test';

const PLACE = '.canvas-chronograph-specimen :has(> svg.chronograph)';

const measured = (page: Page) => page.locator(PLACE).evaluate((place) => ({
    chart: place.querySelector('svg')!.getBoundingClientRect().width,
    place: place.clientWidth,
    page: document.documentElement.scrollWidth,
    screen: window.innerWidth,
}));

test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.locator(PLACE).waitFor();
});

test('Tim: Niobium\'s chart is 940 wide, whatever the screen', async ({ page }) => {
    expect((await measured(page)).chart).toBe(940);
});

test('Spike: the page is no wider than the screen', async ({ page }) => {
    const { page: wide, screen } = await measured(page);
    expect(wide).toBeLessThanOrEqual(screen);
});

test('Jenny: the chart\'s far end is reached by scrolling its place', async ({ page }) => {
    const { chart, place } = await measured(page);
    test.skip(chart <= place, 'the screen holds the whole chart');
    const end = await page.locator(PLACE).evaluate((p) => { p.scrollLeft = p.scrollWidth; return p.scrollLeft + p.clientWidth; });
    expect(end).toBe(940);
});

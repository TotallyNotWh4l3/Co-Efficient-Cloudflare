import test from "node:test";
import assert from "node:assert/strict";
import { weatherLayout, weatherKind, resolveLocation } from "./weather.layout.mjs";

const plan = (width, height, mode, design = "atmosphere", days = 7) =>
    weatherLayout({ width, height }, { mode, design }, days);

test("a large combined module fits all sections on one page", () => {
    const { pages } = plan(540, 340, "combined");
    assert.equal(pages.length, 1);
    assert.ok(pages[0].current && pages[0].metrics && pages[0].chart);
    assert.equal(pages[0].count, 7);
});
test("current never adds a chart or forecast strip", () => {
    for (const page of plan(220, 110, "current").pages) assert.ok(!page.chart && !page.count);
});
test("forecast omits current sections", () => {
    const { pages } = plan(360, 230, "forecast");
    assert.ok(pages.every(page => !page.current && !page.metrics));
    assert.ok(pages.some(page => page.chart));
});
test("narrow layouts partition all days exactly once", () => {
    for (const design of ["atmosphere", "instrument", "briefing"]) {
        for (const width of [80, 200, 280, 360, 540]) {
            const { pages } = plan(width, 240, "combined", design);
            const days = pages.flatMap(page => Array.from({ length: page.count ?? 0 }, (_, i) => page.start + i));
            assert.deepEqual(days, [0,1,2,3,4,5,6]);
            assert.equal(new Set(pages.map(p => p.id)).size, pages.length);
        }
    }
});
test("legacy view resolves and explicit mode wins", () => {
    const size = { width: 400, height: 260 };
    assert.equal(weatherLayout(size, { view: "conditions" }).mode, "combined");
    assert.equal(weatherLayout(size, { view: "forecast", mode: "current" }).mode, "current");
    assert.equal(weatherLayout(size, { design: "future" }).design, "atmosphere");
});
test("empty daily data has no phantom forecast pages", () => {
    const { pages } = plan(480, 240, "combined", "instrument", 0);
    assert.ok(pages.every(page => !page.chart && !page.count));
});
test("unavailable saved locations never fall through to another place", () => {
    const options = [{ id: 1 }, { id: 2 }];
    assert.equal(resolveLocation("2", 1, options), 2);
    assert.equal(resolveLocation("missing", 1, options), null);
    assert.equal(resolveLocation(null, 2, options), 2);
    assert.equal(resolveLocation(null, null, []), null);
});
test("weather symbols distinguish night, rain, snow and thunderstorms", () => {
    assert.equal(weatherKind(0, 0), "night");
    assert.equal(weatherKind(0, 1), "clear");
    assert.equal(weatherKind(63), "rain");
    assert.equal(weatherKind(85), "snow");
    assert.equal(weatherKind(95), "storm");
});
test("zoom and placement do not change section composition", () => {
    const size = { width: 280, height: 192 };
    for (const scale of [.5, 1, 1.5]) {
        assert.deepEqual(weatherLayout({ ...size, scale, x: 75, y: 50 }), weatherLayout(size));
    }
});

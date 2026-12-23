import test from "node:test";
import assert from "node:assert/strict";
import { contentSize, resolveModuleLayout } from "./moduleLayout.mjs";

test("post-gap logical size deducts internal space once", () => {
    assert.deepEqual(contentSize({ width: 464, height: 304 }, { inset: 16, header: 32 }),
        { width: 432, height: 240 });
    assert.deepEqual(contentSize({ width: 464, height: 304 }, { inset: 16, header: 32, footer: 24 }),
        { width: 432, height: 216 });
});

test("tiny and hidden rectangles have no negative capacity", () => {
    const layout = resolveModuleLayout("clock", { width: 8, height: 8 }, {}, { inset: 16, header: 32 });
    assert.deepEqual([layout.width, layout.height, layout.rows, layout.columns], [0, 0, 0, 0]);
    assert.equal(layout.density, "tiny");
});

test("aspect bands switch at their lower boundary", () => {
    const shape = width => resolveModuleLayout("weather", { width, height: 100 }).shape;
    assert.deepEqual([39, 40, 74, 75, 149, 150, 249, 250].map(shape),
        ["ultra-tall", "tall", "tall", "balanced", "balanced", "wide", "wide", "ultra-wide"]);
});

test("position and zoom do not affect a logical layout", () => {
    const size = { width: 480, height: 320 };
    const base = resolveModuleLayout("weather", size);
    for (const scale of [.5, 1, 1.5]) {
        assert.deepEqual(resolveModuleLayout("weather", { ...size, x: 200, y: 30, scale }), base);
    }
});

test("explicit line and week orientations survive aspect changes", () => {
    assert.equal(resolveModuleLayout("transit", { width: 760, height: 100 },
        { view: "line", orientation: "vertical" }).orientation, "vertical");
    assert.equal(resolveModuleLayout("schedule", { width: 100, height: 500 },
        { mode: "week", weekOrientation: "horizontal" }).orientation, "horizontal");
});

test("clock details return after resizing without changing preferences", () => {
    const settings = Object.freeze({ showSeconds: true, showDate: false });
    const clock = width => resolveModuleLayout("clock", { width, height: 144 }, settings);
    assert.equal(clock(179).showSeconds, false);
    assert.equal(clock(180).showSeconds, true);
    assert.equal(clock(400).showDate, false);
});

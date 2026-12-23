import test from "node:test";
import assert from "node:assert/strict";
import { clockLayout, clockParts } from "./clock.layout.mjs";

const clock = (width, height, design, options) => clockLayout({ width, height }, { design, ...options });

test("unknown designs fall back to centered without rewriting settings", () => {
    const settings = Object.freeze({ design: "future", showSeconds: false });
    const result = clockLayout({ width: 480, height: 240 }, settings);
    assert.equal(result.design, "centered");
    assert.equal(result.seconds, false);
});
test("centered prioritizes time and restores hidden details after resize", () => {
    const tiny = clock(98, 48, "centered");
    assert.equal(tiny.date || tiny.seconds, false);
    const large = clock(480, 240, "centered");
    assert.ok(large.seconds && large.date && large.longDate);
});
test("split moves its date panel beneath the time in portrait", () => {
    assert.equal(clock(480, 240, "split").stacked, false);
    const narrow = clock(144, 360, "split");
    assert.ok(narrow.stacked && narrow.split);
});
test("disabling the date releases the panel space", () => {
    const off = clock(480, 240, "split", { showDate: false });
    assert.equal(off.panel, 0);
    assert.ok(off.font > clock(480, 240, "split").font);
});
test("analog dial retains its identity in a tiny slot", () => {
    const small = clock(64, 64, "analog");
    assert.ok(small.dialOnly && small.dial > 0);
    assert.equal(small.showNumbers, false);
    assert.equal(clock(480, 240, "analog", { showSeconds: false }).secondHand, false);
});
test("midnight and noon keep the correct meridiem", () => {
    const midnight = new Date(2026, 11, 23, 0, 5, 7);
    assert.equal(clockParts(midnight, true).time, "12:05");
    assert.equal(clockParts(midnight, true).pm, false);
    assert.equal(clockParts(midnight, false).time, "00:05");
    const noon = clockParts(new Date(2026, 11, 23, 12, 5, 7), true);
    assert.equal(noon.time, "12:05");
    assert.equal(noon.pm, true);
    assert.equal(noon.seconds, "07");
});
test("dial hands advance proportionally", () => {
    assert.deepEqual(clockParts(new Date(2026, 11, 23, 3, 30, 30), false).angles, [105.25, 183, 180]);
});
test("zoom and position do not affect logical layouts", () => {
    for (const design of ["centered", "split", "analog"]) {
        for (const scale of [.5, 1, 1.5]) {
            const size = { width: 288, height: 144, x: 50, y: 20, scale };
            assert.deepEqual(clockLayout(size, { design }), clock(288, 144, design));
        }
    }
});
test("all dimensions remain finite and nonnegative for extreme rectangles", () => {
    for (const design of ["centered", "split", "analog"]) {
        for (const width of [0, 8, 90, 190, 480, 1200]) {
            for (const height of [0, 8, 64, 144, 720]) {
                const layout = clock(width, height, design);
                for (const n of Object.values(layout).filter(v => typeof v === "number")) {
                    assert.ok(Number.isFinite(n) && n >= 0);
                }
                assert.ok(layout.dial <= Math.min(width, height));
            }
        }
    }
});

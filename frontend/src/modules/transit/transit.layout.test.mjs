import test from "node:test";
import assert from "node:assert/strict";
import { transitOptions, transitFit, departuresAfter, selectDirection, headingFor, railPosition } from "./transit.layout.mjs";

test("legacy and current layout settings produce the same plan", () => {
    assert.deepEqual(transitOptions({ view:"line", count:8, timer:"minutes", colorMode:"theme" }),
        transitOptions({ mode:"line", departureCount:8, countdown:"minutes", lineColor:"theme" }));
});
test("departure limits and malformed counts", () => {
    assert.deepEqual([0, 13, 2.5, undefined].map(count => transitOptions({ count }).count), [1,12,5,5]);
});
test("controls only reserve space when needed", () => {
    const plan = transitOptions();
    assert.equal(transitFit(plan, 250, 144, 4).reserved, 0);
    assert.equal(transitFit(plan, 250, 144, 5).capacity, 3);
    assert.equal(transitFit(plan, 0, 0, 5).capacity, 1);
});
test("next departure consumes a full row", () => {
    const plan = transitOptions({ design:"next" });
    assert.equal(transitFit(plan, 300, 144, 3).capacity, 3);
    assert.equal(transitFit(plan, 300, 143, 3).capacity, 1);
});
test("ticket columns account for gaps", () => {
    const plan = transitOptions({ design:"tickets" });
    assert.equal(transitFit(plan, 289, 100, 2).columns, 1);
    assert.equal(transitFit(plan, 290, 100, 2).columns, 2);
});
test("explicit line orientation survives resize", () => {
    const plan = transitOptions({ mode:"line", orientation:"vertical" });
    assert.equal(transitFit(plan, 240, 200, 2).pages, 1);
    assert.equal(transitFit(plan, 239, 600, 2).pages, 2);
});
test("missing direction never silently selects another", () => {
    const list = [{ id:0 }, { id:2 }];
    assert.equal(selectDirection(list, null), list[0]);
    assert.equal(selectDirection(list, "2"), list[1]);
    assert.equal(selectDirection(list, 3), undefined);
});
test("explicit heading overrides lane order", () => {
    assert.equal(headingFor({ heading:"up" }, 1), "up");
    assert.equal(headingFor({}, 1), "down");
});
test("mirrored paths meet at the station", () => {
    for (const h of ["up","down"]) assert.equal(railPosition(68,68,h),50);
    assert.equal(railPosition(34,68,"up"),75);
    assert.equal(railPosition(null,68,"down"),null);
});
test("departed items drop out without changing duplicate service anchors", () => {
    const rows = [{ at:1000 }, { at:2001 }, { at:2001 }];
    const before = departuresAfter(rows, 0, 3);
    const after = departuresAfter(rows, 1000, 2);
    assert.equal(after[0].seconds, 2);
    assert.notEqual(after[0].pageId, after[1].pageId);
    assert.deepEqual(after.map(r => r.pageId), before.slice(1).map(r => r.pageId));
});

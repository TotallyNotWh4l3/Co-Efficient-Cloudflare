import test from "node:test";
import assert from "node:assert/strict";
import { createScheduler, fitPages, pageFor, wrapPage } from "./pagination.mjs";

function fixture() {
    let time = 0;
    let listener;
    const timers = new Map();
    const doc = {
        hidden: false,
        addEventListener(_, fn) { listener = fn; },
        removeEventListener(_, fn) { if (fn === listener) listener = null; },
    };
    const scheduler = createScheduler({
        now: () => time,
        schedule(fn, delay) { timers.set(fn, time + delay); return fn; },
        cancel(fn) { timers.delete(fn); },
        documentRef: doc,
    });
    return {
        ...scheduler, timers,
        hide(value) { doc.hidden = value; listener?.(); },
        listening: () => Boolean(listener),
        advance(ms) {
            time += ms;
            for (const [fn, due] of [...timers]) {
                if (due <= time) { timers.delete(fn); fn(); }
            }
        },
    };
}

test("reserve the footer only after overflow", () => {
    assert.deepEqual(fitPages(3, 132, 44), { capacity: 3, pages: 1, reserved: 0, compact: false });
    assert.deepEqual(fitPages(4, 132, 44), { capacity: 2, pages: 2, reserved: 28, compact: false });
    assert.equal(fitPages(0, 0, 44).pages, 0);
    assert.equal(fitPages(4, 30, 44).compact, true);
});
test("manual controls wrap and empty pages stay at zero", () => {
    assert.equal(wrapPage(0, -1, 3), 2);
    assert.equal(wrapPage(2, 1, 3), 0);
    assert.equal(wrapPage(0, -1, 0), 0);
});
const cursor = { source: "A", ids: ["a", "b", "c", "d"], anchor: "c", page: 1 };
test("resize and reordering retain the visible service", () => {
    assert.equal(pageFor(cursor.ids, 3, cursor, "A"), 0);
    assert.equal(pageFor(["d", "b", "a", "c"], 1, cursor, "A"), 3);
});
test("expired services prefer the next survivor and source changes reset", () => {
    assert.equal(pageFor(["a", "b", "d"], 1, cursor, "A"), 2);
    assert.equal(pageFor(["a", "b"], 1, cursor, "A"), 1);
    assert.equal(pageFor(cursor.ids, 1, cursor, "B"), 0);
    assert.equal(pageFor([], 1, cursor, "A"), 0);
});
test("40 registrations share a single staggered timer", () => {
    const f = fixture();
    let ticks = 0;
    const tasks = Array.from({ length: 40 }, () => f.register(5, () => ticks++));
    assert.equal(f.timers.size, 1);
    f.advance(5000);
    assert.equal(ticks, 1);
    f.advance(1000);
    assert.equal(ticks, 40);
    tasks.forEach(t => t.dispose());
    assert.equal(f.timers.size, 0);
    assert.equal(f.listening(), false);
});
test("overlapping pauses restart only after the last release", () => {
    const f = fixture();
    let ticks = 0;
    const task = f.register(5, () => ticks++);
    task.pause("dialog", true);
    task.pause("hover", true);
    task.pause("hover", false);
    f.advance(50000);
    task.pause("dialog", false);
    f.advance(4999);
    assert.equal(ticks, 0);
    f.advance(1);
    assert.equal(ticks, 1);
});
test("visibility cannot clear a manual pause", () => {
    const f = fixture();
    let ticks = 0;
    const task = f.register(10, () => ticks++);
    task.pause("manual", true);
    f.hide(true);
    f.advance(60000);
    f.hide(false);
    f.advance(30000);
    assert.equal(ticks, 0);
    task.pause("manual", false);
    f.advance(10000);
    assert.equal(ticks, 1);
});
test("manual navigation restarts the deadline and overdue tasks never burst", () => {
    const f = fixture();
    let ticks = 0;
    const task = f.register(5, () => ticks++);
    f.advance(4500);
    task.restart();
    f.advance(4999);
    assert.equal(ticks, 0);
    f.advance(90000);
    assert.equal(ticks, 1);
    f.advance(4999);
    assert.equal(ticks, 1);
});

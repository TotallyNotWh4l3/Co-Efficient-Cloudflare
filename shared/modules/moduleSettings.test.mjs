import test from "node:test";
import assert from "node:assert/strict";
import { editLayer, resolveSettings } from "./moduleSettings.mjs";
import { readLayer, supportsLayout } from "./moduleMigration.mjs";
import { legacyPresentation } from "./legacyPresentation.mjs";

test("defaults, personal, layout and instance remain independent", () => {
    const layers = {
        personal: { design: "briefing", title: "ignored" },
        layout: { design: "atmosphere", title: "School" },
        instance: { design: "instrument" },
    };
    const before = structuredClone(layers);
    const resolved = resolveSettings("weather", layers);
    assert.equal(resolved.values.design, "instrument");
    assert.equal(resolved.origins.design, "instance");
    assert.equal(resolved.values.title, "School");
    assert.equal(resolveSettings("weather", layers, { through: "layout" }).values.design, "atmosphere");
    assert.equal(resolveSettings("weather", layers, { through: "personal" }).values.title, "");
    assert.deepEqual(editLayer("weather", layers, "instance", "design", { op: "set", value: "atmosphere" }), {});
    assert.deepEqual(layers, before);
});

test("false, zero and explicit null are values", () => {
    assert.equal(resolveSettings("clock", { instance: { showDate: false } }).values.showDate, false);
    assert.equal(resolveSettings("schedule", { layout: { daysBefore: 4 }, instance: { daysBefore: 0 } }).values.daysBefore, 0);
    const layers = { layout: { location: "home" }, instance: { locationId: null } };
    assert.equal(resolveSettings("weather", layers, { authorize: () => true }).origins.locationId, "instance");
    assert.deepEqual(editLayer("weather", layers, "instance", "locationId", { op: "set", value: null }, () => true), { locationId: null });
});

test("legacy keys normalize once and reset removes both forms only for the edited field", () => {
    const instance = { view: "conditions", mode: "forecast", extra: 12, showHeader: false };
    assert.equal(readLayer("weather", instance).values.mode, "forecast");
    assert.equal(readLayer("weather", { view: "conditions" }).values.mode, "combined");
    assert.deepEqual(editLayer("weather", { instance }, "instance", "mode", { op: "remove" }), { extra: 12, showHeader: false });
    const transit = readLayer("transit", { view: "line", count: "6", timer: "minutes", colorMode: "theme" }).values;
    assert.deepEqual(transit, { mode: "line", departureCount: 6, countdown: "minutes", lineColor: "theme" });
    assert.deepEqual(readLayer("transit", transit).values, transit);
    assert.equal(readLayer("announcement", { view: "compact" }).values.mode, "recent");
    assert.equal(readLayer("schedule", { layout: "week" }).values.mode, "week");
});

test("invalid values and unsupported scopes do not override valid lower values", () => {
    assert.equal(resolveSettings("transit", { layout: { count: 4 }, instance: { count: 99 } }).values.departureCount, 4);
    assert.throws(() => editLayer("clock", {}, "personal", "title", { op: "remove" }), RangeError);
    assert.throws(() => editLayer("clock", {}, "instance", "hour12", { op: "set", value: "true" }), TypeError);
    assert.equal(resolveSettings("__proto__"), null);
    assert.equal(resolveSettings("constructor"), null);
    assert.equal(supportsLayout({ schemaVersion: 3 }), false);
    assert.equal(supportsLayout({ schemaVersion: 2, moduleConfigVersion: 2 }), false);
    assert.equal(supportsLayout({ schemaVersion: 2 }), true);
});

test("inaccessible references remain recoverable without exposing an effective source", () => {
    const layout = { location: "other" };
    const result = resolveSettings("weather", { layout });
    assert.equal(result.values.locationId, null);
    assert.equal(result.issues[0].reason, "unavailable");
    assert.equal(layout.location, "other");
    assert.throws(() => editLayer("weather", {}, "layout", "locationId", { op: "set", value: "other" }), RangeError);
});

test("upcoming defaults stay separate from the calendar", () => {
    const result = resolveSettings("todaySchedule");
    assert.equal(result.type, "schedule");
    assert.equal(result.values.mode, "upcoming");
    assert.equal(result.values.horizonDays, 2);
    assert.equal(resolveSettings("schedule").values.mode, "month");
});

test("the legacy bridge projects winning values without writing into a layout", () => {
    const module = { id: "A", type: "weather", settings: { view: "combined" },
        settingsLayers: { layout: { view: "combined" }, instance: { mode: "forecast" } } };
    const result = legacyPresentation(module, { weather: { view: "current" } });
    assert.equal(result.settings.view, "forecast");
    assert.equal(module.settings.view, "combined");
    assert.equal(legacyPresentation({ type: "clock", settings: {} }, { clock: { showDate: false } }).settings.showDate, false);
    const unknown = { type: "future", settings: { extra: 7 } };
    assert.equal(legacyPresentation(unknown), unknown);
});

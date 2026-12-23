import test from "node:test";
import assert from "node:assert/strict";
import { layoutOverrides, restoreLayout } from "./layoutOverrides.mjs";
import { supportsLayout } from "./moduleMigration.mjs";
import { resolveSettings } from "./moduleSettings.mjs";
import { normalizeLayout, validData } from "../../workers/src/modules/layouts/geometry.js";

test("legacy values remain unchanged during inspection", () => {
    const raw = Object.freeze({view:"conditions",location:"school",future:1});
    const review = layoutOverrides("weather",raw);
    assert.deepEqual(review.legacy,["mode","locationId"]);
    assert.deepEqual(review.invalid,[]);
    assert.ok(!JSON.stringify(review).includes("school"));
    assert.equal(raw.view,"conditions");
});

test("single reset removes both spellings and restores inheritance", () => {
    const raw = {mode:"bad",view:"line",count:"3",extension:false};
    assert.deepEqual(layoutOverrides("transit",raw).invalid,["mode"]);
    const layout = restoreLayout("transit",raw,["mode"]);
    assert.deepEqual(layout,{count:"3",extension:false});
    const resolved = resolveSettings("transit",{personal:{mode:"line"},layout});
    assert.equal(resolved.origins.mode,"personal");
    assert.equal(resolved.values.departureCount,3);
});

test("bulk reset retains private-only keys and unknown extensions", () => {
    const raw = {title:"Weather",locationId:null,background:"conditions",custom:{x:0},showHeader:false};
    assert.deepEqual(restoreLayout("weather",raw),{background:"conditions",custom:{x:0},showHeader:false});
    assert.deepEqual(restoreLayout("unknown",raw),raw);
});

test("explicit false and zero are visible overrides", () => {
    assert.deepEqual(layoutOverrides("schedule",{daysBefore:0,autoPagination:false}).keys.sort(),
        ["autoPagination","daysBefore"]);
});

test("upcoming and calendar settings stay distinct", () => {
    assert.deepEqual(restoreLayout("todaySchedule",{layout:"week",mode:"upcoming"}),{layout:"week"});
    assert.deepEqual(restoreLayout("schedule",{layout:"week",mode:"upcoming"}),{});
});

test("legacy cells convert without rewriting their settings", () => {
    const data = {schemaVersion:1,modules:[{id:"a",type:"clock",cellIndex:1,settings:{showDate:false}}]};
    const current = normalizeLayout(data,"desktop");
    assert.equal(current.schemaVersion,2);
    assert.deepEqual(current.modules[0].settings,{showDate:false});
    assert.equal(data.schemaVersion,1);
    assert.ok(validData(current));
});

test("unknown geometry is never interpreted as legacy cells", () => {
    const future = {schemaVersion:3,modules:[{id:"future"}]};
    const projected = normalizeLayout(future,"desktop");
    assert.equal(supportsLayout(projected),false);
    assert.deepEqual(projected.modules,[]);
    assert.equal(validData(projected),false);
    assert.equal(future.modules.length,1);
});

test("future module configuration versions stay read-only", () => {
    for (const schemaVersion of [1,2]) {
        const raw = {schemaVersion,moduleConfigVersion:2,modules:[],canvas:{width:400,height:400}};
        const data = normalizeLayout(raw,"desktop");
        assert.equal(supportsLayout(data),false);
        assert.equal(validData(data),false);
    }
});

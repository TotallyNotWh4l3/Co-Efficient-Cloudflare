import test from "node:test";
import assert from "node:assert/strict";
import { personalChanges, restorePersonal, applyPersonalChanges, DefaultsConflict } from "./personalDefaults.mjs";
import { resolveSettings,editLayer } from "./moduleSettings.mjs";

const before = {weather:{city:"Tokyo",view:"conditions",title:"Weather"},clock:{hour12:true}};
const edit = (type,key,value) => ({type,key,value,op:"set",expected:{}});

test("all default edits are validated before a result can be returned",()=>{
    const snapshot = structuredClone(before);
    assert.throws(()=>applyPersonalChanges(before,[edit("weather","design","briefing"),edit("transit","departureCount",13)]),RangeError);
    assert.deepEqual(before,snapshot);
});
test("restore only removes personal settings and aliases",()=>{
    const after = restorePersonal("weather",before.weather);
    assert.deepEqual(after,{city:"Tokyo", title:"Weather"});
    const edits = personalChanges("weather",before.weather,after);
    assert.deepEqual(applyPersonalChanges(before,edits),{...before,weather:after});
});
test("sparse defaults drop a key when it matches the built-in",()=>{
    const draft = editLayer("clock",{personal:before.clock},"personal","hour12",{op:"set",value:false});
    const updates = personalChanges("clock",before.clock,draft);
    assert.deepEqual(applyPersonalChanges(before,updates),{weather:before.weather});
});
test("unrelated concurrent edits survive",()=>{
    const updates = personalChanges("clock",before.clock,{...before.clock,showDate:false});
    const saved = applyPersonalChanges({clock:{hour12:false,showSeconds:false}},updates);
    assert.deepEqual(saved.clock,{hour12:false,showDate:false,showSeconds:false});
});
test("same-field conflicts retain the local draft",()=>{
    const draft = {design:"analog"};
    const edits = personalChanges("clock",{},draft);
    assert.throws(()=>applyPersonalChanges({clock:{design:"split"}},edits),DefaultsConflict);
    assert.deepEqual(draft,{design:"analog"});
});
test("a concurrent legacy edit is also a conflict",()=>{
    assert.throws(()=>applyPersonalChanges(before,[edit("weather","mode","forecast")]),DefaultsConflict);
});
test("a network source or layout title cannot be stored as a personal preference",()=>{
    for (const change of [edit("weather","locationId",1),edit("clock","title","A"),edit("transit","stopId","a"),
        edit("unknown","design","analog"),edit("clock","__proto__",true)])
        assert.throws(()=>applyPersonalChanges({},[change]),RangeError);
});
test("duplicate operations cannot silently replace each other",()=>{
    const c = edit("clock","showSeconds",false);
    assert.throws(()=>applyPersonalChanges({},[c,c]),RangeError);
});
test("independent upcoming preferences do not affect schedule",()=>{
    const result = applyPersonalChanges({},[edit("todaySchedule","horizonDays",4),edit("schedule","mode","week")]);
    assert.equal(result.todaySchedule.horizonDays,4);
    assert.deepEqual(result.schedule,{mode:"week"});
});
test("layout and instance settings still win",()=>{
    const personal = applyPersonalChanges({},[edit("clock","design","analog")]).clock;
    assert.equal(resolveSettings("clock",{personal,layout:{design:"split"}}).values.design,"split");
    assert.equal(resolveSettings("clock",{personal,layout:{design:"split"},instance:{design:"centered"}}).values.design,"centered");
});

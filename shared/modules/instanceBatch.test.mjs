import test from "node:test";
import assert from "node:assert/strict";
import { instanceDiff, planBatch } from "./instanceBatch.mjs";
import { editLayer } from "./moduleSettings.mjs";

const modules = [
    {id:"w",type:"weather",settings:{view:"combined"}},
    {id:"s",type:"schedule",settings:{}},
    {id:"t",type:"transit",settings:{stopId:"a",directionId:"east"}},
];
const edit = (index,...operations) => ({ moduleId:modules[index].id,type:modules[index].type,operations });
const set = (key,value) => ({op:"set",key,value});
const remove = key => ({op:"remove",key});
const base = new Map([["w",{view:"forecast",location:"x",other:42}],["t",{directionId:"west"}]]);

test("returning to the authored mode removes the legacy override",()=>{
    const before = base.get("w");
    const after = editLayer("weather",{layout:modules[0].settings,instance:before},"instance","mode",set("mode","combined"));
    assert.deepEqual(instanceDiff("weather",before,after),[remove("mode")]);
    assert.equal(after.other,42);
});
test("reset removes both spellings without sweeping other fields",()=>{
    const [p] = planBatch(modules,base,[edit(0,remove("mode"))]);
    assert.deepEqual(p.remove,["mode","view"]);
    assert.deepEqual(p.after,{location:"x",other:42});
});
test("null, false and zero survive a multi-target plan",()=>{
    const [a,b] = planBatch(modules,base,[edit(0,set("locationId",null),set("autoPagination",false)),edit(1,set("daysBefore",0))]);
    assert.equal(a.after.locationId,null);
    assert.equal(a.after.autoPagination,false);
    assert.equal(b.after.daysBefore,0);
});
test("a bad final field leaves all drafts and original overrides intact",()=>{
    const edits = [edit(0,remove("mode")),edit(1,set("horizonDays",31))];
    const snapshot = structuredClone([base,edits]);
    assert.throws(()=>planBatch(modules,base,edits),RangeError);
    assert.deepEqual([base,edits],snapshot);
});
test("clear then set starts with an empty instance",()=>{
    const [p] = planBatch(modules,base,[edit(0,{op:"clear"},set("background","conditions"))]);
    assert.equal(p.clear,true);
    assert.deepEqual(p.after,{background:"conditions"});
});
test("clear affects only the selected target",()=>{
    const [p] = planBatch(modules,base,[edit(0,{op:"clear"})]);
    assert.deepEqual(p.after,{});
    assert.equal(base.get("t").directionId,"west");
});
test("invalid identifiers, types, operations and duplicates are rejected",()=>{
    const e = edit(0,remove("mode"));
    for (const batch of [[],[e,e],[{...e,moduleId:"missing"}],[{...e,type:"clock"}],
        [edit(0,remove("mode"),set("mode","current"))],[edit(0,remove("__proto__"))],
        [edit(0,set("stopId","x"))],[edit(0,set("autoPagination",1))],[edit(0,{op:"reset",key:"mode"})]])
        assert.throws(()=>planBatch(modules,base,batch),RangeError);
});
test("switching stops cannot inherit an unrelated direction",()=>{
    const [p] = planBatch(modules,base,[edit(2,set("stopId","b"))]);
    assert.deepEqual(p.after,{stopId:"b",directionId:null});
});
test("explicit direction resolves against the new stop regardless of order",()=>{
    const [p] = planBatch(modules,base,[edit(2,set("directionId","south"),set("stopId","b"))]);
    assert.equal(p.effective.stopId,"b");
    assert.equal(p.effective.directionId,"south");
});
test("resetting the stop releases its paired direction",()=>{
    const [p] = planBatch(modules,base,[edit(2,remove("stopId"))]);
    assert.deepEqual(p.after,{});
    assert.equal(p.effective.directionId,"east");
});

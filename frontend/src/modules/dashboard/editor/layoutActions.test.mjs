import test from "node:test";
import assert from "node:assert/strict";
import { authoredModules, privateCopy } from "./layoutActions.mjs";

const module = {
    id:"original", type:"clock", rect:{x:10,y:5,width:300,height:100},
    settings:{showSeconds:true}, settingsLayers:{layout:{showSeconds:false},instance:{showSeconds:true}},
};
const payload = {id:"shared",version:4,scope:"network",device:"desktop",data:{gridSize:16,modules:[module]}};

test("editing starts with authored values and stable IDs", () => {
    const [item] = authoredModules([module]);
    assert.equal(item.id,module.id);
    assert.deepEqual(item.settings,{showSeconds:false});
    assert.ok(!("settingsLayers" in item));
    item.rect.x = 100;
    assert.equal(module.rect.x,10);
});
test("a recovered editor draft preserves unsaved fields", () => {
    const [item] = authoredModules([{...module,settings:{title:"Draft"}}],{checkpoint:true});
    assert.deepEqual(item.settings,{title:"Draft"});
    assert.ok(!("settingsLayers" in item));
});
test("private copies have independent identities and preserve geometry", () => {
    const copy = privateCopy(payload,"  New  ");
    assert.equal(copy.scope,"private");
    assert.equal(copy.name,"New");
    assert.equal(copy.data.gridSize,16);
    assert.ok(!("version" in copy || "id" in copy));
    const [item] = copy.data.modules;
    assert.notEqual(item.id,module.id);
    assert.notEqual(item.id,privateCopy(payload,"Another").data.modules[0].id);
    assert.deepEqual(item.rect,module.rect);
    assert.deepEqual(item.settings,module.settingsLayers.layout);
});
test("copy names must be valid before submission", () => {
    for (const name of ["  ","x".repeat(101)]) assert.throws(() => privateCopy(payload,name),RangeError);
});
test("unknown authored properties survive a normal save", () => {
    const other = {id:"other",type:"future",settings:{custom:null,offset:0}};
    assert.deepEqual(authoredModules([other]),[other]);
});

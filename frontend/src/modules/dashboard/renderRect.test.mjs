import test from "node:test";
import assert from "node:assert/strict";
import { renderRect, logicalDelta, gridStyle } from "./renderRect.mjs";
import { railPosition } from "../transit/transit.layout.mjs";
import { weatherLayout } from "../weather/weather.layout.mjs";

const canvas = {width:1000,height:800};
const full = {x:0,y:0,...canvas};
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-8, `${a} vs ${b}`);

test("a full canvas module has only outer padding", () => {
    assert.deepEqual(renderRect(full,canvas,16,24),{x:24,y:24,width:952,height:752});
});
test("adjacent modules share exactly one horizontal and vertical gap", () => {
    const first = renderRect({...full,width:300,height:400},canvas,20,12);
    const next = renderRect({x:300,y:400,width:700,height:400},canvas,20,12);
    near(next.x-first.x-first.width,20);
    near(next.y-first.y-first.height,20);
    near(next.x+next.width,988);
    near(next.y+next.height,788);
});
test("pointer deltas invert visual scaling and grid starts at padding", () => {
    const style = {gap:16,padding:18};
    const a = renderRect({...full,width:200,height:200},canvas,16,18);
    const b = renderRect({x:24,y:48,width:200,height:200},canvas,16,18);
    const delta = logicalDelta(b.x-a.x,b.y-a.y,canvas,style);
    near(delta.dx,24);
    near(delta.dy,48);
    assert.equal(gridStyle(24,canvas,style).backgroundPosition,"18px 18px");
});
test("tiny modules remain inside padded bounds", () => {
    const r = renderRect({x:992,y:792,width:8,height:8},canvas,200,100);
    assert.ok(r.width >= 1 && r.height >= 1 && r.x+r.width <= 900 && r.y+r.height <= 700);
});
test("the vehicle stays on the rail from approach through departure", () => {
    for (const x of [-5,0,34,68,88,100,112,120]) {
        const down = railPosition(x,68,"down",112);
        assert.ok(down >= 0 && down <= 100);
        near(railPosition(x,68,"up",112),100-down);
    }
    near(railPosition(112,68,"up"),0);
    near(railPosition(68,68,"down"),50);
});
test("current conditions use the space freed by the removed palette bar", () => {
    const size = {width:320,height:140};
    const plan = weatherLayout(size,{mode:"current"});
    assert.equal(plan.pages.length,1);
    assert.equal(plan.pages[0].metrics,true);
    assert.deepEqual(weatherLayout(size,{mode:"current",background:"conditions"}),plan);
});

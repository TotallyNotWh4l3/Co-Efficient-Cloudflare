import test from "node:test";
import assert from "node:assert/strict";
import { noticePlan, noticeFit, noticeText, filterNotices, withPendingReads } from "./announcement.layout.mjs";
import { pageFor } from "../../shared/modules/pagination.mjs";
import { accessIdentity, permittedData, resourceKey } from "../../shared/query/policy.mjs";

const items = [
    {id:1, isPinned:true, isRead:false, categories:["event","urgent"], title:"Morning", titleJa:"朝", content:"Meeting"},
    {id:2, isRead:false, categories:[], title:"News", content:"Schedule"},
    {id:3, isRead:true, categories:["event"], title:"Afternoon", content:"Meeting"},
];

test("legacy compact maps to recent, extended loads the active list", () => {
    assert.equal(noticePlan({view:"compact"}).extended,false);
    assert.equal(noticePlan({mode:"extended"}).extended,true);
});
test("cards switch at the gallery boundary", () => {
    assert.equal(noticePlan({design:"cards"},429,200).columns,1);
    assert.equal(noticePlan({design:"cards"},430,200).columns,2);
    assert.equal(noticePlan({},500,200).columns,1);
});
test("spotlight uses one item per page regardless of height", () => {
    const fit = noticeFit(noticePlan({design:"spotlight"},500,500),400,4);
    assert.equal(fit.capacity,1);
    assert.equal(fit.pages,4);
    assert.equal(fit.item,372);
});
test("footer space is only reserved for overflow", () => {
    const plan = noticePlan({},400,200);
    assert.equal(noticeFit(plan,113,2).reserved,0);
    assert.equal(noticeFit(plan,113,3).capacity,1);
    assert.equal(noticeFit(plan,0,10).capacity,1);
});
test("category and text filtering preserves the server's pinned order", () => {
    assert.deepEqual(filterNotices(items,"event"," MEETING ",false).map(x=>x.id),[1,3]);
    assert.deepEqual(filterNotices(items,"urgent","",false),[items[0]]);
    assert.deepEqual(filterNotices(items,"general","",false),[items[1]]);
});
test("localized search uses the same fallback as detail", () => {
    assert.deepEqual(filterNotices(items,"all","朝",true),[items[0]]);
    assert.equal(noticeText(items[1],true).title,"News");
});
test("failed read rolls back without mutating cached items", () => {
    assert.equal(withPendingReads(items,[1])[0].isRead,true);
    assert.equal(withPendingReads(items,[])[0].isRead,false);
    assert.equal(items[0].isRead,false);
});
test("a failed read does not undo other pending or confirmed reads", () => {
    const updated = withPendingReads(items,[2]);
    assert.deepEqual(updated.map(x=>x.isRead),[false,true,true]);
});
test("resize preserves the anchor and filters reset it", () => {
    const old = {anchor:3,ids:[1,2,3],source:"all"};
    assert.equal(pageFor([4,1,2,3],2,old,"all"),1);
    assert.equal(pageFor([4,1,2,3],2,old,"urgent"),0);
});
test("permission and network changes isolate read state", () => {
    const user = {id:1,networkId:2,role:"manager"};
    assert.notEqual(accessIdentity(user),accessIdentity({...user,role:"guest"}));
    const key = generation => resourceKey({generation,network:2},"announcements","read");
    assert.notDeepEqual(key(1),key(2));
    for (const status of [401,403,404,410])
        assert.equal(permittedData({data:items,error:{response:{status}}}),undefined);
});

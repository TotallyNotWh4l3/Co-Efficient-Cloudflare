import test from "node:test";
import assert from "node:assert/strict";
import { legacyPresentation } from "../../../../shared/modules/legacyPresentation.mjs";
import { scheduleOptions, period, navigate, calendarFit, groupRows, upcomingPlan, isPast } from "./schedule.layout.mjs";

const jan = new Date(2028,0,31,23,59);
const groups = [8,1,0,6].map((count,i) => ({ key:String(i), items:Array.from({ length:count },(_,j) => i+"-"+j) }));

test("January 31 advances to February without overflow", () => {
    const feb = navigate(jan, "month", 1);
    assert.equal(feb.getMonth(),1);
    assert.equal(feb.getDate(),1);
    assert.equal(jan.getDate(),31);
});
test("calendar spans six Sunday-first weeks including leap day", () => {
    const days = period(scheduleOptions(), navigate(jan,"month",1));
    assert.equal(days.length,42);
    assert.equal(days[0].getDay(),0);
    assert.ok(days.some(d => d.getMonth() === 1 && d.getDate() === 29));
});
test("the rolling range changes at local midnight", () => {
    const options = scheduleOptions({ viewMode:"relative", daysBefore:1 });
    assert.equal(period(options,jan)[0].getDate(),30);
    assert.equal(period(options,new Date(2028,1,1))[0].getDate(),31);
    assert.equal(period(options,jan).length,30);
});
test("a rolling week always includes today", () => {
    const plan = scheduleOptions({ layout:"week", viewMode:"relative", daysBefore:27 });
    assert.equal(period(plan,jan).at(-1).getDate(),31);
});
test("week row orientation is explicit and independent of size", () => {
    const plan = scheduleOptions({ layout:"week", weekOrientation:"horizontal" });
    const days = period(plan,jan);
    assert.equal(groupRows(days,plan.rows).length,7);
    assert.equal(groupRows(days,false).length,1);
});
test("pagination cannot advance the calendar period", () => {
    const options = scheduleOptions();
    const days = period(options,jan);
    const rows = groupRows(days,false);
    const fit = calendarFit(options,false,150,rows.length);
    assert.ok(fit.pages > 1);
    assert.equal(fit.reserved,28);
    assert.deepEqual(rows.flat(),period(options,jan));
    assert.equal(calendarFit(options,false,400,6).reserved,0);
});
test("tiny containers still have positive capacity", () => {
    assert.equal(calendarFit(scheduleOptions(),true,0,6).capacity,1);
});
test("legacy identity, bounds and overrides survive projection", () => {
    const old = { type:"todaySchedule", id:"old", w:3, h:2, settings:{},
        settingsLayers:{ layout:{}, instance:{ design:"cards" } } };
    const before = structuredClone(old);
    const result = legacyPresentation(old,{ schedule:{ design:"grid",horizonDays:14 } });
    assert.deepEqual(old,before);
    assert.equal(result.id,"old");
    assert.equal(result.w,3);
    assert.equal(result.h,2);
    const plan = scheduleOptions(result.settings,result.type);
    assert.equal(plan.mode,"upcoming");
    assert.equal(plan.design,"cards");
    assert.equal(plan.horizon,2);
});
test("an upcoming instance wins over the saved month layout", () => {
    const result = legacyPresentation({ type:"schedule", settings:{ layout:"month" },
        settingsLayers:{ layout:{layout:"month"}, instance:{mode:"upcoming"} } });
    assert.equal(scheduleOptions(result.settings).mode,"upcoming");
});
test("past filter retains active and multi-day events", () => {
    const event = { eventDate:"2028-01-31",eventTime:"08:00",endTime:"10:00" };
    const past = e => isPast(e,event.eventDate,event.eventDate,"09:00");
    assert.equal(past(event),false);
    assert.equal(past({...event,endTime:"08:30"}),true);
    assert.equal(past({...event,endTime:"08:30",endDate:"2028-02-01"}),false);
});
test("upcoming pages preserve order and empty days at every size", () => {
    for (const design of ["grid","cards","activity"]) for (const w of [0,240,500]) {
        const { pages } = upcomingPlan(groups,design,w,160);
        assert.deepEqual(pages.flat().flatMap(g => g.items).filter(Boolean),groups.flatMap(g => g.items));
        assert.ok(pages.flat().some(g => g.key === "2"));
        if (design === "activity") assert.ok(pages.every(p => p.length === 1 && p[0].items.length === 1));
    }
});

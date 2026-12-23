import test from "node:test";
import assert from "node:assert/strict";
import { QueryObserver } from "@tanstack/react-query";
import { createModuleClient, refresh, watchRefresh } from "./moduleClient.mjs";
import { accessIdentity, nextDue, permittedData, resourceKey, retention, retry, retryDelay } from "./policy.mjs";

function setup(t, network = 1) {
    const client = createModuleClient(network);
    t.after(() => client.clear());
    return client;
}
const key = (c, ...parts) => resourceKey(c.moduleScope, ...parts);

test("five weather consumers across two locations share two in-flight reads", async t => {
    const c = setup(t);
    let calls = 0;
    const results = await Promise.all(["A", "B", "A", "A", "B"].map(id =>
        c.fetchQuery({ queryKey: key(c, "weather", id), queryFn: async () => { calls++; return id; } })));
    assert.equal(calls, 2);
    assert.deepEqual(results, ["A", "B", "A", "A", "B"]);
});

test("access generations isolate users on the same network and omit credentials", t => {
    const a = setup(t), b = setup(t);
    assert.notDeepEqual(key(a, "transit", "list"), key(b, "transit", "list"));
    const user = { id: 3, role: "user", networkId: 1, token: "private-value" };
    assert.ok(!accessIdentity(user).includes(user.token));
    for (const difference of [{ role: "manager" }, { networkId: 2 }, { kind: "guest" }, { id: 4 }]) {
        assert.notEqual(accessIdentity(user), accessIdentity({ ...user, ...difference }));
    }
});

test("retiring a scope cancels work and a late response cannot populate its replacement", async t => {
    const old = setup(t, 1), current = setup(t, 2);
    let complete, signal;
    const pending = old.fetchQuery({ queryKey: key(old, "transit", "stop", 4),
        queryFn: context => {
            signal = context.signal;
            return new Promise(resolve => { complete = resolve; });
        },
    });
    const rejected = assert.rejects(pending);
    old.clear();
    assert.equal(signal.aborted, true);
    const nextKey = key(current, "transit", "stop", 4);
    current.setQueryData(nextKey, "new");
    complete("old");
    await rejected;
    assert.equal(old.getQueryCache().getAll().length, 0);
    assert.equal(current.getQueryData(nextKey), "new");
});

test("exact schedule ranges, limits and announcement feeds stay distinct", t => {
    const c = setup(t);
    const keys = [["schedule", "range", "01", "02"], ["schedule", "range", "01", "03"],
        ["schedule", "upcoming", 2], ["schedule", "upcoming", 3],
        ["announcements", "recent"], ["announcements", "all"]];
    keys.forEach((parts, i) => c.setQueryData(key(c, ...parts), i));
    assert.equal(c.getQueryCache().getAll().length, 6);
});

test("sync refreshes one shared active read and only marks inactive matches stale", async t => {
    const c = setup(t);
    const active = key(c, "transit", "list"), inactive = key(c, "transit", "stop", "A");
    const other = key(c, "schedule", "today");
    let calls = 0;
    for (const k of [active, inactive, other]) c.setQueryData(k, []);
    const options = { queryKey: active, staleTime: Infinity, queryFn: async () => { calls++; return []; } };
    const release = [1, 2].map(() => new QueryObserver(c, options).subscribe(() => {}));
    try {
        await refresh(c, "transit");
        assert.equal(calls, 1);
        assert.equal(c.getQueryState(inactive).isInvalidated, true);
        assert.equal(c.getQueryState(other).isInvalidated, false);
    } finally { release.forEach(fn => fn()); }
});

test("weather refresh aligns to the next quarter hour plus two minutes", () => {
    for (const m of [2, 17, 32, 47]) {
        const time = Date.UTC(2026, 11, 23, 9, m);
        assert.equal(nextDue("weather", time - 1), time);
        assert.equal(nextDue("weather", time), time + 900000);
    }
});

test("schedule refresh respects midnight and resource retention", () => {
    const date = new Date(2026, 11, 23, 23, 59, 30);
    assert.equal(nextDue("schedule", date.getTime()), new Date(2026, 11, 24).getTime());
    assert.equal(retention("schedule"), 600000);
    assert.equal(retention("transit"), 1800000);
});

test("retry policy limits transient failures and respects Retry-After", () => {
    for (const status of [400, 401, 403, 404]) assert.equal(retry(0, { response: { status } }), false);
    const transient = { response: { status: 503 } };
    assert.equal(retry(1, transient), true);
    assert.equal(retry(2, transient), false);
    const busy = { response: { status: 429, headers: { "retry-after": "12" } } };
    assert.equal(retryDelay(0, busy), 12000);
    assert.equal(retry(0, { code: "ERR_CANCELED", isAxiosError: true }), false);
});

test("denied and missing reads mask previous content while transient failures retain it", () => {
    const result = status => permittedData({ data: "cached", error: { response: { status } } });
    for (const status of [401, 403, 404, 410]) assert.equal(result(status), undefined);
    assert.equal(result(503), "cached");
});

test("hidden tabs defer stale work and resume once per active key", async t => {
    const c = setup(t);
    const doc = Object.assign(new EventTarget(), { hidden: true });
    const win = Object.assign(new EventTarget(), { navigator: { onLine: true } });
    const queryKey = key(c, "weather", 42);
    c.setQueryData(queryKey, "before", { updatedAt: Date.now() - 1800000 });
    let calls = 0;
    const release = new QueryObserver(c, { queryKey, staleTime: Infinity,
        queryFn: async () => { calls++; return "after"; } }).subscribe(() => {});
    const stop = watchRefresh(c, doc, win);
    try {
        await new Promise(resolve => setTimeout(resolve, 10));
        assert.equal(calls, 0);
        doc.hidden = false;
        doc.dispatchEvent(new Event("visibilitychange"));
        win.dispatchEvent(new Event("online"));
        await new Promise(resolve => setTimeout(resolve, 20));
        assert.equal(calls, 1);
    } finally { stop(); release(); }
});

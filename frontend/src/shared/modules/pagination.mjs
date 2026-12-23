// The caller measures a fixed slot including any future footer.
export function fitPages(count, height, rowHeight, footer = 28) {
    const available = Math.max(0, height);
    const row = Math.max(1, rowHeight);
    const overflow = count > Math.floor(available / row);
    const compact = overflow && available < row + footer;
    const reserved = overflow && count > 1 && !compact ? footer : 0;
    const capacity = Math.max(1, Math.floor((available - reserved) / row));
    return { capacity, pages: Math.ceil(count / capacity), reserved, compact };
}

export function pageFor(ids, capacity, previous, source) {
    if (!ids.length || !previous || previous.source !== source) return 0;
    const { anchor, ids: before } = previous;
    const old = before.indexOf(anchor);
    const current = ids.indexOf(anchor);
    if (current >= 0) return Math.floor(current / capacity);
    for (let distance = 1; old >= 0 && distance < before.length; distance++) {
        for (const index of [old + distance, old - distance]) {
            if (index < 0 || index >= before.length) continue;
            const match = ids.indexOf(before[index]);
            if (match >= 0) return Math.floor(match / capacity);
        }
    }
    return Math.min(previous.page, Math.ceil(ids.length / capacity) - 1);
}

export function wrapPage(page, delta, pages) {
    return pages ? ((page + delta) % pages + pages) % pages : 0;
}

// Each mounted instance owns a deadline. Only the earliest deadline has a timer.
export function createScheduler({
    now = () => performance.now(), schedule = setTimeout, cancel = clearTimeout,
    documentRef = globalThis.document,
} = {}) {
    const entries = new Set();
    let timer = null;
    let sequence = 0;
    function arm() {
        if (timer !== null) cancel(timer);
        timer = null;
        let due = Infinity;
        for (const entry of entries) due = Math.min(due, entry.due);
        if (Number.isFinite(due)) timer = schedule(tick, Math.max(0, due - now()));
    }
    function tick() {
        timer = null;
        const time = now();
        try {
            for (const entry of entries) {
                if (entry.due > time) continue;
                entry.due = time + entry.interval;
                entry.advance();
            }
        } finally { arm(); }
    }
    function visibility() {
        for (const entry of entries) entry.pause("hidden", documentRef.hidden, false);
        arm();
    }
    function register(seconds, advance, reasons = []) {
        const interval = 1000 * Math.min(60, Math.max(5, Number.isFinite(seconds) ? seconds : 10));
        const paused = new Set(reasons);
        if (documentRef?.hidden) paused.add("hidden");
        if (!entries.size) documentRef?.addEventListener("visibilitychange", visibility);
        const entry = {
            interval, advance,
            due: paused.size ? Infinity : now() + interval + (sequence++ % 40) * 25,
            pause(reason, active, reschedule = true) {
                if (active === paused.has(reason)) return;
                if (active) paused.add(reason);
                else paused.delete(reason);
                entry.due = paused.size ? Infinity : now() + interval;
                if (reschedule) arm();
            },
            restart() {
                if (!paused.size) entry.due = now() + interval;
                arm();
            },
            dispose() {
                entries.delete(entry);
                if (!entries.size) {
                    documentRef?.removeEventListener("visibilitychange", visibility);
                    sequence = 0;
                }
                arm();
            },
        };
        entries.add(entry);
        arm();
        return entry;
    }
    return { register };
}

export const dashboardScheduler = createScheduler();

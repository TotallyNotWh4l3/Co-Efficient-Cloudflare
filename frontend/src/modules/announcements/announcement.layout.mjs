export function noticePlan(settings = {}, width = 0, height = 0) {
    const compact = height < 153 || width < 230;
    const design = ["cards", "spotlight"].includes(settings.design) ? settings.design : "feed";
    return {
        design, compact, extended: (settings.view ?? settings.mode) === "extended",
        pad: compact ? 4 : Math.min(14, Math.max(7, Math.floor(Math.min(width,height) * .03))),
        gap: compact ? 3 : 5, bar: compact ? 21 : 28,
        columns: design === "cards" && width >= 430 ? 2 : 1,
    };
}

// The live pager supplies the space left after the controls and query status.
export function noticeFit(plan, height, total) {
    const { design, compact, gap, columns } = plan;
    const row = compact ? 32 : design === "cards" ? 94 : 54;
    const rows = h => design === "spotlight" ? 1 : Math.max(1, Math.floor((h+gap)/(row+gap)));
    const reserved = total > rows(height)*columns ? 28 : 0;
    const count = rows(height-reserved);
    const capacity = columns*count;
    const item = Math.max(1, Math.floor((height-reserved-(count-1)*gap)/count));
    return { compact:false, reserved, capacity, pages:Math.ceil(total/capacity), item };
}

export function noticeText(item, ja) {
    return { title: (ja && item.titleJa) || item.title || "",
        content: (ja && item.contentJa) || item.content || "" };
}

export function filterNotices(items, category, search, ja) {
    const q = search.trim().toLowerCase();
    return items.filter(item => {
        const list = item.categories?.length ? item.categories : ["general"];
        if (category !== "all" && !list.includes(category)) return false;
        const { title, content } = noticeText(item, ja);
        return !q || title.toLowerCase().includes(q) || content.toLowerCase().includes(q);
    });
}

// Pending IDs are a temporary view of the scoped cache. Failed writes leave it unchanged.
export function withPendingReads(items, pending) {
    if (!pending.length) return items;
    const ids = new Set(pending);
    return items.map(item => !item.isRead && ids.has(item.id) ? { ...item, isRead:true } : item);
}

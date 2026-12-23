import { useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useSettings } from "../../modules/settings/useSettings";
import useModuleSize from "../../shared/modules/useModuleSize";
import { dashboardScheduler, fitPages, pageFor, wrapPage } from "../../shared/modules/pagination.mjs";
import "./module-pager.css";

const labels = {
    en: ["Previous page", "Next page", "Pause automatic paging", "Resume automatic paging", "Page"],
    ja: ["前のページ", "次のページ", "自動切り替えを停止", "自動切り替えを再開", "ページ"],
};

// Supply stable unique IDs in display order. Keep headers and filters outside
// this slot. Parents can pause for dialogs, menus or other overlapping states.
export default function ModulePager({ items, itemId, source, rowHeight, measurePages, singlePageItems = false, settings = {}, children,
    paused, onPausedChange, defaultSeconds = 10, blocked = [], state = "ready", editing = false, resizing = false }) {
    const { settings: preferences } = useSettings();
    const copy = preferences?.preferences?.language === "ja" ? labels.ja : labels.en;
    const ref = useRef(null);
    const { height, width } = useModuleSize(ref);
    const { capacity, pages, compact, reserved } = measurePages
        ? measurePages(width, height, items.length)
        : singlePageItems
        ? { capacity: 1, pages: items.length, compact: false, reserved: items.length > 1 ? 28 : 0 }
        : fitPages(items.length, height, rowHeight);
    const ids = items.map(itemId);
    const [cursor, setCursor] = useState(null);
    const page = pageFor(ids, capacity, cursor, source);
    const start = page * capacity;
    const [localPause, setLocalPause] = useState(false);
    const manual = paused ?? localPause;
    const [hover, setHover] = useState(false);
    const [focus, setFocus] = useState(false);
    const task = useRef(null);
    const advance = useRef(null);
    const automatic = settings.autoPagination === true;
    const enabled = automatic && pages > 1 && height > 0 && width > 0;
    const seconds = settings.paginationInterval ?? defaultSeconds;
    const reasons = new Set(blocked);
    const controlsFocused = focus && pages > 1;
    if (state !== "ready") reasons.add("state");
    if (editing) reasons.add("editor");
    if (resizing) reasons.add("resize");
    if (hover && settings.pauseOnHover !== false) reasons.add("hover");
    if (controlsFocused) reasons.add("focus");
    if (focus && pages <= 1) setFocus(false);
    if (manual) reasons.add("manual");
    const suspended = reasons.size > 0;

    // Store the last committed order. Preserve the anchor even when recutting
    // a page moves it away from the first visible position.
    const changed = !cursor || cursor.source !== source || cursor.page !== page ||
        cursor.ids.length !== ids.length || ids.some((id, i) => cursor.ids[i] !== id);
    if (changed) {
        const anchor = cursor?.source === source && ids.includes(cursor?.anchor) ? cursor.anchor : ids[start];
        setCursor({ ids, source, page, anchor, motion: 0 });
    }
    function move(delta) {
        const next = wrapPage(page, delta, pages);
        setCursor({ source, ids, page: next, anchor: ids[next * capacity], motion: delta });
        task.current?.restart();
    }
    useLayoutEffect(() => { advance.current = () => move(1); });
    useLayoutEffect(() => {
        if (!enabled) return;
        const entry = dashboardScheduler.register(seconds, () => advance.current());
        task.current = entry;
        return () => { entry.dispose(); task.current = null; };
    }, [enabled, seconds, source]);
    useLayoutEffect(() => {
        task.current?.pause("interaction", suspended);
    }, [suspended, enabled, seconds, source]);

    const transition = !resizing && cursor?.motion && ["fade", "slide"].includes(settings.pageTransition ?? "fade")
        ? settings.pageTransition ?? "fade" : "none";
    const showNumber = settings.showPageIndicator !== false && width >= (automatic ? 124 : 94);
    const visible = items.slice(start, start + capacity);
    return <div ref={ref} className="module-pager" data-compact={compact || undefined}
        onPointerEnter={e => { if (e.pointerType !== "touch") setHover(true); }}
        onPointerLeave={() => setHover(false)}
        onFocusCapture={e => setFocus(e.target.matches(":focus-visible"))}
        onKeyDownCapture={() => setFocus(true)}
        onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false); }}>
        <div className="module-pager__body" key={page} data-motion={transition}
            style={{ "--page-shift": cursor?.motion < 0 ? "-8px" : "8px" }}>
            {children(visible, { start, page, pages, compact, goTo: index => move(index - page), height: Math.max(0, height - reserved), width })}
        </div>
        {pages > 1 && <div className="module-pager__controls" role="group"
            aria-label={`${copy[4]} ${page + 1} / ${pages}`} onClick={e => e.stopPropagation()}>
            <button type="button" aria-label={copy[0]} title={copy[0]} onClick={() => move(-1)}><ChevronLeft /></button>
            {showNumber && <span aria-live={automatic && !manual ? "off" : "polite"}>{page + 1} / {pages}</span>}
            <button type="button" aria-label={copy[1]} title={copy[1]} onClick={() => move(1)}><ChevronRight /></button>
            {automatic && <button type="button" aria-label={copy[manual ? 3 : 2]} title={copy[manual ? 3 : 2]}
                onClick={() => (onPausedChange ?? setLocalPause)(!manual)}>{manual ? <Play /> : <Pause />}</button>}
        </div>}
    </div>;
}

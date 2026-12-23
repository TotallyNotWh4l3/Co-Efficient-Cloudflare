import { useLayoutEffect, useRef } from "react";
import ModulePager from "../../common/ModuleHost/ModulePager";
import useModuleSize from "../../shared/modules/useModuleSize";
import { calendarFit, groupRows, upcomingPlan, isPast } from "./schedule.layout.mjs";
import "./schedule-face.css";

const dayClass = d => d.getDay() === 0 ? " sch-sun" : d.getDay() === 6 ? " sch-sat" : "";

function Day({ group, context }) {
    const { plan, locale, todayStr, anchor, open, color, tiny } = context;
    const { key, date, items } = group;
    const ref = useRef(null);
    const activity = plan.design === "activity";
    const other = !plan.relative && plan.mode === "month" && date.getMonth() !== anchor.getMonth();
    const title = [date.toLocaleDateString(locale, { dateStyle: "full" }),
        ...items.map(e => e.eventTime + " " + e.title)].join(" · ");
    const starts = items.filter(e => e.eventDate === key).map(e => e.eventTime);
    const conflict = new Set(starts).size < starts.length;
    useLayoutEffect(() => {
        const box = ref.current;
        if (!box) return;
        const fit = () => {
            box.classList.remove("sch-use-dots");
            const labels = box.firstElementChild;
            if (labels.scrollHeight > box.clientHeight ||
                [...labels.querySelectorAll(".sch-event span")].some(node => node.scrollWidth > node.clientWidth))
                box.classList.add("sch-use-dots");
        };
        fit();
        const observer = new ResizeObserver(fit);
        observer.observe(box);
        return () => observer.disconnect();
    }, [items, plan.rows, locale]);
    return <button type="button" title={title} aria-label={title} aria-current={todayStr === key ? "date" : undefined}
        className={"sch-day" + dayClass(date) + (other ? " sch-other" : "") + (todayStr === key ? " sch-today" : "")}
        onClick={() => open(key)}>
        <span className="sch-dayhead">
            <span className="sch-daynum">{date.getDate()}</span>
            {plan.rows && <span className="sch-inline-weekday">{date.toLocaleDateString(locale,{ weekday: tiny ? "narrow" : "short" })}</span>}
            {conflict && <span className="sch-conflict">!</span>}
        </span>
        {items.length > 0 && (activity ? <span className="sch-events activity-marks">
            {items.slice(0,8).map(e => <i key={e.id} style={{ "--tag": color(e) }} />)}
        </span> : <span ref={ref} className="sch-events sch-fit-events">
            <span className="sch-labels">{items.map(e => <span className="sch-event" key={e.id} style={{ "--tag": color(e) }}>
                <span>{plan.mode === "week" && e.eventTime + " "}{e.title}</span>
            </span>)}</span>
            <span className="sch-dots">{items.slice(0,6).map(e => <i className="sch-dot" key={e.id} style={{ "--tag": color(e) }} />)}</span>
        </span>)}
    </button>;
}

export function Calendar(context) {
    const { plan, tiny, groups, source, config, blocked, locale } = context;
    const rows = groupRows(groups, plan.rows);
    const fit = (_, h, n) => calendarFit(plan, tiny, h, n);
    return <ModulePager items={rows} itemId={row => row[0].key} source={source}
        settings={config} blocked={blocked} defaultSeconds={15} measurePages={fit}>
        {(visible, { height }) => {
            const { gap, dow } = fit(0, height, rows.length);
            const size = Math.max(1, Math.floor((height - dow - 2 - gap * (visible.length - (dow ? 0 : 1))) / visible.length));
            return <div className={"sch-grid " + (plan.rows ? "sch-weekrows" : "sch-monthgrid")}
                style={{ "--sch-paged-row": size+"px", "--sch-dow-row": dow+"px", gap }}>
                {!plan.rows && groups.slice(0,7).map(({ date, key }) =>
                    <span className={"sch-weekday"+dayClass(date)} key={"h"+key}>
                        {date.toLocaleDateString(locale, { weekday: tiny ? "narrow" : "short" })}
                    </span>)}
                {visible.flat().map(group => <Day key={group.key} group={group} context={context} />)}
            </div>;
        }}
    </ModulePager>;
}

export function Upcoming({ interval, groups, plan, config, source, blocked, locale, todayStr, time, open, color, ja }) {
    const ref = useRef(null);
    const { width, height } = useModuleSize(ref);
    const lookup = new Map(groups.map(g => [g.key,g.date]));
    const next = groups.flatMap(g => g.items).find(e =>
        e.eventDate > todayStr || (e.eventDate === todayStr && e.eventTime.slice(0,5) >= time));
    const populated = groups.filter(g => g.items.length);
    const active = plan.design === "activity" ? (populated.length ? populated : groups.slice(0,1)) : groups;
    const { pages, side, row, head, gap, focus } = upcomingPlan(active, plan.design, width, height);
    const pageId = page => JSON.stringify([page[0].key,page[0].items[0]?.id ?? null]);
    return <div ref={ref} className={"tt-view " + (plan.design === "cards" ? "tt-style-planner" : "tt-style-grid") + (height < 145 ? " tt-compact" : "")} style={{ "--tt-row": row+"px", "--tt-head": head+"px",
        "--tt-gap": gap+"px", "--tt-pad": "0px" }}>
        <ModulePager items={pages} singlePageItems itemId={pageId} source={source} settings={config}
            blocked={blocked} defaultSeconds={interval}>
            {([page]) => <div className={"tt-content" + (side && page.length > 1 ? " tt-side" : "")}>
                {page.map(group => {
                    const date = lookup.get(group.key);
                    const index = groups.findIndex(g => g.key === group.key);
                    const label = index === 0 ? (ja ? "今日" : "Today") : index === 1 ? (ja ? "明日" : "Tomorrow")
                        : date.toLocaleDateString(locale,{ weekday: "long" });
                    return <section key={group.key + "/" + group.start} className={focus ? "tt-focus" : "tt-section"}>
                        <div className="tt-day-head"><strong>{label}</strong>
                            <span>{date.toLocaleDateString(locale,{ month:"short",day:"numeric" })} · {group.total}</span>
                        </div>
                        {group.items.map(e => {
                            if (!e) return <div key="empty" className="tt-empty">{focus
                                ? (ja ? "今後の予定なし" : "No upcoming events") : (ja ? "予定なし" : "No events")}</div>;
                            const first = e === next && group.key === e.eventDate;
                            const past = isPast(e, group.key, todayStr, time);
                            return <button type="button" key={e.id} onClick={() => open(e)}
                                className={"tt-event" + (past ? " tt-past" : first ? " tt-next" : "")}
                                style={{ "--event-color": color(e) }} title={e.title}>
                                <time>{group.key === e.eventDate ? e.eventTime : (ja ? "継続" : "Ongoing")}</time>
                                <span className="tt-event-main"><span className="tt-title">{e.title}</span>
                                    <span className="tt-subtitle">{first && <span className="tt-next-label">{ja ? "次 " : "Next "}</span>}{e.subtitle}</span>
                                </span>
                            </button>;
                        })}
                    </section>;
                })}
            </div>}
        </ModulePager>
    </div>;
}

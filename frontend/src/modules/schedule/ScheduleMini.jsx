import { MiniBlock, MiniText } from "../../common/Mini/Mini";
import { frame, scheduleOptions, calendarFit, upcomingPlan } from "./schedule.layout.mjs";
import "./schedule-face.css";

function Preview({ type, width = 0, height = 0, settings }) {
    const plan = scheduleOptions(settings, type);
    const { tiny, pad, gap, toolbar } = frame(width, height);
    const h = height - 2 * pad - toolbar - gap;
    const total = plan.rows ? 7 : plan.mode === "week" ? 1 : plan.relative ? 5 : 6;
    const fit = calendarFit(plan, tiny, h, total);
    const upcoming = plan.mode === "upcoming" && upcomingPlan(
        Array.from({ length: plan.horizon }, (_, key) => ({ key, items: [1,2] })),
        plan.design, width - pad * 2, h);
    const multiple = upcoming ? upcoming.pages.length > 1 : fit.pages > 1;
    return <div className="ce-agenda ag-mini" style={{ padding: pad, gap }}>
        <div className="ag-bar" style={{ height: toolbar }}><MiniText width="36%" accent /><MiniText width="20%" /></div>
        {upcoming ? <div className="ag-groups" style={{ flexDirection: upcoming.side ? "row" : "column" }}>
            {upcoming.pages[0].map(group => <div className="ag-group" key={group.key + "-" + group.start}>
                <MiniText width="38%" accent />
                {group.items.map(i => <MiniBlock key={i} height={upcoming.focus ? "70%" : upcoming.row - 6}
                    radius={plan.design === "cards" ? 6 : 2} />)}
            </div>)}
        </div> : <div className="ag-grid" style={{ gridTemplateColumns: plan.rows ? "1fr" : "repeat(7,1fr)", gap: fit.gap }}>
            {Array.from({ length: fit.capacity * (plan.rows ? 1 : 7) }, (_, i) =>
                <MiniBlock key={i} radius={plan.design === "cards" ? 5 : 1}
                    height={plan.design === "activity" ? "42%" : "100%"} accent={i === 1} />)}
        </div>}
        {multiple && <div className="ag-bar" style={{ height: 28 - gap }}><MiniText width={42} /></div>}
    </div>;
}

export function ScheduleMini(props) { return <Preview {...props} type="schedule" />; }
export function UpcomingMini(props) { return <Preview {...props} type="todaySchedule" />; }

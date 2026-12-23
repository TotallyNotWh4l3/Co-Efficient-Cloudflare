import { useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Plus, Tags, History } from "lucide-react";
import { ErrorState, Skeleton } from "../../common/ui/StateMessage";
import QueryStatus from "../../shared/query/QueryStatus";
import useModuleSize from "../../shared/modules/useModuleSize";
import useClock from "../clock/useClock";
import { useSettings } from "../settings/useSettings";
import { formatDateStr, getEventDays, getEventColor } from "./utils/scheduleHelpers";
import { scheduleOptions, period, navigate, frame, isPast } from "./schedule.layout.mjs";
import { Calendar, Upcoming } from "./ScheduleViews";
import useSchedule from "./useSchedule";
import useScheduleTags from "./useScheduleTags";
import { useAuth } from "../auth/useAuth";
import { useLanguage } from "../settings/useLanguage";
import CollapsibleHeader from "../../common/ModuleHost/CollapsibleHeader";
import useHeaderCollapse from "../../common/ModuleHost/useHeaderCollapse";
import ScheduleDayListModal from "./components/ScheduleDayListModal";
import ScheduleDetailModal from "./components/ScheduleDetailModal";
import ScheduleEventFormModal from "./components/ScheduleEventFormModal";
import ScheduleTagManagerModal from "./components/ScheduleTagManagerModal";
import "./schedule-module.css";
import { atLeast, canWrite } from "../../shared/utils/roles";

export default function ScheduleModule({ module }) {
    const { user } = useAuth();
    const lang = useLanguage();
    const t = lang.modules.schedule;
    const header = useHeaderCollapse(module);
    const isManagerOrAdmin = atLeast(user, "manager");
    const canAdd = canWrite(user);


    const { settings } = useSettings();
    const ja = settings?.preferences?.language === "ja";
    const locale = ja ? "ja-JP" : "en-GB";
    const config = module.settings ?? {};
    const plan = scheduleOptions(config, module.type);
    const upcoming = plan.mode === "upcoming";
    const now = useClock(false);
    const todayStr = formatDateStr(now);
    const time = [now.getHours(), now.getMinutes()].map(n => String(n).padStart(2,"0")).join(":");
    const [todayReset, resetPage] = useState(0);
    const [cursor, setCursor] = useState(null);
    const anchor = cursor?.mode === plan.mode ? cursor.date : now;
    const days = period(plan, now, anchor);
    const start = formatDateStr(days[0]), end = formatDateStr(days.at(-1));
    const [showPast, setShowPast] = useState(module.type === "todaySchedule");
    const outer = useRef(null);
    const { width, height } = useModuleSize(outer);
    const { tiny, pad, gap, toolbar } = frame(width, height);
    const { stale, offline, updatedAt, denied, events, isLoading, error, reload, createEvent, updateEvent, deleteEvent } =
        useSchedule(plan.relative || upcoming ? { scope: "range", range: { start, end } } : { scope: "all" });
    const { tags, upsertTag, removeTag } = useScheduleTags();
    const tagsById = useMemo(() => Object.fromEntries(tags.map((t) => [t.id, t])), [tags]);

    // ---- Modal state ----
    const [dayListDate, setDayListDate] = useState(null);
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [formState, setFormState] = useState(null);
    const [showTagManager, setShowTagManager] = useState(false);

    const eventsByDay = useMemo(() => {
        const map = {};
        for (const ev of events) {
            for (const day of getEventDays(ev)) {
                if (!map[day]) map[day] = [];
                map[day].push(ev);
            }
        }
        for (const list of Object.values(map)) list.sort((a,b) => a.eventTime.localeCompare(b.eventTime));
        return map;
    }, [events]);

    const openDayList = (dateStr) => setDayListDate(dateStr);
    const closeDayList = () => setDayListDate(null);

    // ---- Flow: day list row click -> detail ----
    const openDetail = (ev) => {
        setSelectedEvent(ev);
        setDayListDate(null);
    };
    const closeDetail = () => setSelectedEvent(null);

    // ---- Flow: "Add Event" -> form (add mode) ----
    const openAddForm = (dateStr) => {
        setFormState({
            mode: "add",
            initialValues: {
                title: "",
                subtitle: "",
                description: "",
                eventDate: dateStr,
                eventTime: "09:00",
                endDate: dateStr,
                endTime: "10:00",
                tags: [],
            },
        });
        setDayListDate(null);
    };

    // ---- Flow: detail "Edit" -> form (edit mode) ----
    const openEditForm = () => {
        if (!selectedEvent) return;
        setFormState({
            mode: "edit",
            editingId: selectedEvent.id,
            authorName: selectedEvent.author,
            initialValues: {
                title: selectedEvent.title,
                subtitle: selectedEvent.subtitle || "",
                description: selectedEvent.description || "",
                eventDate: selectedEvent.eventDate,
                eventTime: selectedEvent.eventTime,
                endDate: selectedEvent.endDate || selectedEvent.eventDate,
                endTime: selectedEvent.endTime || selectedEvent.eventTime,
                tags: selectedEvent.tags || [],
            },
        });
        setSelectedEvent(null);
    };
    const closeForm = () => setFormState(null);

    // ---- CRUD handlers ----
    const handleFormSubmit = async (values) => {
        try {
            if (formState.mode === "edit") {
                await updateEvent(formState.editingId, values);
            } else {
                await createEvent(values);
            }
            closeForm();
        } catch (err) {
            console.error("[ScheduleModule] Save failed:", err);
        }
    };

    const handleDetailDelete = async () => {
        if (!selectedEvent) return;
        if (!window.confirm(t.detail.confirmDelete)) return;
        try {
            await deleteEvent(selectedEvent.id);
            closeDetail();
        } catch (err) {
            console.error("[ScheduleModule] Delete failed:", err);
        }
    };

    const handleFormDelete = async () => {
        if (!formState?.editingId) return;
        await deleteEvent(formState.editingId);
        closeForm();
    };


    const label = upcoming ? (ja ? "今後の予定" : "Upcoming events") :
        plan.mode === "month" && !plan.relative
            ? anchor.toLocaleDateString(locale, { month: tiny ? "short" : "long", year: "numeric" })
            : [days[0],days.at(-1)].map(d => d.toLocaleDateString(locale, { month: "short", day: "numeric" })).join(" – ");
    function move(step) {
        if (!step) resetPage(n => n + 1);
        setCursor(step ? { mode: plan.mode, date: navigate(anchor, plan.mode, step) } : null);
    }
    const groups = days.map(date => {
        const key = formatDateStr(date);
        return { key, date, items: (eventsByDay[key] ?? []).filter(ev => !upcoming || showPast || !isPast(ev,key,todayStr,time)) };
    });
    const props = { plan, tiny, groups, locale, todayStr, time, anchor, ja, config,
        interval: module.type === "todaySchedule" ? 10 : 15,
        color: event => getEventColor(event, tagsById) || "var(--accent)",
        blocked: dayListDate || selectedEvent || formState || showTagManager ? ["dialog"] : [],
        source: JSON.stringify([module.id, plan.mode, plan.rows, plan.design, start, end, showPast, todayReset]) };
    const historyLabel = ja ? "終了した予定を表示" : "Show past events";
    return (<div ref={outer} className="ce-agenda">
        {denied ? <QueryStatus denied retry={reload} /> : <>
        <div className={["sch-preview sch-paged", tiny && "sch-tiny",
            plan.design === "cards" ? "sch-planner" : plan.design === "activity" ? "sch-activity" : "sch-classic"]
            .filter(Boolean).join(" ")} style={{ "--sch-pad": pad+"px", "--sch-gap": gap+"px" }}>
            <CollapsibleHeader collapsed={header.collapsed} onToggle={header.toggle}>
                <div className="sch-toolbar" style={{ height: toolbar }}>
                    <span className="sch-period" title={label}>{config.title && !tiny ? config.title + " · " : ""}{label}</span>
                    <div className="sch-actions">
                        {!plan.relative && !upcoming && <>
                            <button type="button" aria-label={ja ? "前へ" : "Previous period"} onClick={() => move(-1)}><ChevronLeft size={14} /></button>
                            <button type="button" aria-label={ja ? "今日" : "Today"} onClick={() => move(0)}>{tiny ? "●" : ja ? "今日" : "Today"}</button>
                            <button type="button" aria-label={ja ? "次へ" : "Next period"} onClick={() => move(1)}><ChevronRight size={14} /></button>
                        </>}
                        {upcoming && <button type="button" aria-pressed={showPast} title={historyLabel} aria-label={historyLabel}
                            onClick={() => setShowPast(v => !v)}><History size={14} /></button>}
                        {isManagerOrAdmin && <button type="button" aria-label={t.header.manageTags} title={t.header.manageTags}
                            onClick={() => setShowTagManager(true)}><Tags size={14} /></button>}
                        {canAdd && <button type="button" className="sch-add" aria-label={t.header.addEvent}
                            onClick={() => openAddForm(todayStr)}><Plus size={14} />{width >= 415 && t.header.addEvent}</button>}
                    </div>
                </div>
            </CollapsibleHeader>
            <QueryStatus stale={stale} offline={offline} updatedAt={updatedAt} />
            {isLoading ? <Skeleton height="100%" /> : error ?
                <ErrorState title={t.status.errorTitle} retryLabel={t.status.retry} onRetry={reload}>{error}</ErrorState> :
                upcoming ? <Upcoming {...props} open={openDetail} /> : <Calendar {...props} open={openDayList} />}
        </div>
            {dayListDate && (
                <ScheduleDayListModal
                    dateStr={dayListDate}
                    events={eventsByDay[dayListDate] || []}
                    tagsById={tagsById}
                    onClose={closeDayList}
                    onAdd={canAdd ? openAddForm : undefined}
                    onSelectEvent={openDetail}
                />
            )}

            {selectedEvent && (
                <ScheduleDetailModal
                    event={selectedEvent}
                    currentUser={user}
                    tagsById={tagsById}
                    onClose={closeDetail}
                    onEdit={openEditForm}
                    onDelete={handleDetailDelete}
                />
            )}

            {formState && (
                <ScheduleEventFormModal
                    mode={formState.mode}
                    initialValues={formState.initialValues}
                    authorName={formState.authorName}
                    tags={tags}
                    onCreateTag={isManagerOrAdmin ? upsertTag : undefined}
                    onClose={closeForm}
                    onSubmit={handleFormSubmit}
                    onDelete={formState.mode === "edit" ? handleFormDelete : undefined}
                />
            )}

            {isManagerOrAdmin && showTagManager && (
                <ScheduleTagManagerModal
                    tags={tags}
                    onClose={() => setShowTagManager(false)}
                    onUpsert={upsertTag}
                    onRemove={removeTag}
                />
            )}
        </>}
        </div>
    );
}


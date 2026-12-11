
// ===================================================
// ファイル名: useSchedule.js
// 概要: スケジュール情報を取得・管理するカスタムフック
//       旧: 45秒ごとのポーリングだったものを廃止し、バックエンドが
//       配信する schedule:created/updated/deleted を購読する方式に変更。
// ===================================================

import { useState, useEffect, useCallback, useRef } from "react";
import { useLanguage } from "../settings/useLanguage";
import scheduleService from "./scheduleService";
import { useSync } from "../../shared/sse/RealtimeContext";

export default function useSchedule({
    scope = "all",
    limit = undefined,
    range = undefined,
    live = true,
} = {}) {
    const lang = useLanguage();
    const langRef = useRef(lang);
    langRef.current = lang; // read inside callbacks without re-creating them

    const [events, setEvents] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);

    const load = useCallback(
        async ({ silent = false } = {}) => {
            if (!silent) setIsLoading(true);
            setError(null);
            try {
                let data;
                if (scope === "today") {
                    data = await scheduleService.getToday();
                } else if (scope === "upcoming") {
                    data = await scheduleService.getUpcoming(limit);
                } else if (scope === "range" && range?.start && range?.end) {
                    data = await scheduleService.getRange(range.start, range.end);
                } else {
                    data = await scheduleService.getAll();
                }
                setEvents(Array.isArray(data) ? data : []);
                if (!Array.isArray(data)) {
                    console.warn("[useSchedule] Expected an array, got:", data);
                }
            } catch (e) {
                setError(e.message || langRef.current.errors.loadSchedule);
            } finally {
                if (!silent) setIsLoading(false);
            }
        },
        [scope, limit, range?.start, range?.end],
    );

    useEffect(() => {
        load();
    }, [load]);

    const sortEvents = useCallback(
        (list) =>
            [...list].sort((a, b) => {
                const aKey = `${a.eventDate}T${a.eventTime}`;
                const bKey = `${b.eventDate}T${b.eventTime}`;
                return aKey.localeCompare(bKey);
            }),
        [],
    );

    const createEvent = useCallback(
        async (payload) => {
            const created = await scheduleService.create(payload);
            setEvents((prev) => {
                const list = Array.isArray(prev) ? prev : [];
                if (list.some((e) => e.id === created.id)) return list;
                return sortEvents([created, ...list]);
            });
            return created;
        },
        [sortEvents],
    );

    const updateEvent = useCallback(
        async (id, payload) => {
            const updated = await scheduleService.update(id, payload);
            setEvents((prev) =>
                sortEvents(
                    (Array.isArray(prev) ? prev : []).map((e) => (e.id === id ? updated : e)),
                ),
            );
            return updated;
        },
        [sortEvents],
    );

    const deleteEvent = useCallback(async (id) => {
        await scheduleService.remove(id);
        setEvents((prev) => prev.filter((e) => e.id !== id));
    }, []);

    useSync("schedule", () => load({ silent: true }), live);

    return { events, isLoading, error, reload: load, createEvent, updateEvent, deleteEvent };
}

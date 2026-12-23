import { useCallback } from "react";
import { useModuleQuery, useInvalidate } from "../../shared/query/useModuleQuery";
import service from "./scheduleService";

const empty = [];
export default function useSchedule({ scope = "all", limit, range } = {}) {
    const args = scope === "today" ? ["today"] : scope === "upcoming" ? ["upcoming", limit ?? null]
        : scope === "range" && range?.start && range?.end ? ["range", range.start, range.end] : ["all"];
    const query = useModuleQuery("schedule", args, signal => {
        if (args[0] === "today") return service.getToday(signal);
        if (args[0] === "upcoming") return service.getUpcoming(limit, signal);
        if (args[0] === "range") return service.getRange(range.start, range.end, signal);
        return service.getAll(signal);
    });
    const invalidate = useInvalidate();
    const write = useCallback(async (method, ...params) => {
        const result = await service[method](...params);
        await invalidate("schedule");
        return result;
    }, [invalidate]);
    const createEvent = useCallback(payload => write("create", payload), [write]);
    const updateEvent = useCallback((id, payload) => write("update", id, payload), [write]);
    const deleteEvent = useCallback(id => write("remove", id), [write]);
    return { ...query, events: Array.isArray(query.data) ? query.data : empty,
        isLoading: query.loading, error: query.data ? null : query.error?.message,
        createEvent, updateEvent, deleteEvent };
}

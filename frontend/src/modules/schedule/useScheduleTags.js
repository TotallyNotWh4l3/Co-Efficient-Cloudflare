import { useCallback } from "react";
import { useModuleQuery, useInvalidate } from "../../shared/query/useModuleQuery";
import service from "./scheduleService";

const empty = [];
export default function useScheduleTags() {
    const query = useModuleQuery("scheduleTags", [], signal => service.getTags(signal));
    const invalidate = useInvalidate();
    const upsertTag = useCallback(async (id, color) => {
        const tag = await service.upsertTag(id, color);
        await invalidate("scheduleTags", "schedule");
        return tag;
    }, [invalidate]);
    const removeTag = useCallback(async id => {
        await service.removeTag(id);
        await invalidate("scheduleTags", "schedule");
    }, [invalidate]);
    return { ...query, tags: Array.isArray(query.data) ? query.data : empty,
        isLoading: query.loading, error: query.data ? null : query.error?.message, upsertTag, removeTag };
}

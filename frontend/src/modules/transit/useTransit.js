import { useCallback } from "react";
import { useModuleQuery } from "../../shared/query/useModuleQuery";
import { getStop, getStops } from "./transitService";

const empty = [];
export default function useTransit(stopId) {
    const list = useModuleQuery("transit", ["list"], signal => getStops(signal));
    const stops = list.data ?? empty;
    const selected = stopId != null && stopId !== "";
    const available = selected && stops.some(stop => String(stop.id) === String(stopId));
    const detail = useModuleQuery("transit", ["stop", stopId], signal => getStop(stopId, signal), available);
    const missing = selected && ((!available && Boolean(list.data)) || detail.error?.response?.status === 404);
    const failure = (!list.data && list.error) || (!missing && !detail.data && detail.error);
    const reloadList = list.reload;
    const reloadDetail = detail.reload;
    const reload = useCallback(() => Promise.all([reloadList(), reloadDetail()]), [reloadList, reloadDetail]);
    return {
        denied: list.denied || detail.denied,
        stops, stop: available ? detail.data ?? null : null,
        isLoading: list.loading || detail.loading, stopMissing: missing, reload,
        error: failure ? failure.response?.data?.message ?? failure.message : null,
        stale: list.stale || detail.stale, offline: list.offline || detail.offline,
        updatedAt: detail.updatedAt || list.updatedAt,
    };
}

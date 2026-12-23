import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { nextDue, permittedData, resourceKey, retention } from "./policy.mjs";
import { refresh } from "./moduleClient.mjs";
import { useAuth } from "../../modules/auth/useAuth";

export function useModuleQuery(resource, args, read, enabled = true) {
    const client = useQueryClient();
    const { user } = useAuth();
    const active = Boolean(user && enabled);
    const result = useQuery({
        queryKey: resourceKey(client.moduleScope, resource, ...args),
        enabled: active,
        queryFn: ({ signal }) => read(signal),
        gcTime: retention(resource),
        staleTime: query => {
            const time = query.state.dataUpdatedAt;
            return time ? nextDue(resource, time) - time : 0;
        },
    });
    const data = active ? permittedData(result) : undefined;
    const { refetch } = result;
    const reload = useCallback(() => active ? refetch({ cancelRefetch: false }) : Promise.resolve(), [active, refetch]);
    return {
        denied: active && [401, 403].includes(result.error?.response?.status),
        data, reload, loading: active && result.isPending && !result.isPaused,
        error: active ? result.error : null, refreshing: result.isRefetching,
        updatedAt: result.dataUpdatedAt, offline: result.isPaused,
        stale: data !== undefined && Boolean(result.error || result.isPaused),
    };
}

export function useInvalidate() {
    const client = useQueryClient();
    return useCallback((...resources) => Promise.all(resources.map(r => refresh(client, r, true))), [client]);
}

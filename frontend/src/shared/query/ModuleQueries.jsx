import { useEffect, useState, useRef } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { useSync } from "../sse/RealtimeContext";
import { createModuleClient, refresh, watchRefresh } from "./moduleClient.mjs";

export default function ModuleQueries({ user, children }) {
    const [client] = useState(() => createModuleClient(user?.networkId));
    const mounted = useRef(false);
    const active = Boolean(user);
    useSync("locations", () => {
        void refresh(client, "locations");
        void refresh(client, "weather");
    }, active);
    useSync("transit", () => refresh(client, "transit"), active);
    useSync("schedule", () => refresh(client, "schedule"), active);
    useSync("scheduleTags", () => {
        void refresh(client, "scheduleTags");
        void refresh(client, "schedule");
    }, active);
    useSync("announcements", () => refresh(client, "announcements"), active);
    useEffect(() => {
        mounted.current = true;
        const stop = watchRefresh(client);
        return () => {
            stop();
            mounted.current = false;
            // React StrictMode replays effects on the same client.
            queueMicrotask(() => { if (!mounted.current) client.clear(); });
        };
    }, [client]);
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

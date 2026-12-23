// ===================================================
// ファイル名: useDashboard.js
// 概要: ダッシュボード情報を取得・管理するカスタムフック
//       旧: 45秒ごとのポーリングだったものを廃止し、バックエンドが
//       配信する dashboard:layout-updated/module-added/module-removed/
//       module-updated を購読する方式に変更。
//       (ユーザー単位配信 — 同じユーザーの他タブ/他端末との同期用)
// ===================================================

import { useState, useEffect, useCallback, useRef } from "react";
import { useDashboardContext } from "./DashboardContext";
import dashboardService from "./dashboardService";
import { useSync } from "../../shared/sse/RealtimeContext";
import { layoutService, resourceDashboard } from "./layoutService";
import { getMinSize, growToMinSize } from "../../common/ModuleHost/moduleSizes";
import { reflowModules } from "../../../../shared/utils/grid";

const EMPTY_DASHBOARD = {
    id: "main",
    name: "Main Dashboard",
    layout: { columns: 3, rows: 4, gap: 16, padding: 16 },
    modules: [],
};

/**
 * useDashboard Hook
 *
 * Each user's dashboard lives server-side (not localStorage), so it follows
 * them across devices/browsers. Changes made elsewhere are picked up when
 * the tab becomes visible again.
 */
export function useDashboardState(user) {
    const userId = user?.id ?? user?._id ?? null;
    const resourceMode = userId !== null && userId !== 0;
    const loadState = useCallback(async () => {
        if (!resourceMode) return dashboardService.getState();
        const library = await layoutService.list();
        const active = library.layouts.find(item => item.id === library.activeId);
        if (!active) throw new Error("Default layout is missing.");
        return resourceDashboard(active, library.moduleSettings, user?.networkId);
    }, [resourceMode, user?.networkId]);
    const [dashboard, setDashboard] = useState(EMPTY_DASHBOARD);
    const [loading, setLoading] = useState(true);
    const [selectedModuleId, setSelectedModuleId] = useState(null);

    const load = useCallback(async ({ silent = false } = {}) => {
        if (!silent) setLoading(true);
        try {
            const state = await loadState();
            setDashboard(state);
        } catch (e) {
            console.error("[useDashboard] Failed to load dashboard:", e);
        } finally {
            if (!silent) setLoading(false);
        }
    }, [loadState]);

    // =====================================================
    // Load (and reload whenever the logged-in user changes)
    // =====================================================
    useEffect(() => {
        if (userId === null) {
            setDashboard(EMPTY_DASHBOARD);
            setLoading(false);
            return undefined;
        }
        let cancelled = false;
        setLoading(true);
        loadState()
            .then((state) => {
                if (!cancelled) setDashboard(state);
            })
            .catch((e) => {
                console.error("[useDashboard] Failed to load dashboard:", e);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        setSelectedModuleId(null);
        return () => {
            cancelled = true;
        };
    }, [userId, user?.networkId, loadState]);

    useSync("layouts", () => load({ silent: true }), resourceMode);

    // Layouts are per user and not part of /sync: catch up with the user's
    // other devices when this screen comes back.
    useEffect(() => {
        if (userId === null) return undefined;
        const onVisible = () => {
            if (document.visibilityState !== "hidden") load({ silent: true });
        };
        document.addEventListener("visibilitychange", onVisible);
        return () => document.removeEventListener("visibilitychange", onVisible);
    }, [userId, load]);

    // =====================================================
    // Layout
    // =====================================================
    const layoutRequestRef = useRef(0);
    const resetDashboard = useCallback(async () => {
        if (resourceMode) { await layoutService.apply("default-desktop"); await load(); return; }
        const state = await dashboardService.reset();
        layoutRequestRef.current += 1;
        setDashboard(state);
        setSelectedModuleId(null);
    }, [resourceMode, load]);

    const updateLayout = useCallback(async (key, value) => {
        if (resourceMode) return;
        setDashboard((prev) => {
            const layout = { ...prev.layout, [key]: value };
            if (key !== "columns" && key !== "rows") return { ...prev, layout };
            // Columns/rows change what every row-major cell index means, so
            // re-flow the modules locally in the same update — otherwise they
            // render at the wrong cells (overlapping) until the server replies.
            const result = reflowModules(
                prev.modules,
                prev.layout.columns,
                layout.columns,
                layout.rows,
            );
            return {
                ...prev,
                layout: { ...layout, rows: result.rows },
                modules: prev.modules.map((m, i) => ({
                    ...m,
                    cellIndex: result.modules[i].cellIndex,
                    layout: result.modules[i].layout,
                })),
            };
        });

        const requestId = (layoutRequestRef.current += 1);
        try {
            const state = await dashboardService.updateLayout({ [key]: value });
            // Slider drags fire many requests; only the newest response may win.
            if (requestId === layoutRequestRef.current && state?.modules) {
                setDashboard((prev) => ({ ...prev, layout: state.layout, modules: state.modules }));
            }
        } catch (e) {
            console.error("[useDashboard] Failed to update layout:", e);
            if (key === "gridSize") throw e;
        }
    }, [resourceMode]);

    // =====================================================
    // Local-only override — does NOT persist to the server.
    // Kept for API-compatibility with existing call sites.
    // =====================================================
    const updateDashboard = useCallback((updater) => {
        setDashboard((prev) => (typeof updater === "function" ? updater(prev) : updater));
    }, []);

    // =====================================================
    // Modules
    // =====================================================
    const addModule = useCallback(async (type, settings = {}, layout) => {
        if (resourceMode) throw new Error("Add modules in the Layout Editor.");
        try {
            const module = await dashboardService.addModule(type, settings, layout);
            setDashboard((prev) => {
                if (prev.modules.some((m) => m.id === module.id)) return prev;
                return { ...prev, modules: [...prev.modules, module] };
            });
            return module;
        } catch (e) {
            console.error("[useDashboard] Failed to add module:", e);
            throw e;
        }
    }, [resourceMode]);

    const removeModule = useCallback(async (moduleId) => {
        if (resourceMode) return;
        setDashboard((prev) => ({
            ...prev,
            modules: prev.modules.filter((module) => module.id !== moduleId),
        }));
        try {
            await dashboardService.removeModule(moduleId);
        } catch (e) {
            console.error("[useDashboard] Failed to remove module:", e);
        }
    }, [resourceMode]);

    const updateModuleSettings = useCallback(async (moduleId, key, value) => {
        if (!userId || user?.role === "guest") return;
        const current = dashboardRef.current.modules.find(item => item.id === moduleId);
        if (!current || current.settingsLayers?.readOnly) return;
        setDashboard((prev) => ({
            ...prev,
            modules: prev.modules.map((module) => {
                if (module.id !== moduleId) return module;
                const layers = module.settingsLayers;
                const updated = { ...module, settings: { ...module.settings, [key]: value } };
                if (layers) {
                    updated.settingsLayers = {
                        ...layers, instance: { ...layers.instance, [key]: value },
                    };
                }
                return updated;
            }),
        }));
        if (resourceMode) {
            if (user?.role === "guest") return;
            try { await layoutService.updateModuleSetting(dashboardRef.current.id,moduleId,key,value); }
            catch (e) { console.error("[useDashboard] Failed to save module setting:",e); await load({silent:true}); }
            return;
        }
        if (userId === 0 || user?.role === "guest") return;
        try {
            await dashboardService.updateModuleSettings(moduleId, key, value);
        } catch (e) {
            console.error("[useDashboard] Failed to update module settings:", e);
        }
    }, [resourceMode, user?.role, userId, load]);

    const selectModule = useCallback((moduleId) => {
        setSelectedModuleId(moduleId);
    }, []);

    // =====================================================
    // Module size (cell-span)
    // =====================================================
    const updateModuleLayout = useCallback(async (moduleId, layout) => {
        if (resourceMode) return;
        try {
            const module = await dashboardService.updateModuleLayout(moduleId, layout);
            setDashboard((prev) => ({
                ...prev,
                modules: prev.modules.map((m) => (m.id === moduleId ? module : m)),
            }));
            return module;
        } catch (e) {
            console.error("[useDashboard] Failed to update module size:", e);
            throw e;
        }
    }, [resourceMode]);

    // =====================================================
    // Module position (top-left cell)
    // =====================================================
    const moveModule = useCallback(async (moduleId, cellIndex) => {
        if (resourceMode) return;
        try {
            const module = await dashboardService.moveModule(moduleId, cellIndex);
            setDashboard((prev) => ({
                ...prev,
                modules: prev.modules.map((m) => (m.id === moduleId ? module : m)),
            }));
            return module;
        } catch (e) {
            console.error("[useDashboard] Failed to move module:", e);
            throw e;
        }
    }, [resourceMode]);

    // A view-mode change calls this so the module is never left too small
    // for the view it just switched to. It only ever GROWS a module that's
    // below that view's minimum (see moduleSizes.js); a module already at
    // or above it keeps the user's chosen size untouched.
    const dashboardRef = useRef(dashboard);
    dashboardRef.current = dashboard;

    const ensureModuleMinSize = useCallback(
        async (moduleId, view) => {
            if (resourceMode) return;
            const { modules, layout } = dashboardRef.current;
            const module = modules.find((m) => m.id === moduleId);
            if (!module) return;

            const next = growToMinSize(
                module.layout,
                getMinSize(module.type, view),
                layout.columns,
                layout.rows,
            );
            if (!next) return;

            try {
                await updateModuleLayout(moduleId, next);
            } catch {
                // updateModuleLayout already logged it; the view change itself still applies.
            }
        },
        [updateModuleLayout, resourceMode],
    );

    return {
        dashboard,
        loading,
        reload: load,
        updateLayout,
        resetDashboard,
        updateDashboard,
        addModule,
        removeModule,
        updateModuleSettings,
        updateModuleLayout,
        moveModule,
        ensureModuleMinSize,
        selectedModuleId,
        selectModule,
        setDashboard,
    };
}

export function useDashboard() {
    return useDashboardContext();
}


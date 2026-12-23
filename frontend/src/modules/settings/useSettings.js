
// ===================================================
// ファイル名: useSettings.js
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: 設定情報を取得・更新するカスタムフック
// ===================================================

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useSettingsContext } from "./SettingsContext";
import * as SettingsService from "./settingsService";
import { DEFAULT_SETTINGS } from "../../../../shared/constants/defaults/defaultSettings";

const SAVE_DEBOUNCE_MS = 500;

export function useSettingsState(user) {
    const [settings, setSettings] = useState(null);
    // A successful defaults PATCH must not trigger an unrelated full settings PUT.
    const [savedDefaults,setSavedDefaults] = useState(null);
    const combined = useMemo(() => settings && savedDefaults
        ? { ...settings, moduleDefaults:savedDefaults } : settings, [settings,savedDefaults]);
    const fullReset = useRef(false);
    const [loading, setLoading] = useState(true);
    const isInitialMount = useRef(true);
    const saveTimeoutRef = useRef(null);

    useEffect(() => {
        const token = localStorage.getItem("co-efficient-token");
        const hasUser = user && (user.id || user._id || user.email || Object.keys(user).length > 0);
        if (!hasUser || !token) {
            setLoading(false);
            setSettings(null);
            return;
        }
        async function loadSettings() {
            try {
                setLoading(true);
                const data = await SettingsService.getSettings();
                setSavedDefaults(null);
                setSettings(data);
            } catch (error) {
                console.error("[Settings] Failed to load.", error);
            } finally {
                setLoading(false);
            }
        }
        loadSettings();
    }, [user]);

    useEffect(() => {
        if (!settings) return;
        if (isInitialMount.current) {
            isInitialMount.current = false;
            return;
        }

        if (saveTimeoutRef.current) {
            clearTimeout(saveTimeoutRef.current);
        }

        saveTimeoutRef.current = setTimeout(() => {
            const preserve = !fullReset.current;
            fullReset.current = false;
            SettingsService.saveSettings(settings,preserve).catch((error) =>
                console.error("[Settings] Save failed.", error),
            );
        }, SAVE_DEBOUNCE_MS);

        return () => {
            if (saveTimeoutRef.current) {
                clearTimeout(saveTimeoutRef.current);
            }
        };
    }, [settings]);

    const updateSetting = useCallback((path, value) => {
        setSettings((previous) => {
            if (!previous) return previous;
            const updated = structuredClone(previous);
            const keys = path.split(".");
            let current = updated;
            for (let i = 0; i < keys.length - 1; i++) {
                current = current[keys[i]];
            }
            current[keys[keys.length - 1]] = value;
            return updated;
        });
    }, []);

    const updatePreference = useCallback(
        (path, value) => {
            updateSetting(`preferences.${path}`, value);
        },
        [updateSetting],
    );

    const updateModuleDefault = useCallback(
        (module, key, value) => {
            fullReset.current = true;
            setSavedDefaults(null);
            updateSetting("moduleDefaults", { ...combined?.moduleDefaults,
                [module]:{ ...combined?.moduleDefaults?.[module], [key]:value } });
        },
        [updateSetting,combined],
    );

    const reloadModuleDefaults = useCallback(async () => {
        const data = await SettingsService.getSettings();
        const defaults = data.moduleDefaults ?? {};
        setSavedDefaults(defaults);
        return defaults;
    }, []);

    const applyModuleDefaults = useCallback(async edits => {
        const result = await SettingsService.savePersonalDefaults(edits);
        setSavedDefaults(result);
        return result;
    }, []);

    const applyTheme = useCallback(
        (themeId) => {
            updateSetting("preferences.appearance", { currentTheme: themeId, preferredTheme: themeId.replace(/@\d+$/, "") });
        },
        [updateSetting],
    );

    const applyLocation = useCallback(
        (locationId) => {
            updateSetting("preferences.locationId", locationId);
        },
        [updateSetting],
    );

    const saveLocation = useCallback((location) => {
        setSettings((previous) => ({
            ...previous,
            locations: [...previous.locations, location],
        }));
    }, []);

    const updateLocation = useCallback((id, updates) => {
        setSettings((previous) => ({
            ...previous,
            locations: previous.locations.map((location) =>
                location.id === id ? { ...location, ...updates } : location,
            ),
        }));
    }, []);

    const deleteLocation = useCallback((id) => {
        setSettings((previous) => ({
            ...previous,
            locations: previous.locations.filter((location) => location.id !== id),
            preferences:
                previous.preferences.locationId === id
                    ? {
                          ...previous.preferences,
                          preferences: {
                              ...previous.preferences.preferences,
                              locationId: "default-location",
                          },
                      }
                    : previous.preferences,
        }));
    }, []);

    const resetToDefaults = useCallback(() => {
        const defaults = structuredClone(DEFAULT_SETTINGS);
        defaults.preferences.appearance.preferredTheme = defaults.preferences.appearance.currentTheme;
        fullReset.current = true;
        setSavedDefaults(null);
        setSettings(defaults);
    }, []);

    const getSetting = useCallback(
        (path) => {
            if (!settings) return undefined;
            return path.split(".").reduce((object, key) => object?.[key], combined);
        },
        [combined],
    );

    return {
        settings: combined,
        applyModuleDefaults,
        reloadModuleDefaults,
        loading,
        updateSetting,
        updatePreference,
        updateModuleDefault,
        applyTheme,
        applyLocation,
        saveLocation,
        updateLocation,
        deleteLocation,
        resetToDefaults,
        getSetting,
    };
}

export function useSettings() {
    return useSettingsContext();
}



// ===================================================
// ファイル名: useTheme.js
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: テーマを適用するカスタムフック
// ===================================================

import { useEffect } from "react";
import { useSettings } from "../settings/useSettings";
import { resolveTheme } from "./resolveTheme";
import { useThemes } from "./useThemes";
import { withAlpha, themeValuesToCssVars } from "./utils/colorUtils";

export function useTheme() {
    const { settings, loading: settingsLoading } = useSettings();
    const { themes, loading: themesLoading } = useThemes();

    useEffect(() => {
        if (settingsLoading || themesLoading || !settings) return;

        const themeId = settings?.preferences?.appearance?.currentTheme;
        const theme = resolveTheme(themes, settings.preferences.appearance);

        if (!theme) {
            console.warn("[Theme] Theme not found:", themeId);
            return;
        }

        const root = document.documentElement;

        const variables = themeValuesToCssVars(theme.appearance);
        const colors = theme.appearance.colors ?? {};
        const alias = (name, value) => {
            if (value) variables[`--color-${name}`] = value;
        };
        alias("hover", colors.elementHover);
        alias("active", colors.elementActive);
        alias("selected", colors.elementSelected);
        alias("focus", colors.borderFocus && withAlpha(colors.borderFocus, 0.35));
        alias("overlay-light", colors.text && withAlpha(colors.text, 0.04));
        alias("scrollbar", colors.text && withAlpha(colors.text, 0.25));
        alias("scrollbar-hover", colors.text && withAlpha(colors.text, 0.4));
        alias("success-bg", colors.success && withAlpha(colors.success, 0.15));
        alias("warning-bg", colors.warning && withAlpha(colors.warning, 0.15));
        alias("error-bg", colors.error && withAlpha(colors.error, 0.15));

        // Restore only the inline values owned by this effect on switch or unmount.
        const previous = new Map();
        for (const [key, value] of Object.entries(variables)) {
            previous.set(key, root.style.getPropertyValue(key));
            root.style.setProperty(key, value);
        }
        return () => {
            for (const [key, value] of previous) {
                if (value) root.style.setProperty(key, value);
                else root.style.removeProperty(key);
            }
        };
    }, [settings, settingsLoading, themes, themesLoading]);
}

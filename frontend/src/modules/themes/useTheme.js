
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
import { withAlpha, accentForegroundVars } from "./utils/colorUtils";

function toKebabCase(value) {
    return value.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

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

        const applyGroup = (prefix, values) => {
            if (!values) return;
            Object.entries(values).forEach(([key, value]) => {
                root.style.setProperty(`--${prefix}-${toKebabCase(key)}`, value);
            });
        };

        applyGroup("color", theme.appearance.colors);
        applyGroup("shadow", theme.appearance.shadows);

        // Variables the theme format has no key of their own for follow the keys it does have,
        // so a theme switch no longer leaves the previous theme's tints behind.
        const colors = theme.appearance.colors ?? {};
        Object.entries(accentForegroundVars(colors)).forEach(([key, value]) => root.style.setProperty(key, value));
        const alias = (name, value) => value && root.style.setProperty(`--color-${name}`, value);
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
    }, [settings, settingsLoading, themes, themesLoading]);
}

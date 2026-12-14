import { DEFAULT_SETTINGS } from "../../../../shared/constants/defaults/defaultSettings";

export function resolveTheme(themes, appearance) {
    const preferred = appearance?.preferredTheme ?? appearance?.currentTheme;
    const find = (id) => themes.find((t) => t.id === id || (t.builtIn && t.id.replace(/@\d+$/, "") === id));
    return find(preferred) ?? find(DEFAULT_SETTINGS.preferences.appearance.currentTheme);
}

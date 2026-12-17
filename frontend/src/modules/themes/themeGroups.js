// ===================================================
// ファイル名: themeGroups.js
// 概要: テーマ選択のグループ分け。プリセット(ライト/ニュートラル/ダーク)、
//       クラシック(旧標準テーマ)、カスタム(ユーザー作成)の順に並べる。
//       プリセットのグループは appearance.group に入っている。
// ===================================================

export const THEME_GROUP_ORDER = ["light", "neutral", "dark", "classic", "network", "private"];

/** Which section a theme belongs to. */
export function themeGroupOf(theme) {
    if (!theme.builtIn) return theme.scope === "network" ? "network" : "private";
    const group = theme.appearance?.group;
    return THEME_GROUP_ORDER.includes(group) ? group : "classic";
}

/** Options for Settings.Select: sorted by section, labelled with `labels` (settings.interface.appearance.groups). */
export function themeOptions(themes, labels = {}) {
    return themes
        .map((theme) => ({ theme, group: themeGroupOf(theme) }))
        .sort(
            (a, b) =>
                THEME_GROUP_ORDER.indexOf(a.group) - THEME_GROUP_ORDER.indexOf(b.group) ||
                a.theme.name.localeCompare(b.theme.name),
        )
        .map(({ theme, group }) => ({ id: theme.id, label: theme.name, group: labels[group] ?? group }));
}

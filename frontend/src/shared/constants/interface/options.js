import { Settings, LayoutDashboard, Network, Monitor, Database, CircleHelp } from "lucide-react";

export const SETTINGS_GROUPS = [
    {
        id: "general",
        group: "basic",
        icon: Settings,
        children: ["language", "locations", "account"],
    },
    {
        id: "workspace",
        group: "advanced",
        icon: LayoutDashboard,
        children: ["dashboard", "modules"],
    },
    { id: "network", group: "advanced", icon: Network, children: ["networks", "users"] },
    { id: "access", group: "advanced", icon: Monitor, children: ["display", "guest"] },
    { id: "data", group: "advanced", icon: Database, children: ["transit"] },
    { id: "about", group: "bottom", icon: CircleHelp, children: ["about"] },
];

const roles = {
    language: "user",
    locations: "user",
    account: "user",
    dashboard: "user",
    modules: "user",
    networks: "moderator",
    users: "moderator",
    display: "moderator",
    guest: "moderator",
    transit: "manager",
};

export const SETTINGS_PAGES = SETTINGS_GROUPS.flatMap(({ id, group, children }) =>
    children.map((page) => ({ id: page, group, parent: id, minRole: roles[page] })),
);

export const LANGUAGE_OPTIONS = [
    { id: "en", label: "English" },
    { id: "ja", label: "日本語" },
    { id: "de", label: "Deutsch" },
    { id: "es", label: "Español" },
    { id: "fr", label: "Français" },
    { id: "it", label: "Italiano" },
    { id: "ko", label: "한국어" },
    { id: "pt", label: "Português" },
];

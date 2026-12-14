<<<<<<< HEAD
import { Monitor, Blocks, LayoutDashboard, CircleHelp, Users, TrainFront, QrCode, Tv, Network, UserRound } from "lucide-react";

// Page titles live in en.js / ja.js under settings.sidebar[page.id].
export const SETTINGS_PAGES = [
    {
        id: "interface",
        icon: Monitor,
        minRole: "user", // Guests are read-only, so there is nothing they could save here
    },

    {
        id: "modules",
        icon: Blocks,
        minRole: "user",
    },

    {
        id: "dashboard",
        icon: LayoutDashboard,
        minRole: "user",
    },

    {
        id: "transit",
        icon: TrainFront,
        minRole: "manager", // Managers and above upload timetables
    },

    {
        id: "guest",
        icon: QrCode,
        minRole: "moderator", // Moderators and above create guest sessions
    },

    {
        id: "display",
        icon: Tv,
        minRole: "moderator", // Moderators and above pair and revoke display screens
    },

    {
        id: "networks",
        icon: Network,
        minRole: "moderator", // Administrators create networks; Moderators manage their own
    },

    {
        id: "users",
        icon: Users,
        minRole: "moderator", // Moderators manage users in their own network
    },

    {
        id: "profile",
        icon: UserRound,
        minRole: "user",
    },

    {
        id: "about",
        icon: CircleHelp,
    },
=======
import { Settings, LayoutDashboard, Network, Monitor, Database, CircleHelp } from "lucide-react";

export const SETTINGS_GROUPS = [
    { id: "general", group: "basic", icon: Settings, children: ["language", "locations", "account"] },
    { id: "workspace", group: "advanced", icon: LayoutDashboard, children: ["dashboard", "modules"] },
    { id: "network", group: "advanced", icon: Network, children: ["networks", "users"] },
    { id: "access", group: "advanced", icon: Monitor, children: ["display", "guest"] },
    { id: "data", group: "advanced", icon: Database, children: ["transit"] },
    { id: "about", group: "bottom", icon: CircleHelp, children: ["about"] },
>>>>>>> 8617622f52573930d5d24700986b6f5debb17612
];

const roles = {
    language: "user", locations: "user", account: "user",
    dashboard: "user", modules: "user", networks: "moderator", users: "moderator",
    display: "moderator", guest: "moderator", transit: "manager",
};

export const SETTINGS_PAGES = SETTINGS_GROUPS.flatMap(({ id, group, children }) =>
    children.map((page) => ({ id: page, group, parent: id, minRole: roles[page] })),
);

export const LANGUAGE_OPTIONS = [
    {
        id: "en",
        label: "English",
    },

    {
        id: "ja",
        label: "日本語",
    },
];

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
];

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

import { Monitor, Blocks, LayoutDashboard, CircleHelp, Users, TrainFront, QrCode } from "lucide-react";

// Page titles live in en.js / ja.js under settings.sidebar[page.id].
export const SETTINGS_PAGES = [
    {
        id: "interface",
        icon: Monitor,
    },

    {
        id: "modules",
        icon: Blocks,
    },

    {
        id: "dashboard",
        icon: LayoutDashboard,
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
        id: "users",
        icon: Users,
        minRole: "moderator", // Moderators manage users in their own network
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

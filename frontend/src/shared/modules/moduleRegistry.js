import AnnouncementMini from "../../modules/announcements/AnnouncementMini";
import { ScheduleMini, UpcomingMini } from "../../modules/schedule/ScheduleMini";
import TransitMini from "../../modules/transit/TransitModule-Mini";
import WeatherMini from "../../modules/weather/WeatherModule-Mini";
import ClockMini from "../../modules/clock/ClockModule-Mini";
import { schemaFor } from "../../../../shared/modules/moduleSchema.mjs";
import { lazy } from "react";
import { Clock, CloudSun, CalendarDays, CalendarRange, Train, Megaphone, Square } from "lucide-react";

const announcementsEnabled = import.meta.env.VITE_LEGACY_ANNOUNCEMENTS !== "true";
const scheduleEnabled = import.meta.env.VITE_LEGACY_SCHEDULE !== "true";
const transitEnabled = import.meta.env.VITE_LEGACY_TRANSIT !== "true";
const weatherEnabled = import.meta.env.VITE_LEGACY_WEATHER !== "true";
export const clockEnabled = import.meta.env.VITE_LEGACY_CLOCK !== "true";

// Keep component identities stable. Creating a lazy reference does not load the feature.
function legacyForm(name) {
    return lazy(async () => {
        const forms = await import("../../modules/settings/components/LegacyModuleForms.jsx");
        return { default: forms[name] };
    });
}

function define({ type, name, Icon, width, height, order, settingsKey = type,
    load, form, Mini = null, inspector, minimums = {}, manager = true }) {
    const grid = Object.fromEntries(Object.entries(minimums).map(([mode, [w, h]]) =>
        [mode, Object.freeze({ w, h })]));
    return Object.freeze({
        type, name, Icon, width, height, order, settingsKey, manager,
        schema: schemaFor(type),
        minimums: Object.freeze(grid),
        Renderer: lazy(load),
        Mini,
        Inspector: inspector ? lazy(inspector) : null,
        Settings: form ? legacyForm(form) : null,
    });
}

// Declaration order is the layout editor's palette order. Legacy settings has
// its own display order. Keep todaySchedule distinct until migration is enabled.
export const moduleDefinitions = Object.freeze([
    define({
        type: "clock", name: "Clock", Icon: Clock, width: 288, height: 144, order: 4,
        load: clockEnabled ? () => import("../../modules/clock/ClockModule")
            : () => import("../../modules/clock/LegacyClockModule"),
        form: "ClockForm",
        Mini: clockEnabled ? ClockMini : null,
        inspector: clockEnabled ? () => import("../../modules/clock/ClockSettings") : null,
    }),
    define({
        type: "weather", name: "Weather", Icon: CloudSun, width: 480, height: 288, order: 1,
        load: weatherEnabled ? () => import("../../modules/weather/WeatherModule")
            : () => import("../../modules/weather/LegacyWeatherModule"),
        form: "WeatherForm",
        Mini: weatherEnabled ? WeatherMini : null,
        inspector: weatherEnabled ? () => import("../../modules/weather/WeatherSettings") : null,
        minimums: { combined: [2, 2], current: [1, 1], forecast: [2, 2] },
    }),
    define({
        type: "schedule", name: "Schedule", Icon: CalendarDays, width: 480, height: 384, order: 2,
        Mini: scheduleEnabled ? ScheduleMini : null,
        inspector: scheduleEnabled ? () => import("../../modules/schedule/ScheduleInspector").then(mod => ({ default: mod.ScheduleInspector })) : null,
        load: scheduleEnabled ? () => import("../../modules/schedule/ScheduleFace")
            : () => import("../../modules/schedule/ScheduleModule"), form: "ScheduleForm",
        minimums: { month: [2, 2], week: [1, 2] },
    }),
    define({
        type: "todaySchedule", name: "Today & Tomorrow", Icon: CalendarRange,
        width: 480, height: 288, order: 3,
        Mini: scheduleEnabled ? UpcomingMini : null,
        inspector: scheduleEnabled ? () => import("../../modules/schedule/ScheduleInspector").then(mod => ({ default: mod.UpcomingInspector })) : null,
        load: scheduleEnabled ? () => import("../../modules/schedule/ScheduleFace")
            : () => import("../../modules/schedule/TodayScheduleModule"),
    }),
    define({
        type: "transit", name: "Trains & Buses", Icon: Train, width: 384, height: 240, order: 5,
        load: transitEnabled ? () => import("../../modules/transit/TransitModule")
            : () => import("../../modules/transit/LegacyTransitModule"),
        form: "TransitForm",
        Mini: transitEnabled ? TransitMini : null,
        inspector: transitEnabled ? () => import("../../modules/transit/TransitSettingsPanel") : null,
        minimums: { board: [1, 2], line: [2, 2] },
    }),
    define({
        type: "announcement", name: "Announcements", settingsKey: "announcements",
        Icon: Megaphone, width: 480, height: 240, order: 6,
        Mini: announcementsEnabled ? AnnouncementMini : null,
        inspector: announcementsEnabled ? () => import("../../modules/announcements/AnnouncementInspector") : null,
        load: announcementsEnabled ? () => import("../../modules/announcements/AnnouncementFace")
            : () => import("../../modules/announcements/AnnouncementModule"),
        form: "AnnouncementForm",
        minimums: { compact: [1, 1], extended: [1, 2] },
    }),
    define({
        type: "placeholder", name: "Placeholder", Icon: Square, width: 192, height: 192,
        order: 0, manager: false, load: () => import("../../common/ModuleHost/PlaceholderModule"),
    }),
]);

const definitions = new Map();
for (const definition of moduleDefinitions) {
    if (definitions.has(definition.type)) throw new Error(`Duplicate module type ${definition.type}`);
    definitions.set(definition.type, definition);
}

export const getModuleDefinition = (type) => definitions.get(type);
export const settingsModules = Object.freeze([...moduleDefinitions].sort((a, b) => a.order - b.order));

// Expose only the fields the editor historically received. Never put React
// renderers, form references or loader functions into saved module records.
export const editorModules = Object.freeze(moduleDefinitions.map(({ type, name, Icon, width, height }) =>
    Object.freeze({ type, name, Icon, width, height })));

export function moduleInfo(type) {
    return editorModules.find((entry) => entry.type === type) ?? { name: String(type), Icon: Square };
}

export function moduleLabel(module, editorCopy) {
    const names = editorCopy?.moduleNames;
    const name = names && Object.hasOwn(names, module.type) ? names[module.type] : undefined;
    return module.settings?.title || name || moduleInfo(module.type).name;
}


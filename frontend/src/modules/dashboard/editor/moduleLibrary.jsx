import { Clock, CloudSun, CalendarDays, CalendarRange, Train, Megaphone, Square } from 'lucide-react';

export const MODULE_LIBRARY = [
    { type: 'clock', name: 'Clock', Icon: Clock, width: 288, height: 144 },
    { type: 'weather', name: 'Weather', Icon: CloudSun, width: 480, height: 288 },
    { type: 'schedule', name: 'Schedule', Icon: CalendarDays, width: 480, height: 384 },
    { type: 'todaySchedule', name: 'Today & Tomorrow', Icon: CalendarRange, width: 480, height: 288 },
    { type: 'transit', name: 'Trains & Buses', Icon: Train, width: 384, height: 240 },
    { type: 'announcement', name: 'Announcements', Icon: Megaphone, width: 480, height: 240 },
    { type: 'placeholder', name: 'Placeholder', Icon: Square, width: 192, height: 192 },
];
export const moduleInfo = type => MODULE_LIBRARY.find(item => item.type === type) ?? { name: type, Icon: Square };
export const moduleLabel = module => module.settings?.title || moduleInfo(module.type).name;

export function StaticModule({ module, selected, onSelect }) {
    const { Icon } = moduleInfo(module.type);
    const { x, y, width, height } = module.rect;
    return <button type="button" className="le-static-module" aria-pressed={selected} aria-label={moduleLabel(module)} title={`${moduleLabel(module)} · ${width} × ${height} px`} style={{ left: x, top: y, width, height }} onClick={event => { event.stopPropagation(); onSelect(module.id); }}>
        <Icon size={32} aria-hidden="true" />
        <strong>{moduleLabel(module)}</strong>
        <span>{width} × {height} px</span>
    </button>;
}

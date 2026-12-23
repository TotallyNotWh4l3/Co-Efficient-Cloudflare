import { getModuleDefinition } from "../../shared/modules/moduleRegistry";
import { fitPages } from "../../shared/modules/pagination.mjs";
import { memo } from "react";
import { MiniBlock, MiniChart, MiniCircle, MiniGrid, MiniList, MiniText } from "./Mini";
import { resolveModuleLayout } from "../../shared/modules/moduleLayout.mjs";

// Structural previews receive dimensions and preferences only. No feature
// imports, subscriptions, data providers, timers or interactive descendants.
function Structure({ type, layout, settings }) {
    const { rows, columns, showDate, showSeconds, orientation } = layout;
    const mode = settings.mode ?? settings.layout ?? settings.view;
    const count = Math.max(1, Math.min(6, rows));
    switch (type) {
        case "clock":
            return <span className="mini-clock">
                {settings.design === "analog" ? <MiniCircle size={Math.min(layout.width, layout.height) * .7} /> :
                    <MiniText width={showSeconds ? "82%" : "60%"} height="46%" accent />}
                {showDate && <MiniText width="48%" />}
            </span>;
        case "weather":
            return <span className="mini-sections" data-direction={orientation}>
                {mode !== "forecast" && <span className="mini-reading"><MiniCircle size={22} /><MiniText height={13} /></span>}
                {mode !== "current" && <MiniChart />}
            </span>;
        case "schedule":
            if (mode === "upcoming") return <MiniList rows={count} />;
            if (mode === "week") return <MiniGrid rows={orientation === "horizontal" ? 1 : 7}
                columns={orientation === "horizontal" ? 7 : 1} />;
            return <MiniGrid rows={Math.min(count, 6)} />;
        case "todaySchedule":
            return <MiniList rows={Math.min(count, 2)} />;
        case "transit":
            if (mode === "line") return <span className="mini-line" data-direction={orientation}>
                {Array.from({ length: Math.min(7, Math.max(2, orientation === "horizontal"
                    ? Math.floor(layout.width / 40) : rows)) }, (_, i) => <MiniCircle key={i} size={9} />)}
            </span>;
            return <BoardMini layout={layout} settings={settings} />;
        case "announcement":
            return settings.design === "spotlight" ? <MiniBlock accent /> :
                columns > 1 && settings.design === "cards" ? <MiniGrid rows={Math.min(2, count)} columns={Math.min(3, columns)} /> :
                    <MiniList rows={count} />;
        default:
            return null;
    }
}

function BoardMini({ layout, settings }) {
    const requested = Number(settings.departureCount ?? settings.count);
    const total = Number.isInteger(requested) ? Math.min(12, Math.max(1, requested)) : 5;
    const { capacity, pages, compact } = fitPages(total, layout.height, 44);
    return <span className="mini-board" data-compact={compact || undefined}>
        <MiniList rows={Math.min(total, capacity)} />
        {pages > 1 && <span className="mini-board__controls">
            <MiniCircle size={5} /><MiniText width={18} height={4} /><MiniCircle size={5} />
        </span>}
    </span>;
}

const empty = {};
function ModuleMini({ type, width, height, settings = empty, Icon, label, dimensions, loading = false }) {
    const options = settings ?? empty;
    const Mini = getModuleDefinition(type)?.Mini;
    if (Mini && !loading) return <span className="ce-mini-slot" aria-hidden="true">
        <Mini width={width} height={height} settings={options} />
        {Icon && width > 72 && height > 48 && <Icon className="ce-mini-type" size={14} />}
    </span>;
    const inset = Math.min(10, width / 10, height / 10);
    const header = label && width >= 128 && height >= 84 ? 28 : 0;
    const layout = resolveModuleLayout(type, { width, height }, options, { inset, header });
    const iconOnly = !header && Icon && (width < 64 || height < 44 || type === "placeholder");
    const iconSize = Math.min(22, width * .5, height * .5);
    return <span className="module-mini" aria-hidden="true" data-loading={loading || undefined}
        style={{ padding: inset }} data-density={layout.density} data-shape={layout.shape}>
        {header > 0 && <span className="mini-heading">
            {Icon && <Icon size={16} />}<strong>{label}</strong>
            {width >= 290 && <small>{dimensions}</small>}
        </span>}
        {!header && Icon && !iconOnly && <span className="mini-watermark"><Icon size={iconSize} /></span>}
        {!iconOnly ? <span className="mini-body">
            <Structure type={type} layout={layout} settings={options} />
        </span> : <Icon size={iconSize} />}
    </span>;
}

export default memo(ModuleMini);

import { RotateCcw } from "lucide-react";
import { useSettings } from "../settings/useSettings";
import { useLocation } from "../locations/useLocation";
import RadioGroup from "../../common/ui/RadioGroup";
import Select from "../../common/ui/Select";
import Switch from "../../common/ui/Switch";
import { editLayer, resolveSettings } from "../../../../shared/modules/moduleSettings.mjs";
import "./weather-settings.css";

const labels = {
    en: { design: "Design", atmosphere: "Atmosphere", instrument: "Instrument", briefing: "Briefing",
        mode: "Display mode", current: "Current", combined: "Combined", forecast: "Forecast",
        locationId: "Location", preferred: "Personal preference", unavailable: "Unavailable",
        autoPagination: "Automatic paging", restore: "Restore" },
    ja: { design: "デザイン", atmosphere: "アトモスフィア", instrument: "計器", briefing: "概要",
        mode: "表示モード", current: "現在", combined: "現在と予報", forecast: "予報",
        locationId: "地点", preferred: "個人設定に従う", unavailable: "利用できません",
        autoPagination: "自動ページ切り替え", restore: "元に戻す" },
};

export default function WeatherSettings({ value, disabled, onCommit }) {
    const { settings } = useSettings();
    const { locationOptions, loading } = useLocation();
    const copy = labels[settings?.preferences?.language] ?? labels.en;
    const authorize = (_, key, id) => key === "locationId" && locationOptions.some(o => String(o.id) === String(id));
    const layers = { personal: settings?.moduleDefaults?.weather, layout: value };
    const { values, issues } = resolveSettings("weather", layers, { through: "layout", authorize });
    const inherited = resolveSettings("weather", layers, { through: "personal" }).values;
    const missing = issues.some(issue => issue.scope === "layout" && issue.key === "locationId");
    const write = (key, action) => {
        const next = editLayer("weather", layers, "layout", key, action, authorize);
        // Keep legacy readers able to open this layout until versioned writes land.
        for (const [canonical, old] of [["mode", "view"], ["locationId", "location"]]) {
            if (key === canonical && Object.hasOwn(next, canonical)) {
                next[old] = next[canonical];
                delete next[canonical];
            }
        }
        onCommit(next);
    };
    const set = key => next => write(key, { op: "set", value: next });
    const options = ids => ids.map(id => ({ id, label: copy[id] }));
    const row = (key, control) => {
        const changed = values[key] !== inherited[key] || (key === "locationId" && missing);
        const title = copy.restore + " · " + copy[key];
        return <div className="wx-setting">{control}
            <button type="button" aria-label={title} title={title} disabled={!changed || disabled}
                style={{ visibility: changed ? "visible" : "hidden" }}
                onClick={() => write(key, { op: "remove" })}><RotateCcw size={14} /></button>
        </div>;
    };
    return <div className="wx-settings" onKeyDown={event => event.stopPropagation()}>
        {row("design", <RadioGroup label={copy.design} size="sm" value={values.design} disabled={disabled}
            options={options(["atmosphere", "instrument", "briefing"])} onValueChange={set("design")} />)}
        {row("mode", <RadioGroup label={copy.mode} size="sm" value={values.mode} disabled={disabled}
            options={options(["combined", "current", "forecast"])} onValueChange={set("mode")} />)}
        {row("locationId", <div>{copy.locationId}
            <Select label={copy.locationId} size="md" disabled={disabled || loading}
                value={missing ? "__unavailable" : values.locationId ?? ""}
                options={[{ id: "", label: copy.preferred },
                    ...(missing ? [{ id: "__unavailable", disabled: true, label: copy.unavailable }] : []), ...locationOptions]}
                onValueChange={id => set("locationId")(locationOptions.find(o => String(o.id) === id)?.id ?? null)} />
        </div>)}
        {row("autoPagination", <Switch label={copy.autoPagination} disabled={disabled}
            checked={values.autoPagination} onCheckedChange={set("autoPagination")} />)}
    </div>;
}

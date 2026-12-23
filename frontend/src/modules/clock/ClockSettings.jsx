import { RotateCcw } from "lucide-react";
import RadioGroup from "../../common/ui/RadioGroup";
import Switch from "../../common/ui/Switch";
import { useSettings } from "../settings/useSettings";
import { editLayer, resolveSettings } from "../../../../shared/modules/moduleSettings.mjs";
import "./clock-settings.css";

const labels = {
    en: { design: "Design", centered: "Centered", split: "Split", analog: "Analog dial",
        hour12: "12-hour time", showSeconds: "Show seconds", showDate: "Show date", restore: "Restore" },
    ja: { design: "デザイン", centered: "中央揃え", split: "分割", analog: "アナログ時計",
        hour12: "12時間表示", showSeconds: "秒を表示", showDate: "日付を表示", restore: "元に戻す" },
};

export default function ClockSettings({ value, disabled, onCommit }) {
    const { settings } = useSettings();
    const copy = labels[settings?.preferences?.language] ?? labels.en;
    const layers = { personal: settings?.moduleDefaults?.clock, layout: value };
    const { values } = resolveSettings("clock", layers, { through: "layout" });
    const inherited = resolveSettings("clock", layers, { through: "personal" }).values;
    const set = key => next => onCommit(editLayer("clock", layers, "layout", key, { op: "set", value: next }));
    const reset = key => {
        const changed = Object.hasOwn(value, key) && value[key] !== inherited[key];
        const title = copy.restore + " · " + copy[key];
        return <button type="button" className="clock-reset" aria-label={title} title={title}
            disabled={disabled || !changed} style={{ visibility: changed ? "visible" : "hidden" }}
            onClick={() => onCommit(editLayer("clock", layers, "layout", key, { op: "remove" }))}>
            <RotateCcw aria-hidden="true" size={14} />
        </button>;
    };
    return <div className="clock-settings" onKeyDown={event => event.stopPropagation()}>
        <div className="clock-setting">
            <RadioGroup size="sm" label={copy.design} value={values.design} disabled={disabled}
                options={["centered", "split", "analog"].map(id => ({ id, label: copy[id] }))}
                onValueChange={set("design")} />
            {reset("design")}
        </div>
        {["hour12", "showSeconds", "showDate"].map(key => <div key={key} className="clock-setting">
            <Switch disabled={disabled} checked={values[key]} label={copy[key]} onCheckedChange={set(key)} />
            {reset(key)}
        </div>)}
    </div>;
}

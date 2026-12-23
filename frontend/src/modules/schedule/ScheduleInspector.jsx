import { RotateCcw } from "lucide-react";
import RadioGroup from "../../common/ui/RadioGroup";
import Switch from "../../common/ui/Switch";
import NumberInput from "../../common/ui/NumberInput";
import { useSettings } from "../settings/useSettings";
import { editLayer, resolveSettings } from "../../../../shared/modules/moduleSettings.mjs";
import "./schedule-face.css";

const copy = {
    mode:["Mode","モード"], month:["Month","月"], week:["Week","週"], upcoming:["Upcoming","今後の予定"],
    design:["Design","デザイン"], grid:["Grid","グリッド"], cards:["Day cards","日別カード"], activity:["Activity","活動"],
    split:["Day split","日別表示"], focus:["Event focus","予定を強調"],
    viewMode:["Date range","表示範囲"], absolute:["Calendar","暦に合わせる"], relative:["Rolling","今日を基準"],
    weekOrientation:["Week orientation","週の向き"], vertical:["Columns","列"], horizontal:["Rows","行"],
    daysBefore:["Days before today","今日より前の日数"], horizonDays:["Days including today","今日を含む日数"],
    autoPagination:["Automatic paging","自動ページ切り替え"], paginationInterval:["Interval (seconds)","切り替え間隔（秒）"],
    restore:["Restore","元に戻す"],
};

function Inspector({ type, value = {}, disabled, onCommit }) {
    const { settings } = useSettings();
    const text = key => copy[key][settings?.preferences?.language === "ja" ? 1 : 0];
    const layers = { personal: settings?.moduleDefaults?.[type], layout: value };
    const { values, issues } = resolveSettings(type, layers, { through:"layout" });
    const inherited = resolveSettings(type, layers, { through:"personal" }).values;
    const upcoming = values.mode === "upcoming";
    function write(key, action) {
        const next = editLayer(type, layers, "layout", key, action);
        if (type === "schedule" && key === "mode" && Object.hasOwn(next,"mode")) {
            next.layout = next.mode;
            delete next.mode;
        }
        onCommit(next);
    }
    const set = key => input => write(key, { op:"set", value:input });
    function row(key, control) {
        const changed = values[key] !== inherited[key] || issues.some(i => i.scope === "layout" && i.key === key);
        const title = text("restore") + " · " + text(key);
        return <div className="ag-setting">{control}
            <button type="button" aria-label={title} title={title} disabled={disabled || !changed}
                style={{ visibility:changed ? "visible" : "hidden" }}
                onClick={() => write(key, { op:"remove" })}><RotateCcw size={14} /></button>
        </div>;
    }
    const radio = (key, ids) => row(key, <RadioGroup size="sm" label={text(key)} value={values[key]}
        options={ids.map(id => ({ id, label:text(upcoming && id === "activity" ? "focus" : upcoming && id === "grid" ? "split" : id) }))}
        onValueChange={set(key)} disabled={disabled} />);
    const number = (key,min,max) => row(key, <label>{text(key)}
        <NumberInput min={min} max={max} value={Math.min(max, values[key])}
            disabled={disabled} onValueChange={set(key)} /></label>);
    return <div className="ag-settings" onKeyDown={e => e.stopPropagation()}>
        {type === "schedule" && radio("mode",["month","week","upcoming"])}
        {radio("design",["grid","cards","activity"])}
        {upcoming ? number("horizonDays",1,30) : <>
            {radio("viewMode",["absolute","relative"])}
            {values.mode === "week" && radio("weekOrientation",["vertical","horizontal"])}
            {values.viewMode === "relative" && number("daysBefore",0,values.mode === "week" ? 6 : 29)}
        </>}
        {row("autoPagination", <Switch label={text("autoPagination")} checked={values.autoPagination}
            disabled={disabled} onCheckedChange={set("autoPagination")} />)}
        {values.autoPagination && number("paginationInterval",5,60)}
    </div>;
}

export function ScheduleInspector(props) { return <Inspector {...props} type="schedule" />; }
export function UpcomingInspector(props) { return <Inspector {...props} type="todaySchedule" />; }

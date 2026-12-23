import { RotateCcw } from "lucide-react";
import { useSettings } from "../settings/useSettings";
import RadioGroup from "../../common/ui/RadioGroup";
import Select from "../../common/ui/Select";
import Switch from "../../common/ui/Switch";
import NumberInput from "../../common/ui/NumberInput";
import { editLayer, resolveSettings } from "../../../../shared/modules/moduleSettings.mjs";
import { aliasFor } from "../../../../shared/modules/moduleMigration.mjs";
import useTransit from "./useTransit";
import "./transit-face.css";

const labels = {
    design: ["Design","デザイン"], timetable: ["Timetable","時刻表"], next: ["Next","次の発車"],
    tickets: ["Tickets","切符"], mode: ["Display","表示"], board: ["Board","発車案内"], line: ["Line","路線図"],
    orientation: ["Orientation","向き"], horizontal: ["Horizontal","横"], vertical: ["Vertical","縦"],
    stopId: ["Station or stop","駅・停留所"], directionId: ["Direction","方面"], departureCount: ["Departures","表示件数"],
    countdown: ["Countdown","カウントダウン"], seconds: ["Seconds","秒"], minutes: ["Minutes","分"],
    lineColor: ["Line color","路線の色"], theme: ["Theme","テーマ"], mono: ["Mono","単色"],
    autoPagination: ["Automatic paging","自動ページ切り替え"], paginationInterval: ["Interval (seconds)","切り替え間隔（秒）"],
    restore: ["Restore","元に戻す"], missing: ["Unavailable","利用できません"], first: ["First direction","先頭の方面"],
    none: ["Select a stop","駅・停留所を選択"], retry: ["Retry","再試行"],
};

export default function TransitSettingsPanel({ value = {}, disabled, onCommit }) {
    const { settings } = useSettings();
    const text = key => labels[key][settings?.preferences?.language === "ja" ? 1 : 0];
    const query = useTransit(value.stopId);
    const sources = { stopId: query.stops, directionId: query.stop?.directions ?? [] };
    const authorize = (_, key, id) => sources[key].some(item => String(item.id) === String(id));
    const layers = { personal: settings?.moduleDefaults?.transit, layout: value };
    const { values, issues } = resolveSettings("transit", layers, { through: "layout", authorize });
    const defaults = resolveSettings("transit", layers, { through: "personal" }).values;
    const invalid = key => issues.some(issue => issue.scope === "layout" && issue.key === key);
    function write(key, action) {
        const next = editLayer("transit", layers, "layout", key, action, authorize);
        if (key === "stopId") delete next.directionId;
        const alias = aliasFor("transit", key);
        if (alias && Object.hasOwn(next, key)) {
            next[alias] = next[key];
            delete next[key];
        }
        onCommit(next);
    }
    const set = key => input => write(key, { op: "set", value: input });
    function row(key, control) {
        const changed = invalid(key) || values[key] !== defaults[key];
        const title = text("restore") + " · " + text(key);
        return <div className="ct-setting">{control}
            <button type="button" disabled={disabled || !changed} aria-label={title} title={title}
                style={{ visibility: changed ? "visible" : "hidden" }}
                onClick={() => write(key, { op: "remove" })}><RotateCcw size={14} /></button>
        </div>;
    }
    const radio = (key, ids) => row(key, <RadioGroup label={text(key)} size="sm" disabled={disabled}
        options={ids.map(id => ({ id, label: text(id) }))} value={values[key]} onValueChange={set(key)} />);
    const number = (key, min, max) => row(key, <label>{text(key)}
        <NumberInput min={min} max={max} value={values[key]} disabled={disabled} onValueChange={set(key)} /></label>);
    function select(key) {
        const items = sources[key];
        return row(key, <div>{text(key)}
            <Select label={text(key)} disabled={disabled || query.isLoading || !items.length}
                value={invalid(key) ? "__missing" : values[key] ?? ""}
                options={[{ id: "", label: text(key === "stopId" ? "none" : "first") },
                    ...(invalid(key) ? [{ id: "__missing", label: text("missing"), disabled: true }] : []),
                    ...items.map(item => ({ id: item.id, label: item.label ?? item.name }))]}
                onValueChange={id => set(key)(items.find(item => String(item.id) === String(id))?.id ?? null)} />
        </div>);
    }
    return <div className="ct-settings" onKeyDown={e => e.stopPropagation()}>
        {select("stopId")}
        {(query.error || query.denied) && <button type="button" onClick={query.reload}>{text("retry")}</button>}
        {radio("mode", ["board","line"])}
        {radio("design", ["timetable","next","tickets"])}
        {values.mode === "board" ? <>
            {select("directionId")}
            {number("departureCount", 1, 12)}
        </> : <>
            {radio("orientation", ["horizontal","vertical"])}
            {radio("lineColor", ["mono","theme"])}
        </>}
        {radio("countdown", ["minutes","seconds"])}
        {row("autoPagination", <Switch label={text("autoPagination")} checked={values.autoPagination}
            disabled={disabled} onCheckedChange={set("autoPagination")} />)}
        {values.autoPagination && number("paginationInterval", 5, 60)}
    </div>;
}

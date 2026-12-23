import { RotateCcw } from "lucide-react";
import RadioGroup from "../../common/ui/RadioGroup";
import Switch from "../../common/ui/Switch";
import NumberInput from "../../common/ui/NumberInput";
import { useSettings } from "../settings/useSettings";
import { editLayer, resolveSettings } from "../../../../shared/modules/moduleSettings.mjs";
import "./announcement-face.css";

const labels = {
    design:["Design","デザイン"], feed:["Feed","一覧"], cards:["Cards","カード"], spotlight:["Spotlight","注目"],
    mode:["Display range","表示範囲"], recent:["Recent","最近"], extended:["All active","公開中のすべて"],
    autoPagination:["Automatic paging","自動ページ切り替え"], paginationInterval:["Interval (seconds)","切り替え間隔（秒）"],
    restore:["Restore","元に戻す"],
};

export default function AnnouncementInspector({ value = {}, onCommit, disabled }) {
    const { settings } = useSettings();
    const text = key => labels[key][settings?.preferences?.language === "ja" ? 1 : 0];
    const layers = { personal:settings?.moduleDefaults?.announcement, layout:value };
    const { values, issues } = resolveSettings("announcement",layers,{ through:"layout" });
    const defaults = resolveSettings("announcement",layers,{ through:"personal" }).values;
    function write(key, action) {
        const next = editLayer("announcement",layers,"layout",key,action);
        if (key === "mode" && Object.hasOwn(next,"mode")) {
            next.view = next.mode === "recent" ? "compact" : "extended";
            delete next.mode;
        }
        onCommit(next);
    }
    const set = key => input => write(key,{ op:"set", value:input });
    function field(key, control) {
        const changed = values[key] !== defaults[key] || issues.some(i => i.scope === "layout" && i.key === key);
        const label = text("restore")+" · "+text(key);
        return <div className="an-field">{control}
            <button type="button" title={label} aria-label={label} disabled={disabled || !changed}
                style={{ visibility:changed ? "visible" : "hidden" }}
                onClick={() => write(key,{op:"remove"})}><RotateCcw size={14} /></button>
        </div>;
    }
    const radio = (key, ids) => field(key,<RadioGroup size="sm" label={text(key)} disabled={disabled}
        options={ids.map(id => ({id,label:text(id)}))} value={values[key]} onValueChange={set(key)} />);
    return <div className="an-settings" onKeyDown={e => e.stopPropagation()}>
        {radio("design",["feed","cards","spotlight"])}
        {radio("mode",["recent","extended"])}
        {field("autoPagination",<Switch label={text("autoPagination")} checked={values.autoPagination}
            disabled={disabled} onCheckedChange={set("autoPagination")} />)}
        {values.autoPagination && field("paginationInterval",<label>{text("paginationInterval")}
            <NumberInput min={5} max={60} disabled={disabled} value={values.paginationInterval}
                onValueChange={set("paginationInterval")} /></label>)}
    </div>;
}

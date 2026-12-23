import { useLayoutEffect, useRef, useState } from "react";
import { RotateCcw, Check } from "lucide-react";
import { personalChanges, restorePersonal } from "../../../../../shared/modules/personalDefaults.mjs";
import { resolveSettings } from "../../../../../shared/modules/moduleSettings.mjs";
import { settingsModules, getModuleDefinition } from "../../../shared/modules/moduleRegistry";
import useModuleSize from "../../../shared/modules/useModuleSize";
import ModuleMini from "../../../common/Mini/ModuleMini";
import Button from "../../../common/ui/Button";
import Select from "../../../common/ui/Select";
import { Skeleton } from "../../../common/ui/StateMessage";
import { useDashboard } from "../../dashboard/useDashboard";
import { renderRect } from "../../dashboard/layoutService";
import { useSettings } from "../useSettings";
import InstanceSettings, { Fields } from "../components/InstanceSettings";
import { instanceText } from "../components/instanceLabels";
import "./module-preferences.css";

const types = settingsModules.filter(m => m.type !== "placeholder" && m.schema);
const empty = {};

function Mini({ type, values, text }) {
    const ref = useRef(null);
    const {width,height} = useModuleSize(ref);
    return <div ref={ref} className="mp-mini" aria-label={text("sample")}>
        {width > 0 && height > 0 && <ModuleMini type={type} settings={values} width={width} height={height}
            Icon={getModuleDefinition(type).Icon} />}
    </div>;
}

function Targets({ initialId,type, text, disabled }) {
    const { dashboard } = useDashboard();
    const [selected,setSelected] = useState(initialId ?? null);
    const { modules,canvas,layout } = dashboard;
    if (!canvas) return null;
    const targets = modules.filter(m => m.type === type && m.settingsLayers && !m.settingsLayers.readOnly);
    const id = targets.find(m => m.id === selected)?.id ?? targets[0]?.id;
    const options = targets.map((m,i) => ({
        id:m.id, label:text(type)+" "+String(i+1).padStart(2,"0")+
            (m.settings.title ? " · "+m.settings.title : "")+
            (Object.keys(m.settingsLayers.instance).length ? " · "+text("override") : ""),
    }));
    return <section className="mp-targets">
        <h3>{text("targets")}</h3>
        {targets.length ? <>
            <Select label={text("target")} value={id} options={options} onValueChange={setSelected} />
            <div className="mi-map" style={{aspectRatio:canvas.width+"/"+canvas.height,
                width:"min(100%, "+(24*canvas.width/canvas.height)+"dvh)",height:"auto"}}>
                {modules.map(m => {
                    const rect = renderRect(m.rect,canvas,layout.gap,layout.padding);
                    const Icon = getModuleDefinition(m.type)?.Icon;
                    const option = options.find(o => o.id === m.id);
                    return <button key={m.id} type="button" disabled={!option} aria-pressed={id === m.id}
                        title={option?.label ?? text(m.type)} aria-label={option?.label ?? text(m.type)}
                        data-override={option && Object.keys(m.settingsLayers.instance).length > 0 || undefined}
                        onClick={() => setSelected(m.id)} style={{left:100*rect.x/canvas.width+"%",top:100*rect.y/canvas.height+"%",
                            width:100*rect.width/canvas.width+"%",height:100*rect.height/canvas.height+"%"}}>
                        {Icon && <Icon size={18} />}
                    </button>;
                })}
            </div>
            <InstanceSettings layoutId={dashboard.id} initialId={id} label={text("editTarget")} disabled={disabled} />
            {disabled && <small>{text("pendingHint")}</small>}
        </> : <p>{text("noTargets")}</p>}
    </section>;
}

export default function ModulePreferences({ moduleTarget,leave }) {
    const { settings,loading } = useSettings();
    if (loading || !settings) return <Skeleton height="8rem" />;
    return <Defaults moduleTarget={moduleTarget} leave={leave} settings={settings} />;
}

function Defaults({ moduleTarget,leave,settings }) {
    const { applyModuleDefaults,reloadModuleDefaults } = useSettings();
    const text = instanceText(settings.preferences?.language === "ja");
    const [base,setBase] = useState(settings.moduleDefaults ?? empty);
    const [draft,setDraft] = useState(base);
    const [type,setType] = useState(() => types.find(item => item.type === moduleTarget?.type)?.type ?? types[0].type);
    const [status,setStatus] = useState("");
    const [busy,setBusy] = useState(false);
    const changes = types.flatMap(m => personalChanges(m.type,base[m.type] ?? empty,draft[m.type] ?? empty));
    const dirty = changes.length > 0;
    const personal = draft[type] ?? empty;
    const reset = restorePersonal(type,personal);
    const values = resolveSettings(type,{personal},{through:"personal"}).values;
    useLayoutEffect(() => {
        leave.current = () => !busy && (!dirty || window.confirm(text("discard")));
        return () => { leave.current = null; };
    },[leave,busy,dirty,text]);

    function change(next) {
        setDraft(prev => ({...prev,[type]:next}));
        if (status !== "defaultsConflict") setStatus("");
    }
    async function submit(reload = false) {
        if (busy || (reload && dirty && !window.confirm(text("discard")))) return;
        setBusy(true);
        try {
            const saved = reload ? await reloadModuleDefaults() : await applyModuleDefaults(changes);
            setDraft(saved);
            setBase(saved);
            setStatus(reload ? "" : "saved");
        } catch (error) {
            const code = error.response?.status;
            setStatus(code === 409 || reload ? "defaultsConflict" : code === 403 ? "blocked" : "failed");
        } finally { setBusy(false); }
    }

    return <div className="mp-page">
        <nav aria-label={text("defaults")}>
            {types.map(({type:key,Icon}) => <button type="button" key={key} aria-pressed={key === type}
                data-edited={changes.some(c => c.type === key) || undefined} disabled={busy} onClick={() => setType(key)}>
                <Icon size={16} />{text(key)}
            </button>)}
        </nav>
        <div className="mp-grid" inert={busy ? true : undefined}>
            <section className="mp-fields">
                <h2>{text("defaults")}</h2>
                <p>{text("personalHint")}</p>
                <Fields key={type} type={type} scope="personal" layers={{personal}} text={text} change={change} />
                <Button type="button" variant="secondary" disabled={!personalChanges(type,personal,reset).length}
                    onClick={() => change(reset)}><RotateCcw size={14} />{text("builtin")}</Button>
            </section>
            <aside>
                <h3>{text("sample")}</h3>
                <Mini type={type} values={values} text={text} />
                <Targets initialId={moduleTarget?.id} key={type} type={type} text={text} disabled={dirty} />
            </aside>
        </div>
        <footer>
            <span role="status">{status ? text(status) : text("pending")+" · "+new Set(changes.map(c=>c.type)).size}</span>
            {status === "defaultsConflict" ? <Button variant="secondary" disabled={busy} onClick={() => submit(true)}>
                {text("reload")}
            </Button> : <Button variant="secondary" disabled={!dirty || busy}
                onClick={() => { setDraft(base); setStatus(""); }}>{text("discardButton")}</Button>}
            <Button loading={busy} disabled={!dirty || busy} onClick={() => submit()}><Check size={16} />{text("apply")}</Button>
        </footer>
    </div>;
}

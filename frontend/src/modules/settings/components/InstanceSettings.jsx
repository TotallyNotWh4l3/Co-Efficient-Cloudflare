import { useState } from "react";
import { RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { instanceDiff, namesFor } from "../../../../../shared/modules/instanceBatch.mjs";
import { editLayer, resolveSettings } from "../../../../../shared/modules/moduleSettings.mjs";
import { schemaFor } from "../../../../../shared/modules/moduleSchema.mjs";
import { getModuleDefinition } from "../../../shared/modules/moduleRegistry";
import { canWrite } from "../../../shared/utils/roles";
import { useAuth } from "../../auth/useAuth";
import { useDashboard } from "../../dashboard/useDashboard";
import { layoutService, renderRect } from "../../dashboard/layoutService";
import { useSettings } from "../useSettings";
import { useLocation } from "../../locations/useLocation";
import useTransit from "../../transit/useTransit";
import Button from "../../../common/ui/Button";
import Dialog from "../../../common/ui/Dialog";
import Select from "../../../common/ui/Select";
import Switch from "../../../common/ui/Switch";
import TextInput from "../../../common/ui/TextInput";
import NumberInput from "../../../common/ui/NumberInput";
import RadioGroup from "../../../common/ui/RadioGroup";
import ModuleMini from "../../../common/Mini/ModuleMini";
import { instanceText } from "./instanceLabels";
import "./instance-settings.css";

function visible(key, values, type) {
    switch (key) {
        case "showHeader": return !["clock","weather"].includes(type);
        case "mode": return type !== "todaySchedule";
        case "orientation": case "lineColor": return values.mode === "line";
        case "directionId": case "departureCount": return values.mode === "board";
        case "viewMode": return values.mode !== "upcoming";
        case "daysBefore": return values.mode !== "upcoming" && values.viewMode === "relative";
        case "weekOrientation": return values.mode === "week";
        case "horizonDays": return values.mode === "upcoming";
        case "paginationInterval": case "pauseOnHover": return values.autoPagination;
        default: return true;
    }
}

function WeatherFields(props) {
    const { locationOptions,loading } = useLocation();
    return <Fields {...props} sources={{locationId:locationOptions}} loading={loading} />;
}

function TransitFields(props) {
    const { instance,layout } = props.layers;
    const stopId = Object.hasOwn(instance,"stopId") ? instance.stopId : layout.stopId;
    const query = useTransit(null);
    const stops = query.stops.map(s => ({id:s.id,label:s.name}));
    const directions = query.stops.find(s => String(s.id) === String(stopId))?.directions ?? [];
    return <Fields {...props} sources={{stopId:stops,directionId:directions}} loading={query.isLoading} />;
}

export function Fields({ scope="instance",type,layers,change,text,sources={},loading=false }) {
    const authorize = (_,key,id,values) => {
        if (key === "directionId") {
            const stop = Object.hasOwn(layers.instance,"stopId") ? layers.instance.stopId : layers.layout.stopId;
            if (String(values.stopId) !== String(stop)) return false;
        }
        return sources[key]?.some(o => String(o.id) === String(id));
    };
    const {values,issues} = resolveSettings(type,layers,{authorize,through:scope});
    function write(key,action) {
        let next = editLayer(type,layers,scope,key,action,authorize);
        if (key === "stopId") {
            delete next.directionId;
            if (Object.hasOwn(next,"stopId") && next.stopId !== layers.layout.stopId && layers.layout.directionId != null)
                next.directionId = null;
        }
        change(next);
    }
    function control(key,rule) {
        const value = values[key], label = text(key);
        const set = v => write(key,{op:"set",value:v});
        if (rule.kind === "boolean") return <Switch label={label} checked={value} onCheckedChange={set} />;
        if (rule.kind === "choice") {
            const options = rule.options.map(id => ({id,label:text(id === "none" ? "noEffect" :
                id === "activity" && values.mode === "upcoming" ? "focus" : id)}));
            if (key === "design" || key === "background")
                return <RadioGroup label={label} size="sm" value={value} options={options} onValueChange={set} />;
            return <div>{label}<Select label={label} value={value} options={options} onValueChange={set} /></div>;
        }
        if (rule.kind === "integer") {
            const max = key === "daysBefore" ? (values.mode === "week" ? 6 : 29) : rule.max;
            return <label>{label}<NumberInput min={rule.min} max={max} value={Math.min(max,value)} onValueChange={set} /></label>;
        }
        if (rule.kind === "source") {
            const items = sources[key] ?? [];
            const missing = issues.some(i => i.key === key && i.reason === "unavailable");
            return <div>{label}<Select label={label} disabled={loading} value={missing ? "__missing" : value ?? ""}
                options={[{id:"",label:text("none")},...(missing ? [{id:"__missing",label:text("unavailable"),disabled:true}] : []),...items]}
                onValueChange={id => set(items.find(o => String(o.id) === id)?.id ?? null)} /></div>;
        }
        return <label>{label}<TextInput type={rule.kind === "time" ? "time" : "text"} value={value}
            maxLength={256} onChange={e => { if (rule.kind !== "time" || e.target.value) set(e.target.value); }} /></label>;
    }
    return Object.entries(schemaFor(type)).map(([key,rule]) => {
        if ((key === "showHeader" && scope === "instance") || !rule.scopes.includes(scope) || !visible(key,values,type)) return null;
        const own = namesFor(type,key).some(k => Object.hasOwn(layers[scope],k));
        const label = text("restore")+" · "+text(key);
        return <div className="mi-field" key={key}>
            {control(key,rule)}
            <button type="button" title={label} aria-label={label} disabled={!own}
                style={{visibility:own ? "visible" : "hidden"}} onClick={() => write(key,{op:"remove"})}>
                <RotateCcw size={15} />
            </button>
        </div>;
    });
}

export function customizable(m) {
    return Boolean(m.settingsLayers && !m.settingsLayers.readOnly && schemaFor(m.type) && m.type !== "placeholder");
}

function Draft({ onFull,initialId,dashboard, networkId, text, close, personal, refresh }) {
    // Freeze the editing baseline so a background refresh cannot silently rebase a draft.
    const [base] = useState(dashboard);
    const modules = base.modules.filter(customizable);
    const [id,select] = useState(modules.find(m => m.id === initialId)?.id ?? modules[0].id);
    const [drafts,setDrafts] = useState(new Map());
    const [busy,setBusy] = useState(false);
    const [error,setError] = useState("");
    const target = modules.find(m => m.id === id);
    const draft = drafts.get(id);
    const layers = { ...target.settingsLayers, personal:personal?.[target.type],
        instance:draft?.instance ?? target.settingsLayers.instance };
    const options = modules.map(m => {
        const index = modules.filter(x => x.type === m.type).indexOf(m)+1;
        return {id:m.id,label:text(m.type)+" "+String(index).padStart(2,"0")+(m.settings.title ? " · "+m.settings.title : "")};
    });
    const edits = [];
    for (const m of modules) {
        const d = drafts.get(m.id);
        if (!d) continue;
        const operations = instanceDiff(m.type,d.clear ? {} : m.settingsLayers.instance,d.instance);
        if (d.clear && Object.keys(m.settingsLayers.instance).length) operations.unshift({op:"clear"});
        if (operations.length) edits.push({moduleId:m.id,type:m.type,operations});
    }
    const change = (instance,clear=draft?.clear) => {
        setError("");
        setDrafts(prev => new Map(prev).set(id,{instance,clear}));
    };
    const cancel = () => { if (!busy && (!edits.length || window.confirm(text("discard")))) close(); };
    async function save() {
        if (busy || !edits.length) return;
        if (base.version !== dashboard.version) { setError("conflict"); return; }
        setBusy(true);
        setError("");
        try {
            const result = await layoutService.applyInstances(base.id,{networkId,version:base.version,edits});
            refresh(result.updated);
            close();
        } catch (e) {
            const status = e.response?.status;
            setError(status === 409 ? "conflict" : status === 403 || status === 404 ? "blocked" : "failed");
        } finally { setBusy(false); }
    }
    const Form = target.type === "weather" ? WeatherFields : target.type === "transit" ? TransitFields : Fields;
    const values = resolveSettings(target.type,layers).values;
    const {canvas,layout} = base;
    const scale = Math.min(340/target.rect.width,180/target.rect.height,1);
    return <Dialog className="mi-dialog" busy={busy} title={text(onFull ? "quick" : "open")} onClose={cancel}>
        <div className="mi-body" inert={busy ? true : undefined}>
            <aside>
                <p>{text("hint")}</p>
                {onFull ? <strong>{options.find(o => o.id === id).label}</strong> : <>
                <Select label={text("target")} value={id} options={options} onValueChange={select} />
                <div className="mi-map" style={{aspectRatio:canvas.width+"/"+canvas.height,width:"min(100%, "+(25*canvas.width/canvas.height)+"dvh)",height:"auto"}}>
                    {base.modules.map(m => {
                        const rect = renderRect(m.rect,canvas,layout.gap,layout.padding);
                        const Icon = getModuleDefinition(m.type)?.Icon;
                        const option = options.find(o => o.id === m.id);
                        return <button key={m.id} aria-pressed={m.id===id} type="button" disabled={!option}
                            title={option?.label ?? m.type} aria-label={option?.label ?? m.type}
                            data-changed={edits.some(e => e.moduleId===m.id) || undefined}
                            onClick={() => select(m.id)} style={{left:100*rect.x/canvas.width+"%",top:100*rect.y/canvas.height+"%",
                                width:100*rect.width/canvas.width+"%",height:100*rect.height/canvas.height+"%"}}>
                            {Icon && <Icon size={20} />}
                        </button>;
                    })}
                </div>
                </>}
                <div className="mi-mini" style={{width:target.rect.width*scale,height:target.rect.height*scale}}>
                    <ModuleMini type={target.type} width={target.rect.width*scale} height={target.rect.height*scale}
                        settings={values} Icon={getModuleDefinition(target.type)?.Icon} />
                </div>
                <Button variant="secondary" disabled={!Object.keys(layers.instance).length} onClick={() => change({},true)}>
                    {text("clear")}
                </Button>
            </aside>
            <section key={id}><Form type={target.type} layers={layers} change={change} text={text} /></section>
        </div>
        {error && <p role="alert" className="mi-error">{text(error)}</p>}
        <footer><span role="status">{text("pending")} · {edits.length}</span>
            {onFull && <Button variant="secondary" disabled={busy} onClick={() => {
                if (!edits.length || window.confirm(text("discard"))) {
                    close();
                    onFull({type:target.type,id});
                }
            }}>{text("allModules")}</Button>}
            <Button variant="secondary" disabled={busy} onClick={cancel} aria-label={text("discard")}><X size={16} /></Button>
            <Button loading={busy} disabled={busy || !edits.length} onClick={save}>{text("apply")}</Button>
        </footer>
    </Dialog>;
}

export default function InstanceSettings({ layoutId,initialId,onDismiss,onFull,label,disabled=false }) {
    const { user } = useAuth();
    const { dashboard,setDashboard } = useDashboard();
    const { settings } = useSettings();
    const text = instanceText(settings?.preferences?.language === "ja");
    const [open,setOpen] = useState(null);
    const scope = JSON.stringify([user?.id,user?.networkId,layoutId,user?.role]);
    if (!user?.id || !canWrite(user) || dashboard.id !== layoutId || !dashboard.canvas ||
        !dashboard.modules.some(m => customizable(m) && (!onFull || m.id === initialId))) return null;
    function refresh(updated) {
        setDashboard(prev => {
            if (prev.id !== layoutId || prev.version !== dashboard.version) return prev;
            return { ...prev,modules:prev.modules.map(m => {
                const row = updated.find(item => item.moduleId === m.id);
                if (!row) return m;
                return { ...m,settingsLayers:{...m.settingsLayers,instance:row.instance},
                    settings:{...m.settingsLayers.layout,...row.instance} };
            }) };
        });
    }
    if (onFull) return <Draft key={JSON.stringify([scope,initialId])} initialId={initialId}
        dashboard={dashboard} networkId={user.networkId} text={text} personal={settings?.moduleDefaults}
        close={onDismiss} onFull={onFull} refresh={refresh} />;
    return <>
        <Button variant="secondary" disabled={disabled} onClick={() => setOpen(scope)}><SlidersHorizontal size={16} />{label ?? text("open")}</Button>
        {open === scope && <Draft initialId={initialId} key={scope} dashboard={dashboard} networkId={user.networkId} text={text}
            personal={settings?.moduleDefaults} close={() => setOpen(null)} refresh={refresh} />}
    </>;
}

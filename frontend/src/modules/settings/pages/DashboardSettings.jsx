import { supportsLayout } from "../../../../../shared/modules/moduleMigration.mjs";
import { useSettings } from "../useSettings";
import InstanceSettings from "../components/InstanceSettings";
import { layoutErrorText } from "../../dashboard/editor/layoutLocalization";
import "./dashboard-settings.css";
import { LayoutGrid, Pencil, Trash2, Check, Plus, Lock, Network, Layers } from "lucide-react";
import { useEffect, useState } from "react";
import { useDashboard } from "../../dashboard/useDashboard";
import { useLanguage } from "../useLanguage";
import { useAuth } from "../../auth/useAuth";
import { layoutService, renderRect } from "../../dashboard/layoutService";
import Settings from "../components/SettingsComponents";
import Switch from "../../../common/ui/Switch";
import RadioGroup from "../../../common/ui/RadioGroup";
import TextInput from "../../../common/ui/TextInput";
import Slider from "../../../common/ui/Slider";
import Button from "../../../common/ui/Button";
import { ErrorState, LoadingState } from "../../../common/ui/StateMessage";

function LayoutPreview({ data, gap = data?.gap ?? 16, padding = data?.padding ?? 16, className = "", label }) {
    if (!data?.canvas) return null;
    return <svg viewBox={`0 0 ${data.canvas.width} ${data.canvas.height}`} className={className} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
        {data.modules.map(module => <rect key={module.id} {...renderRect(module.rect, data.canvas, gap, padding)} />)}
    </svg>;
}

export default function DashboardSettings({ onEditLayout, selectedLayoutId }) {
    const language = useLanguage();
    const t = language.settings.layoutResources;
    const editor = language.layoutEditor;
    const { user } = useAuth();
    const { reload } = useDashboard();
    const [library,setLibrary] = useState(null);
    const [selected,setSelected] = useState(null);
    const [name,setName] = useState("");
    const [blank,setBlank] = useState(false);
    const [scope,setScope] = useState("private");
    const [creating,setCreating] = useState(false);
    const [renaming,setRenaming] = useState(false);
    const [renameValue,setRenameValue] = useState("");
    const [operation, setOperation] = useState(null);
    const busy = operation !== null;
    const [error,setError] = useState("");
    const [appearance,setAppearance] = useState(null);
    const shared = ["manager","moderator","admin"].includes(user?.role);
    useEffect(() => { let live = true; layoutService.list().then(data => { if(live) { setLibrary(data); setSelected(data.layouts.some(item=>item.id===selectedLayoutId) ? selectedLayoutId : data.activeId); } }).catch(e => {if(live)setError(layoutErrorText(e,"loadFailed"));}); return () => { live=false; }; }, [selectedLayoutId]);
    const resource = library?.layouts.find(item => item.id === selected);
    const data = resource?.data;
    const { settings } = useSettings();
    const ja = settings?.preferences?.language === "ja";
    const supported = supportsLayout(data);
    const displayName = item => item?.scope === "preset" && item.id === `default-${item.device}` ? editor.presetNames[item.device] ?? item.name : item?.name;
    const style = appearance ?? {gap:resource?.presentation?.gap ?? data?.gap ?? 16,padding:resource?.presentation?.padding ?? data?.padding ?? 16};
    const run = async (action, fn) => { setOperation(action);setError("");try { await fn(); } catch(e) {setError(layoutErrorText(e,"operationFailed"));} finally {setOperation(null);} };
    const apply = () => run("apply", async () => {
        await layoutService.apply(resource.id, style);
        await reload?.({silent:true});
        const next = await layoutService.list();setLibrary(next);setAppearance(null);
    });
    const rename = () => run("rename", async () => {
        await layoutService.save(resource.id,{name:renameValue.trim(),version:resource.version,data:resource.data});
        setLibrary(await layoutService.list());setRenaming(false);await reload?.({silent:true});
    });
    const sharedWarning = () => resource?.scope !== "network" || window.confirm(ja
        ? "共有レイアウトです。保存した変更は利用者全員に反映されます。続けますか？"
        : "This is a shared layout. Saved changes affect everyone using it. Continue?");
    const remove = () => {
        if (!sharedWarning() || !window.confirm(t.deleteConfirm.replace("{name}",resource.name))) return;
        return run("delete", async()=>{await layoutService.remove(resource.id);const next=await layoutService.list();setLibrary(next);setSelected(next.activeId);setAppearance(null);setRenaming(false);await reload?.({silent:true});});
    };
    return (
        <div className="dashboard-settings phase7-layout-settings">
            <Settings.Title Icon={LayoutGrid}>{t.title}</Settings.Title>
            <Settings.Divider mod="thick" />
            {error && <ErrorState title={editor[error] ?? editor.operationFailed} />}
            {!library && !error && <LoadingState label={t.loading} />}
            {library && <>
                <Settings.Section className="phase7-layout-section">
                    {[["preset", t.presets, Layers], ["network", t.networkLayouts, Network], ["private", t.privateLayouts, Lock]].map(([key, label, Icon]) => {
                        const items = library.layouts.filter(item => item.scope === key);
                        if (!items.length) return null;
                        return <div className="phase7-layout-group" key={key}>
                            <h3><Icon size={16} aria-hidden="true" />{label}</h3>
                            <div className="phase7-layout-list">
                                {items.map(item => <Button key={item.id} type="button" variant="secondary" className="phase7-layout-card" aria-pressed={selected === item.id} disabled={busy} onClick={() => { setSelected(item.id); setAppearance(null); setRenaming(false); }}>
                                    <LayoutPreview data={item.data} gap={item.presentation?.gap ?? item.data.gap} padding={item.presentation?.padding ?? item.data.padding} className="phase7-layout-thumbnail" />
                                    <span className="phase7-layout-card-name">{displayName(item)}</span>
                                    <span className="phase7-layout-card-state">{library.activeId === item.id && <><Check size={14} aria-hidden="true" />{t.active}</>}{selected === item.id && library.activeId !== item.id && t.selected}</span>
                                </Button>)}
                            </div>
                        </div>;
                    })}
                    <div className="phase7-layout-actionbar">
                        <div className="phase7-layout-actions">
                            <Button variant="secondary" disabled={!supported || !resource?.editable || busy} onClick={() => onEditLayout(resource)}><Pencil size={16} />{t.edit}</Button>
                            <Button disabled={busy} onClick={() => { setCreating(!creating); setRenaming(false); setName(""); setBlank(false); setScope("private"); }}><Plus size={16} />{t.create}</Button>
                        </div>
                        {supported && resource?.editable && <div className="phase7-layout-actions">
                            <Button variant="secondary" disabled={busy} onClick={() => { setRenameValue(resource.name); setRenaming(!renaming); setCreating(false); }}><Pencil size={16} />{t.rename}</Button>
                            <Button variant="danger" disabled={busy} onClick={remove}><Trash2 size={16} />{t.delete}</Button>
                        </div>}
                    </div>
                    {supported && renaming && <div className="phase7-layout-create">
                        <Settings.SectionTitle>{t.rename}</Settings.SectionTitle>
                        <TextInput value={renameValue} aria-label={t.name} maxLength={100} size="md" onValueChange={setRenameValue} />
                        <div className="phase7-layout-actions phase7-layout-end"><Button variant="secondary" onClick={() => setRenaming(false)}>{t.cancel}</Button><Button loading={operation === "rename"} disabled={busy || !renameValue.trim()} onClick={() => { if (sharedWarning()) rename(); }}>{t.rename}</Button></div>
                    </div>}
                    {creating && <div className="phase7-layout-create">
                        <Settings.SectionTitle>{t.create}</Settings.SectionTitle>
                        <TextInput aria-label={t.name} placeholder={t.name} value={name} size="md" onValueChange={setName} maxLength={100} />
                        <div className="phase7-layout-base"><span className={blank ? "phase7-layout-base-disabled" : ""}>{t.basedOn}: <strong>{displayName(resource) ?? t.none}</strong></span><Switch label={t.blank} checked={blank} onCheckedChange={setBlank} /></div>
                        {shared && <RadioGroup disabled={busy} label={t.visibility} value={scope} onValueChange={setScope} options={[{ id: "private", label: t.private }, { id: "network", label: t.network }]} />}
                        <div className="phase7-layout-actions phase7-layout-end"><Button variant="secondary" onClick={() => setCreating(false)}>{t.cancel}</Button><Button disabled={busy || !name.trim() || (!blank && (!resource || !supported))} onClick={() => onEditLayout({ baseId: blank ? undefined : resource?.id, name: name.trim(), scope, device: "desktop", data: blank ? { schemaVersion: 2, canvas: { width: 1920, height: 1080 }, gridSize: 24, gap: 16, padding: 16, modules: [] } : { ...data, ...style, schemaVersion: 2, modules: structuredClone(data.modules) } })}>{t.createEdit}</Button></div>
                    </div>}
                </Settings.Section>
                {data && !supported && <p role="status">{ja
                    ? "このレイアウトは未対応の形式です。編集や適用には新しいバージョンが必要です。"
                    : "This layout uses an unsupported format. Update the app to edit or apply it."}</p>}
                {data && supported && <Settings.Section className="phase7-layout-section">
                    <Settings.SectionTitle>{t.preview}</Settings.SectionTitle>
                    {selected === library.activeId && <InstanceSettings layoutId={selected} />}
                    <div className="phase7-preview-layout">
                        <div className="phase7-preview-frame"><LayoutPreview data={data} gap={style.gap} padding={style.padding} className="phase7-preview" label={editor.previewLabel} /></div>
                        <div className="phase7-preview-controls">
                            {[["gap", t.spacing], ["padding", t.padding]].map(([key, label]) => <div className="phase7-preview-control" key={key}><div><span>{label}</span><output>{style[key]} px</output></div><Slider label={label} min={0} max={200} value={style[key]} disabled={busy} onValueChange={value => setAppearance({ ...style, [key]: value })} /></div>)}
                        </div>
                    </div>
                </Settings.Section>}
                <div className="phase7-layout-actions phase7-layout-apply"><span>{selected !== library.activeId || appearance ? t.pendingApply : t.applied}</span><Button size="md" loading={operation === "apply"} disabled={!supported || !resource || busy || (selected === library.activeId && !appearance)} onClick={apply}>{t.apply}</Button></div>
            </>}
        </div>
    );
}


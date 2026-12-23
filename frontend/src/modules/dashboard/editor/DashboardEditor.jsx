import { gridStyle, logicalDelta } from "../renderRect.mjs";
import { layoutOverrides, restoreLayout } from "../../../../../shared/modules/layoutOverrides.mjs";
import { instanceText } from "../../settings/components/instanceLabels";
import Dialog from "../../../common/ui/Dialog";
import Button from "../../../common/ui/Button";
import { canWrite } from "../../../shared/utils/roles";
import { supportsLayout } from "../../../../../shared/modules/moduleMigration.mjs";
import { authoredModules, privateCopy } from "./layoutActions.mjs";
import { getModuleDefinition } from "../../../shared/modules/moduleRegistry";
import { useLanguage } from "../../settings/useLanguage";
import { layoutErrorText } from "./layoutLocalization";
import { Suspense, useEffect, useRef, useState } from "react";
import { Grid3X3, Magnet, MousePointer2, Minus, Plus, Maximize, Layers, LayoutGrid, X, Trash2, Undo2, Redo2, Copy, Hand, PanelRightClose, PanelRightOpen, GripVertical } from "lucide-react";
import { CANVAS, GRID_SIZES, fitScale } from "./geometry";
import "./dashboard-editor.css";
import { translateGroup, duplicateGroup, intersects } from "./groupGeometry";
import { useAuth } from "../../auth/useAuth";
import { draftKey, readDraft, writeDraft } from "./draftStorage";
import { resourceDashboard, layoutService, renderRect } from "../layoutService";
import { useDashboard } from "../useDashboard";
import { useSettings } from "../../settings/useSettings";
import { previewModules, findFreeRect, validRect, gestureRect } from "./moduleGeometry";
import { MODULE_LIBRARY, moduleInfo, moduleLabel, StaticModule } from "./moduleLibrary";

export default function DashboardEditor({ onClose, resource }) {
    const { settings } = useSettings();
    const { user } = useAuth();
    const { reload } = useDashboard();
    const [latest,setLatest] = useState(null);
    if (!resource) return null;
    const source = latest ?? resource;
    return <EditorSession key={JSON.stringify([user?.id,user?.networkId,source.id,source.version,Boolean(latest)])} onReload={setLatest} resource={source} dashboard={resourceDashboard(source)} settings={settings} user={user} onClose={onClose} reload={reload} />;
}

function EditorSession({ onReload,dashboard, settings, user, onClose, resource, reload }) {
    const t = useLanguage().layoutEditor;
    const canvas = dashboard.canvas ?? CANVAS;
    const [persisted, setPersisted] = useState(resource.id ? resource : null);
    const [saving, setSaving] = useState(false);
    const [conflict,setConflict] = useState(false);
    const [copyName,setCopyName] = useState("");
    const [failure,setFailure] = useState("");
    const ja = settings?.preferences?.language === "ja";
    const draftId = resource.id ?? JSON.stringify(["new",resource.name,resource.scope,resource.baseId ?? null]);
    const initialSource = JSON.stringify([resource.version ?? null,resource.data]);
    const initialKey = draftKey(user,{id:draftId});
    const [initial] = useState(() => {
        const draft = readDraft({getItem:key=>window.localStorage.getItem(key)},initialKey,initialSource,previewModules(dashboard));
        return {...draft,modules:authoredModules(draft.modules,{
            copy: !resource.id && !!resource.baseId && !draft.saved, checkpoint:draft.saved,
        })};
    });
    const [modules, setModules] = useState(initial.modules);
    const recoveryKey = draftKey(user,{id:persisted?.id ?? draftId});
    const recoverySource = JSON.stringify([persisted?.version ?? null,persisted?.data ?? resource.data]);
    const clearRecovery = () => { try { if(recoveryKey) window.localStorage.removeItem(recoveryKey); if(initialKey) window.localStorage.removeItem(initialKey); } catch { /* local storage may be disabled */ } };
    const [ids, setIds] = useState([]);
    const selectedId = ids.length === 1 ? ids[0] : null;
    const select = (id, shift) => setIds(old => shift ? old.includes(id) ? old.filter(x=>x!==id) : [...old,id] : [id]);
    const [past,setPast] = useState([]), [future,setFuture] = useState([]);
    const current = useRef(modules); current.current = modules;
    const [grid, setGrid] = useState(initial.grid ?? resource.data.gridSize ?? 24);
    const [baseline, setBaseline] = useState(() => JSON.stringify([authoredModules(previewModules(dashboard)),resource.data.gridSize ?? 24]));
    const [saved, setSaved] = useState(false);
    const clipboard = useRef([]);
    const [marquee,setMarquee] = useState(null);
    const [feedback,setFeedback] = useState(null);
    const [pan,setPan] = useState(false);
    const space = useRef(false);
    const record = before => {setPast(p=>[...p.slice(-99),before]);setFuture([]);};
    const apply = (next, selection=ids) => {if (saving) return;record(current.current);current.current=next;setModules(next);setIds(selection);};
    const undo = () => {if(saving || !past.length || gesture.current)return;const next=past.at(-1);setFuture(f=>[current.current,...f]);setPast(p=>p.slice(0,-1));current.current=next;setModules(next);setIds([]);};
    const redo = () => {if(saving || !future.length || gesture.current)return;const next=future[0];const before=current.current;setPast(p=>[...p,before]);setFuture(f=>f.slice(1));current.current=next;setModules(next);setIds([]);};
    const [query, setQuery] = useState("");
    const [notice, setNotice] = useState(initial.saved ? "recovered" : initial.notice);
    const dirty = !persisted || JSON.stringify([modules,grid]) !== baseline;
    const selected = modules.find(module => module.id === selectedId);
    const stale = false;
    const close = () => { if (!saving && !gesture.current && (!dirty || window.confirm(t.discard))) { clearRecovery(); onClose(persisted?.id ?? resource.baseId); } };
    const buildPayload = snapshot => ({ name: resource.name, scope: resource.scope, device: resource.device ?? "desktop", data: { ...resource.data, canvas, gridSize: grid, schemaVersion: 2, modules: authoredModules(snapshot) } });
    async function recover(copy) {
        if (saving || (!copy && !window.confirm(t.discard))) return;
        setSaving(true);
        setFailure("");
        try {
            const {layouts} = await layoutService.list();
            const latest = layouts.find(item => item.id === persisted.id);
            if (!latest || !canWrite(user) || !supportsLayout(latest.data) || (!copy && !latest.editable)) {
                setFailure(ja ? "この操作は利用できません。" : "This action is no longer available.");
                return;
            }
            if (copy) {
                const result = await layoutService.create(privateCopy(buildPayload(current.current),copyName));
                clearRecovery();
                onClose(result.id);
            } else {
                clearRecovery();
                onReload(latest);
            }
        } catch (error) {
            setFailure(t[layoutErrorText(error,"saveFailed")] ?? t.saveFailed);
        } finally { setSaving(false); }
    }
    const save = async (exit = false) => {
        if (gesture.current || saving) return;
        if (!dirty) { if (exit) { clearRecovery(); onClose(persisted?.id); } return; }
        if (resource.scope === "network" && !window.confirm(ja
            ? "この変更は共有レイアウトを使う全員に反映されます。保存しますか？"
            : "Save these changes for everyone using this shared layout?")) return;
        setSaving(true);
        const snapshot = structuredClone(current.current);
        try {
            const payload = buildPayload(snapshot);
            const result = persisted ? await layoutService.save(persisted.id, { ...payload, version: persisted.version }) : await layoutService.create(payload);
            clearRecovery(); setPersisted(result); setBaseline(JSON.stringify([snapshot,grid])); setSaved(true); setNotice("savedNotice");
            await reload?.({ silent: true });
            if (exit) onClose(result.id);
        } catch (error) {
            const message = layoutErrorText(error,"saveFailed");
            setNotice(message);
            if (persisted && message === "conflict") {
                setFailure("");
                setCopyName(resource.name.slice(0,90) + (ja ? " のコピー" : " (copy)"));
                setConflict(true);
            }
        }
        finally { setSaving(false); }
    };
    useEffect(() => {
        if (!dirty) return;
        const warn = e => { e.preventDefault(); e.returnValue = ''; };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);
    const viewport = useRef(null);
    const [size, setSize] = useState({ width: 0, height: 0 });
    const [visible, setVisible] = useState(true);
    const [snap, setSnap] = useState(true);
    const [zoom, setZoom] = useState(null);
    const [panel, setPanel] = useState("modules");
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [sidebarWidth, setSidebarWidth] = useState(320);
    const sidebarDrag = useRef(null);
    const clampSidebar = value => Math.max(240, Math.min(560, value));
    const startSidebar = event => {
        if (event.button !== 0 || gesture.current) return;
        event.preventDefault();
        sidebarDrag.current = { x: event.clientX, width: event.currentTarget.nextElementSibling.getBoundingClientRect().width };
        event.currentTarget.setPointerCapture(event.pointerId);
    };
    const moveSidebar = event => {
        if (sidebarDrag.current) setSidebarWidth(clampSidebar(sidebarDrag.current.width + sidebarDrag.current.x - event.clientX));
    };
    const finishSidebar = () => { sidebarDrag.current = null; };
    const add = item => {
        const width = Math.ceil(item.width / grid) * grid;
        const height = Math.ceil(item.height / grid) * grid;
        const rect = findFreeRect(modules, width, height, grid, canvas);
        if (!rect) { setNotice("noSpace"); return; }
        const id = crypto.randomUUID();
        apply([...modules, { id, type: item.type, settings: {}, rect }], [id]);
        setNotice("");
    };
    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
        observer.observe(viewport.current);
        return () => observer.disconnect();
    }, []);
    const fit = Math.max(0, fitScale(size.width - 48, size.height - 48, canvas));
    const scale = zoom ?? fit;
    const changeZoom = (factor) => setZoom(Math.max(0.05, Math.min(4, (scale || 1) * factor)));
    useEffect(()=>{const node=viewport.current;const wheel=e=>{if(e.ctrlKey){e.preventDefault();changeZoom(e.deltaY<0?1.1:1/1.1);}};node.addEventListener('wheel',wheel,{passive:false});return()=>node.removeEventListener('wheel',wheel);},[scale]);
    const gesture = useRef(null);
    const [activeGesture, setActiveGesture] = useState(false);
    useEffect(() => {
        if (!dirty || saving || activeGesture || !recoveryKey) return;
        const timer = setTimeout(() => { try { writeDraft(window.localStorage,recoveryKey,recoverySource,modules,grid); } catch { /* draft remains in memory */ } }, 250);
        return () => clearTimeout(timer);
    }, [dirty,saving,activeGesture,recoveryKey,recoverySource,modules,grid]);
    const commitRect = (id, rect) => {
        if (!validRect(rect, modules, id, canvas)) { setNotice("invalidRect"); return false; }
        apply(modules.map(m=>m.id===id?{...m,rect}:m));setNotice("");return true;
    };
    const start = (event,module,direction) => {
        if (saving || event.button!==0 || !scale || gesture.current) return;
        event.stopPropagation();event.preventDefault();
        if(event.shiftKey && !event.altKey && direction==='move'){select(module.id,true);return;}
        const group=ids.includes(module.id)?ids:[module.id];setIds(group);
        event.currentTarget.closest(".le-canvas").setPointerCapture(event.pointerId);
        gesture.current={kind:'module',before:current.current,ids:group,id:module.id,rect:module.rect,direction,x:event.clientX,y:event.clientY,scale,pointerId:event.pointerId,alt:event.altKey&&direction==='move',lockedAxis:null,lastX:event.clientX,lastY:event.clientY};
        setActiveGesture(true);
    };
    const move = event => {
        event.stopPropagation();
        const g=gesture.current;if(!g||g.pointerId!==event.pointerId)return;
        let dx=(event.clientX-g.x)/g.scale,dy=(event.clientY-g.y)/g.scale;
        if(g.kind==='pan'){viewport.current.scrollLeft=g.left-(event.clientX-g.x);viewport.current.scrollTop=g.top-(event.clientY-g.y);return;}
        if(g.kind==='marquee'){setMarquee({x:Math.min(g.origin.x,g.origin.x+dx),y:Math.min(g.origin.y,g.origin.y+dy),width:Math.abs(dx),height:Math.abs(dy)});return;}
        ({dx,dy} = logicalDelta(dx,dy,canvas,dashboard.layout));
        g.lastX=event.clientX;g.lastY=event.clientY;
        if(g.direction==='move' && !g.alt){
            if(!event.altKey) g.lockedAxis=null;
            else if(!g.lockedAxis && (dx || dy)) g.lockedAxis=Math.abs(dx)>=Math.abs(dy)?"x":"y";
            if(g.lockedAxis==="x")dy=0;
            if(g.lockedAxis==="y")dx=0;
        }
        let next, candidates;
        const rawDx=dx, rawDy=dy;
        if(g.direction==='move'){
            const r=gestureRect(g.rect,'move',dx,dy,grid,snap);dx=r.x-g.rect.x;dy=r.y-g.rect.y;
            candidates=g.before.filter(m=>g.ids.includes(m.id)).map(m=>({...m,rect:{...m.rect,x:m.rect.x+dx,y:m.rect.y+dy}}));
            if(g.alt){
                g.copies??=g.before.filter(m=>g.ids.includes(m.id)).map(m=>({...structuredClone(m),id:crypto.randomUUID()}));
                const copies=g.copies.map(m=>({...m,rect:{...m.rect,x:m.rect.x+dx,y:m.rect.y+dy}}));
                next=[...g.before,...copies];
                g.pending=(dx||dy)&&copies.every(m=>validRect(m.rect,next,m.id,canvas))?next:null;
                g.copyIds=copies.map(m=>m.id);
                const ghosts=candidates.map(m=>({...m,rect:{...m.rect,x:m.rect.x-dx+rawDx,y:m.rect.y-dy+rawDy}}));
                setFeedback({modules:ghosts,valid:!!g.pending,duplicate:true});
                setNotice(g.pending?"releaseDuplicate":"invalidPlacement");
                return;
            }
            next=translateGroup(g.before,g.ids,dx,dy,canvas);
        }else{
            const rect=gestureRect(g.rect,g.direction,dx,dy,grid,snap);
            candidates=g.before.filter(m=>m.id===g.id).map(m=>({...m,rect}));
            next=validRect(rect,g.before,g.id,canvas)?g.before.map(m=>m.id===g.id?{...m,rect}:m):null;
        }
        setFeedback({modules:next?[]:candidates,valid:!!next,axis:g.lockedAxis,origin:g.rect});
        if(next){current.current=next;setModules(next);setNotice("");}else setNotice("invalidPlacement");
    };
    const refreshModifier = altKey => {
        const g=gesture.current;
        if(!g || g.kind!=='module' || g.direction!=='move' || g.alt)return;
        move({pointerId:g.pointerId,clientX:g.lastX,clientY:g.lastY,altKey,stopPropagation(){}});
    };
    const finish = (event,cancel=false) => {
        event.stopPropagation?.();
        const g=gesture.current;if(!g||g.pointerId!==event.pointerId)return;
        gesture.current=null;setActiveGesture(false);setNotice("");setFeedback(null);
        if(g.kind==='marquee'){if(!cancel&&marquee)setIds([...new Set([...(g.shift?g.ids:[]),...modules.filter(m=>intersects(renderRect(m.rect,canvas,dashboard.layout.gap,dashboard.layout.padding),marquee)).map(m=>m.id)])]);setMarquee(null);return;}
        if(g.kind==='pan')return;
        if(g.alt){if(!cancel&&g.pending)apply(g.pending,g.copyIds);return;}
        if(cancel){current.current=g.before;setModules(g.before);setIds(g.ids);}else if(JSON.stringify(current.current)!==JSON.stringify(g.before))record(g.before);
    };
    const remove = () => {if(ids.length&&!gesture.current)apply(modules.filter(m=>!ids.includes(m.id)),[]);};
    const duplicate = (source=modules.filter(m=>ids.includes(m.id))) => {if(gesture.current)return;const result=duplicateGroup(modules,source,grid,canvas);if(result)apply(result.modules,result.ids);else setNotice("noCopies");};
    const backgroundStart = e => {if(saving||e.button!==0||gesture.current||!scale)return;if(e.target!==e.currentTarget)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);const bounds=e.currentTarget.getBoundingClientRect();gesture.current={kind:pan||space.current?'pan':'marquee',x:e.clientX,y:e.clientY,scale,pointerId:e.pointerId,left:viewport.current.scrollLeft,top:viewport.current.scrollTop,origin:{x:(e.clientX-bounds.left)/scale,y:(e.clientY-bounds.top)/scale},shift:e.shiftKey,ids};if(!pan&&!space.current&&!e.shiftKey)setIds([]);setActiveGesture(true);};
    useEffect(()=>{if(conflict)return;const key=e=>{if(e.key==='Alt'){e.preventDefault();if(!e.repeat)refreshModifier(true);return;}if(e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;if(k===' '){space.current=true;e.preventDefault();return;}if(k==='escape'){if(gesture.current)finish({pointerId:gesture.current.pointerId},true);else setIds([]);return;}if(gesture.current || saving)return;let handled=true;if(ctrl&&k==='s')save();else if(ctrl&&k==='z')e.shiftKey?redo():undo();else if(ctrl&&k==='y')redo();else if(ctrl&&k==='a')setIds(modules.map(m=>m.id));else if(ctrl&&k==='d')duplicate();else if(ctrl&&(k==='c'||k==='x')){clipboard.current=structuredClone(modules.filter(m=>ids.includes(m.id)));if(k==='x')remove();}else if(ctrl&&k==='v')duplicate(clipboard.current);else if(k==='delete')remove();else if(k==='f')setZoom(null);else if(k==='v')setPan(false);else if(k.startsWith('arrow')&&ids.length){const step=(snap?grid:1)*(e.shiftKey?5:1);const next=translateGroup(modules,ids,k==='arrowleft'?-step:k==='arrowright'?step:0,k==='arrowup'?-step:k==='arrowdown'?step:0,canvas);if(next)apply(next);}else handled=false;if(handled)e.preventDefault();};const up=e=>{if(e.key===' ')space.current=false;if(e.key==='Alt'){e.preventDefault();refreshModifier(false);}};const blur=()=>{space.current=false;};window.addEventListener('keydown',key);window.addEventListener('keyup',up);window.addEventListener('blur',blur);return()=>{window.removeEventListener('keydown',key);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);};});
    return (
        <>
        {conflict && <Dialog title={ja ? "レイアウトが変更されました" : "Layout changed elsewhere"}
            busy={saving} onClose={() => { if (!saving) setConflict(false); }}>
            <div className="le-draft-settings">
                <p role="alert">{failure || (ja ? "下書きは保持されています。再読み込みすると変更は破棄されます。" :
                    "Your draft is still here. Reloading discards your unsaved changes.")}</p>
                <label>{ja ? "コピー名" : "Private copy name"}
                    <input disabled={saving} maxLength={100} value={copyName} onChange={e => setCopyName(e.target.value)} />
                </label>
                <Button disabled={saving || !copyName.trim()} onClick={() => recover(true)}>
                    {ja ? "非公開コピーを保存" : "Save private copy"}</Button>
                <Button variant="secondary" disabled={saving} onClick={() => recover(false)}>
                    {ja ? "最新版を再読み込み" : "Reload latest"}</Button>
                <Button variant="secondary" disabled={saving} onClick={() => setConflict(false)}>
                    {ja ? "編集を続ける" : "Keep editing"}</Button>
            </div>
        </Dialog>}
        <section inert={conflict || saving ? true : undefined} className="layout-editor" aria-label={t.editorLabel}>
            <header className="le-header"><strong>{t.title}</strong><span className="le-muted">{stale ? t.stale : dirty ? t.dirty : saved ? t.saved : t.notSaved}</span><div className="le-spacer"/><button disabled={activeGesture || saving} onClick={close}><X size={16}/> {t.cancel}</button><button disabled={!dirty || activeGesture || stale || saving} onClick={()=>save()} title={t.saveTitle}>{t.save}</button><button disabled={activeGesture || stale || saving} onClick={()=>save(true)} title={t.saveExitTitle}>{t.saveExit}</button></header>
            <nav className="le-toolbar" aria-label={t.tools}>
                <button aria-pressed={!pan} onClick={()=>setPan(false)} title={t.selectTip} aria-label={t.select}><MousePointer2 size={17}/></button>
                <button aria-pressed={pan} onClick={()=>setPan(!pan)} title={t.panTip} aria-label={t.pan}><Hand size={17}/></button><button disabled={!past.length||activeGesture} onClick={undo} title={t.undoTip} aria-label={t.undo}><Undo2 size={17}/></button><button disabled={!future.length||activeGesture} onClick={redo} title={t.redoTip} aria-label={t.redo}><Redo2 size={17}/></button><button disabled={!ids.length||activeGesture} onClick={()=>duplicate()} title={t.duplicateTip} aria-label={t.duplicate}><Copy size={17}/></button><button aria-pressed={visible} onClick={() => setVisible(!visible)} title={t.showGrid}><Grid3X3 size={17}/> {t.grid}</button>
                <label>{t.size} <select value={grid} onChange={e => setGrid(Number(e.target.value))}>{GRID_SIZES.map(n => <option key={n} value={n}>{n} px</option>)}</select></label>
                <button aria-pressed={snap} onClick={() => setSnap(!snap)} title={t.snapTip} aria-label={t.snapTip}><Magnet size={17}/><span className="le-compact-label">{t.snap}</span></button>
                <button disabled={!ids.length || activeGesture} onClick={remove} title={t.deleteTip} aria-label={t.deleteSelected}><Trash2 size={16}/><span className="le-compact-label">{t.delete}</span></button><div className="le-spacer"/><span>{canvas.width} × {canvas.height}</span>
                <button onClick={() => changeZoom(1/1.25)} aria-label={t.zoomOut}><Minus size={16}/></button><span>{Math.round(scale*100)}%</span><button onClick={() => changeZoom(1.25)} aria-label={t.zoomIn}><Plus size={16}/></button><button onClick={() => setZoom(null)}><Maximize size={16}/> {t.fit}</button><button onClick={() => setZoom(1)} title={t.actualSize}>100%</button>
                <button className="le-sidebar-toggle" aria-label={sidebarOpen ? t.hideSidebar : t.showSidebar} aria-expanded={sidebarOpen} aria-controls="le-sidebar" disabled={activeGesture} title={sidebarOpen ? t.hideSidebar : t.showSidebar} onClick={() => setSidebarOpen(open => !open)}>{sidebarOpen ? <PanelRightClose size={17}/> : <PanelRightOpen size={17}/>}</button>
            </nav>
            <div className="le-body">
                <div className="le-viewport" ref={viewport}><div className="le-stage" style={{width: canvas.width*scale, height: canvas.height*scale}}><div className={`le-canvas ${visible ? "le-grid" : ""} ${activeGesture ? "le-gesturing" : ""}`} style={{width: canvas.width,height: canvas.height,transform:`scale(${scale})`, ...gridStyle(grid,canvas,dashboard.layout)}} onPointerDown={backgroundStart} onPointerMove={move} onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)}>
                    {modules.map(module => <StaticModule key={module.id} module={module} canvas={canvas} gap={dashboard.layout.gap} padding={dashboard.layout.padding} selected={ids.includes(module.id)} handles={ids.length===1} onSelect={select} onStart={start} onMove={move} onFinish={finish} scale={scale} />)}
                {feedback?.axis && <div className={`le-axis le-axis-${feedback.axis}`} style={feedback.axis==='x'?{top:feedback.origin.y}:{left:feedback.origin.x}}/>}
                {feedback?.modules.map(m => {
                    const r = renderRect(m.rect,canvas,dashboard.layout.gap,dashboard.layout.padding);
                    return <div key={m.id} aria-hidden="true"
                        className={`le-ghost ${feedback.valid ? "le-ghost-valid" : "le-ghost-invalid"}`}
                        style={{left:r.x,top:r.y,width:r.width,height:r.height}}>{moduleLabel(m,t)}</div>;
                })}
                {marquee && <div className="le-marquee" style={{left:marquee.x,top:marquee.y,width:marquee.width,height:marquee.height}}/>}</div></div></div>
                {sidebarOpen && <div className="le-sidebar-resizer" role="separator" aria-label={t.sidebarWidth} aria-orientation="vertical" aria-valuemin={240} aria-valuemax={560} aria-valuenow={sidebarWidth} tabIndex={0} onPointerDown={startSidebar} onPointerMove={moveSidebar} onPointerUp={finishSidebar} onPointerCancel={finishSidebar} onLostPointerCapture={finishSidebar} onDoubleClick={() => setSidebarWidth(320)} onKeyDown={event => {
                    if (activeGesture || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                    event.preventDefault(); event.stopPropagation();
                    setSidebarWidth(width => clampSidebar(event.key === "Home" ? 240 : event.key === "End" ? 560 : width + (event.key === "ArrowLeft" ? 16 : -16)));
                }}><GripVertical size={14}/></div>}
                <aside id="le-sidebar" className="le-sidebar" hidden={!sidebarOpen} style={{width: sidebarWidth}}><div className="le-tabs"><button aria-pressed={panel === "modules"} onClick={() => setPanel("modules")}><LayoutGrid size={16}/> {t.modules}</button><button aria-pressed={panel === "layers"} onClick={() => setPanel("layers")}><Layers size={16}/> {t.layers}</button></div><div className="le-panel">
                    {panel === "modules" ? <>
                        <input className="le-search" type="search" placeholder={t.search} aria-label={t.search} value={query} onChange={event => setQuery(event.target.value)} />
                        <div className="le-library">{MODULE_LIBRARY.filter(item => [item.name,t.moduleNames[item.type]].some(name=>name?.toLowerCase().includes(query.trim().toLowerCase()))).map(item => <button key={item.type} onClick={() => add(item)}><item.Icon size={19}/><span>{t.moduleNames[item.type] ?? item.name}</span><Plus size={15}/></button>)}</div>
                    </> : <div className="le-library">{modules.length === 0 && <p className="le-muted">{t.empty}</p>}{modules.map(module => { const { Icon } = moduleInfo(module.type); return <button key={module.id} aria-pressed={ids.includes(module.id)} onClick={e => select(module.id,e.shiftKey)}><Icon size={18}/><span>{moduleLabel(module,t)}</span></button>; })}</div>}
                    
                </div><div className="le-inspector"><strong>{t.properties}</strong>{ids.length>1 ? <p className="le-selection-count">{t.selectedCount.replace("{count}",ids.length)}</p> : selected ? <><p>{moduleLabel(selected,t)}</p><dl className="le-properties">{Object.entries(selected.rect).map(([key,value]) => <div key={key}><dt>{t.geometry[key] ?? key}</dt><dd><GeometryField key={`${selected.id}-${key}`} value={value} label={t.geometry[key] ?? key} disabled={activeGesture} onCommit={next=>commitRect(selected.id,{...selected.rect,[key]:next})}/></dd></div>)}</dl><DraftSettings key={selected.id} module={selected} disabled={saving || activeGesture} onCommit={next=>apply(current.current.map(m=>m.id===selected.id?{...m,settings:next}:m))}/><p className="le-muted">{Number((selected.rect.width/grid).toFixed(2))} × {Number((selected.rect.height/grid).toFixed(2))} {t.cells}</p></> : <><p>{t.canvas}: {canvas.width} × {canvas.height} px</p><p>{t.grid}: {grid} px</p><p>{t.snap}: {snap ? t.on : t.off}</p></>}</div></aside>
            </div>
            <footer className="le-status">{notice && <span role="status">{t[notice] ?? t.saveFailed} · </span>}{canvas.width} × {canvas.height} {t.logicalPx} · {Math.floor(canvas.width/grid)} × {Math.floor(canvas.height/grid)} {t.cells} · {t.moduleCount.replace("{count}",modules.length)} · {ids.length>1 ? t.selectionCount.replace("{count}",ids.length) : selected ? moduleLabel(selected,t) : t.noSelection} · {t.previewOnly}</footer>
        </section>
        </>
    );
}

function GeometryField({value,label,disabled,onCommit}) {
    const t = useLanguage().layoutEditor;
    const [draft,setDraft]=useState(String(value));
    useEffect(()=>setDraft(String(value)),[value]);
    return <input className="le-geometry-input" aria-label={t.inPixels.replace("{label}",label)} type="number" step="1" disabled={disabled} value={draft} onChange={e=>setDraft(e.target.value)} onBlur={()=>{const next=Number(draft); if(!draft.trim() || !Number.isInteger(next) || (next!==value && !onCommit(next))) setDraft(String(value));}} onKeyDown={e=>{if(e.key==='Enter') e.currentTarget.blur();}}/>;
}

function DraftSettings({module,disabled,onCommit}) {
    const t = useLanguage().layoutEditor;
    const { settings:preferences } = useSettings();
    const ja = preferences?.preferences?.language === "ja";
    const text = instanceText(ja);
    const settings = module.settings ?? {};
    const {keys,legacy,invalid} = layoutOverrides(module.type,settings);
    const reset = fields => onCommit(restoreLayout(module.type,settings,fields));
    const Inspector = getModuleDefinition(module.type)?.Inspector;
    function rename(title) {
        const next = {...settings};
        if (title) next.title = title;
        else delete next.title;
        onCommit(next);
    }
    return <div className="le-draft-settings">
        {keys.length > 0 && <details onKeyDown={e => e.stopPropagation()}>
            <summary>{ja ? "レイアウトの個別設定" : "Layout overrides"} ({keys.length})</summary>
            {legacy.length > 0 && <p>{ja ? "旧形式の設定は編集するまで保持されます。" :
                "Legacy settings are preserved until edited."}</p>}
            {keys.map(key => <div key={key}>
                <button type="button" disabled={disabled} onClick={() => reset([key])}>
                    {text("restore")} · {text(key)}
                </button>
                {invalid.includes(key) && <span>{ja ? " 無効な値" : " Invalid value"}</span>}
                {legacy.includes(key) && <span>{ja ? " 旧形式" : " Legacy"}</span>}
            </div>)}
            <button type="button" disabled={disabled} onClick={() => {
                if (window.confirm(ja ? "このモジュールのレイアウト設定をすべて解除しますか？" :
                    "Clear all layout overrides for this module, including its title?")) reset(keys);
            }}>{ja ? "すべて解除" : "Clear layout overrides"}</button>
        </details>}
        <label>{t.moduleTitle}<input className="le-geometry-input" value={settings.title ?? ""}
            disabled={disabled} onChange={e => rename(e.target.value)}/></label>
        {Inspector && <Suspense fallback={null}>
            <Inspector value={settings} disabled={disabled} onCommit={onCommit} />
        </Suspense>}
    </div>;
}

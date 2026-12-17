import { useEffect, useRef, useState } from "react";
import { Grid3X3, Magnet, MousePointer2, Minus, Plus, Maximize, Layers, LayoutGrid, X, Trash2, Undo2, Redo2, Copy, Hand, PanelRightClose, PanelRightOpen, GripVertical } from "lucide-react";
import { CANVAS, GRID_SIZES, fitScale } from "./geometry";
import "./dashboard-editor.css";
import { translateGroup, duplicateGroup, intersects } from "./groupGeometry";
import { draftKey, sourceVersion, readDraft, writeDraft } from "./draftStorage";
import { useAuth } from "../../auth/useAuth";
import { useDashboard } from "../useDashboard";
import { useSettings } from "../../settings/useSettings";
import { previewModules, findFreeRect, validRect, gestureRect } from "./moduleGeometry";
import { MODULE_LIBRARY, moduleInfo, moduleLabel, StaticModule } from "./moduleLibrary";

export default function DashboardEditor({ onClose }) {
    const { dashboard, loading } = useDashboard();
    const { user } = useAuth();
    const { settings } = useSettings();
    if (loading) return <section className="layout-editor"><p>Loading dashboard…</p><button onClick={onClose}>Cancel</button></section>;
    return <EditorSession key={draftKey(user,dashboard)} storageKey={draftKey(user,dashboard)} dashboard={dashboard} settings={settings} onClose={onClose} />;
}

function EditorSession({ dashboard, settings, onClose, storageKey }) {
    const [source] = useState(() => sourceVersion(dashboard));
    const [initial] = useState(() => readDraft({getItem: key => window.localStorage.getItem(key)}, storageKey, source, previewModules(dashboard)));
    const [modules, setModules] = useState(initial.modules);
    const [ids, setIds] = useState([]);
    const selectedId = ids.length === 1 ? ids[0] : null;
    const select = (id, shift) => setIds(old => shift ? old.includes(id) ? old.filter(x=>x!==id) : [...old,id] : [id]);
    const [past,setPast] = useState([]), [future,setFuture] = useState([]);
    const current = useRef(modules); current.current = modules;
    const [baseline, setBaseline] = useState(() => JSON.stringify(modules));
    const [saved, setSaved] = useState(initial.saved);
    const clipboard = useRef([]);
    const [marquee,setMarquee] = useState(null);
    const [feedback,setFeedback] = useState(null);
    const [pan,setPan] = useState(false);
    const space = useRef(false);
    const record = before => {setPast(p=>[...p.slice(-99),before]);setFuture([]);};
    const apply = (next, selection=ids) => {record(current.current);current.current=next;setModules(next);setIds(selection);};
    const undo = () => {if(!past.length || gesture.current)return;const next=past.at(-1);setFuture(f=>[current.current,...f]);setPast(p=>p.slice(0,-1));current.current=next;setModules(next);setIds([]);};
    const redo = () => {if(!future.length || gesture.current)return;const next=future[0];const before=current.current;setPast(p=>[...p,before]);setFuture(f=>f.slice(1));current.current=next;setModules(next);setIds([]);};
    const [query, setQuery] = useState("");
    const [notice, setNotice] = useState(initial.notice);
    const dirty = JSON.stringify(modules) !== baseline;
    const selected = modules.find(module => module.id === selectedId);
    const stale = sourceVersion(dashboard) !== source;
    const close = () => { if (!gesture.current && (!dirty || window.confirm("Discard changes since the last local checkpoint?"))) onClose(); };
    const save = (exit = false) => {
        if (gesture.current || stale || !storageKey) return;
        try {
            writeDraft(window.localStorage, storageKey, source, current.current);
            setBaseline(JSON.stringify(current.current)); setSaved(true); setNotice("Local checkpoint saved. Live dashboard unchanged.");
            if (exit) onClose();
        } catch { setNotice("Local checkpoint failed. Your changes are still in the editor."); }
    };
    useEffect(() => {
        if (!dirty) return;
        const warn = e => { e.preventDefault(); e.returnValue = ''; };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [dirty]);
    const viewport = useRef(null);
    const [size, setSize] = useState({ width: 0, height: 0 });
    const [grid, setGrid] = useState(24);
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
        const rect = findFreeRect(modules, width, height, grid);
        if (!rect) { setNotice("No free space for this module."); return; }
        const id = crypto.randomUUID();
        apply([...modules, { id, type: item.type, settings: structuredClone(settings?.moduleDefaults?.[item.type] ?? {}), rect }], [id]);
        setNotice("");
    };
    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
        observer.observe(viewport.current);
        return () => observer.disconnect();
    }, []);
    const fit = Math.max(0, fitScale(size.width - 48, size.height - 48));
    const scale = zoom ?? fit;
    const changeZoom = (factor) => setZoom(Math.max(0.05, Math.min(4, (scale || 1) * factor)));
    useEffect(()=>{const node=viewport.current;const wheel=e=>{if(e.ctrlKey){e.preventDefault();changeZoom(e.deltaY<0?1.1:1/1.1);}};node.addEventListener('wheel',wheel,{passive:false});return()=>node.removeEventListener('wheel',wheel);},[scale]);
    const gesture = useRef(null);
    const [activeGesture, setActiveGesture] = useState(false);
    const commitRect = (id, rect) => {
        if (!validRect(rect, modules, id)) { setNotice("Invalid placement: overlap, bounds or minimum size."); return false; }
        apply(modules.map(m=>m.id===id?{...m,rect}:m));setNotice("");return true;
    };
    const start = (event,module,direction) => {
        if (event.button!==0 || !scale || gesture.current) return;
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
                g.pending=(dx||dy)&&copies.every(m=>validRect(m.rect,next,m.id))?next:null;
                g.copyIds=copies.map(m=>m.id);
                const ghosts=candidates.map(m=>({...m,rect:{...m.rect,x:m.rect.x-dx+rawDx,y:m.rect.y-dy+rawDy}}));
                setFeedback({modules:ghosts,valid:!!g.pending,duplicate:true});
                setNotice(g.pending?"Release to duplicate":"Invalid placement");
                return;
            }
            next=translateGroup(g.before,g.ids,dx,dy);
        }else{
            const rect=gestureRect(g.rect,g.direction,dx,dy,grid,snap);
            candidates=g.before.filter(m=>m.id===g.id).map(m=>({...m,rect}));
            next=validRect(rect,g.before,g.id)?g.before.map(m=>m.id===g.id?{...m,rect}:m):null;
        }
        setFeedback({modules:next?[]:candidates,valid:!!next,axis:g.lockedAxis,origin:g.rect});
        if(next){current.current=next;setModules(next);setNotice("");}else setNotice("Invalid placement");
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
        if(g.kind==='marquee'){if(!cancel&&marquee)setIds([...new Set([...(g.shift?g.ids:[]),...modules.filter(m=>intersects(m.rect,marquee)).map(m=>m.id)])]);setMarquee(null);return;}
        if(g.kind==='pan')return;
        if(g.alt){if(!cancel&&g.pending)apply(g.pending,g.copyIds);return;}
        if(cancel){current.current=g.before;setModules(g.before);setIds(g.ids);}else if(JSON.stringify(current.current)!==JSON.stringify(g.before))record(g.before);
    };
    const remove = () => {if(ids.length&&!gesture.current)apply(modules.filter(m=>!ids.includes(m.id)),[]);};
    const duplicate = (source=modules.filter(m=>ids.includes(m.id))) => {if(gesture.current)return;const result=duplicateGroup(modules,source,grid);if(result)apply(result.modules,result.ids);else setNotice("No free space for copies.");};
    const backgroundStart = e => {if(e.button!==0||gesture.current||!scale)return;if(e.target!==e.currentTarget)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);const bounds=e.currentTarget.getBoundingClientRect();gesture.current={kind:pan||space.current?'pan':'marquee',x:e.clientX,y:e.clientY,scale,pointerId:e.pointerId,left:viewport.current.scrollLeft,top:viewport.current.scrollTop,origin:{x:(e.clientX-bounds.left)/scale,y:(e.clientY-bounds.top)/scale},shift:e.shiftKey,ids};if(!pan&&!space.current&&!e.shiftKey)setIds([]);setActiveGesture(true);};
    useEffect(()=>{const key=e=>{if(e.key==='Alt'){e.preventDefault();if(!e.repeat)refreshModifier(true);return;}if(e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;if(k===' '){space.current=true;e.preventDefault();return;}if(k==='escape'){if(gesture.current)finish({pointerId:gesture.current.pointerId},true);else setIds([]);return;}if(gesture.current)return;let handled=true;if(ctrl&&k==='z')e.shiftKey?redo():undo();else if(ctrl&&k==='y')redo();else if(ctrl&&k==='a')setIds(modules.map(m=>m.id));else if(ctrl&&k==='d')duplicate();else if(ctrl&&(k==='c'||k==='x')){clipboard.current=structuredClone(modules.filter(m=>ids.includes(m.id)));if(k==='x')remove();}else if(ctrl&&k==='v')duplicate(clipboard.current);else if(k==='delete')remove();else if(k==='f')setZoom(null);else if(k==='v')setPan(false);else if(k.startsWith('arrow')&&ids.length){const step=(snap?grid:1)*(e.shiftKey?5:1);const next=translateGroup(modules,ids,k==='arrowleft'?-step:k==='arrowright'?step:0,k==='arrowup'?-step:k==='arrowdown'?step:0);if(next)apply(next);}else handled=false;if(handled)e.preventDefault();};const up=e=>{if(e.key===' ')space.current=false;if(e.key==='Alt'){e.preventDefault();refreshModifier(false);}};const blur=()=>{space.current=false;};window.addEventListener('keydown',key);window.addEventListener('keyup',up);window.addEventListener('blur',blur);return()=>{window.removeEventListener('keydown',key);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);};});
    return (
        <section className="layout-editor" aria-label="Dashboard layout editor">
            <header className="le-header"><strong>Layout Editor</strong><span className="le-muted">{stale ? "Server dashboard changed · Save blocked" : dirty ? "Unsaved preview changes" : saved ? "Local checkpoint saved" : "Module preview · Not saved"}</span><div className="le-spacer"/><button disabled={activeGesture} onClick={close}><X size={16}/> Cancel</button><button disabled={!dirty || activeGesture || stale || !storageKey} onClick={()=>save()} title="Save local checkpoint only">Save</button><button disabled={!dirty || activeGesture || stale || !storageKey} onClick={()=>save(true)} title="Save local checkpoint and close">Save &amp; exit</button></header>
            <nav className="le-toolbar" aria-label="Editor tools">
                <button aria-pressed={!pan} onClick={()=>setPan(false)} title="Select (V)" aria-label="Select tool"><MousePointer2 size={17}/></button>
                <button aria-pressed={pan} onClick={()=>setPan(!pan)} title="Pan (Space to temporarily pan)" aria-label="Pan tool"><Hand size={17}/></button><button disabled={!past.length||activeGesture} onClick={undo} title="Undo (Ctrl+Z)" aria-label="Undo"><Undo2 size={17}/></button><button disabled={!future.length||activeGesture} onClick={redo} title="Redo (Ctrl+Shift+Z)" aria-label="Redo"><Redo2 size={17}/></button><button disabled={!ids.length||activeGesture} onClick={()=>duplicate()} title="Duplicate (Ctrl+D)" aria-label="Duplicate"><Copy size={17}/></button><button aria-pressed={visible} onClick={() => setVisible(!visible)} title="Show grid"><Grid3X3 size={17}/> Grid</button>
                <label>Size <select value={grid} onChange={e => setGrid(Number(e.target.value))}>{GRID_SIZES.map(n => <option key={n} value={n}>{n} px</option>)}</select></label>
                <button aria-pressed={snap} onClick={() => setSnap(!snap)} title="Snap to grid" aria-label="Snap to grid"><Magnet size={17}/><span className="le-compact-label">Snap</span></button>
                <button disabled={!ids.length || activeGesture} onClick={remove} title="Delete (Delete)" aria-label="Delete selected modules"><Trash2 size={16}/><span className="le-compact-label">Delete</span></button><div className="le-spacer"/><span>1920 × 1080</span>
                <button onClick={() => changeZoom(1/1.25)} aria-label="Zoom out"><Minus size={16}/></button><span>{Math.round(scale*100)}%</span><button onClick={() => changeZoom(1.25)} aria-label="Zoom in"><Plus size={16}/></button><button onClick={() => setZoom(null)}><Maximize size={16}/> Fit</button><button onClick={() => setZoom(1)} title="Actual size">100%</button>
                <button className="le-sidebar-toggle" aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"} aria-expanded={sidebarOpen} aria-controls="le-sidebar" disabled={activeGesture} title={sidebarOpen ? "Hide sidebar" : "Show sidebar"} onClick={() => setSidebarOpen(open => !open)}>{sidebarOpen ? <PanelRightClose size={17}/> : <PanelRightOpen size={17}/>}</button>
            </nav>
            <div className="le-body">
                <div className="le-viewport" ref={viewport}><div className="le-stage" style={{width: CANVAS.width*scale, height: CANVAS.height*scale}}><div className={`le-canvas ${visible ? "le-grid" : ""} ${activeGesture ? "le-gesturing" : ""}`} style={{width: CANVAS.width,height: CANVAS.height,transform:`scale(${scale})`, "--le-grid":`${grid}px`}} onPointerDown={backgroundStart} onPointerMove={move} onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)}>
                    {modules.map(module => <StaticModule key={module.id} module={module} selected={ids.includes(module.id)} handles={ids.length===1} onSelect={select} onStart={start} onMove={move} onFinish={finish} scale={scale} />)}
                {feedback?.axis && <div className={`le-axis le-axis-${feedback.axis}`} style={feedback.axis==='x'?{top:feedback.origin.y}:{left:feedback.origin.x}}/>}
                {feedback?.modules.map(m=><div key={m.id} aria-hidden="true" className={`le-ghost ${feedback.valid?'le-ghost-valid':'le-ghost-invalid'}`} style={{left:m.rect.x,top:m.rect.y,width:Math.max(0,m.rect.width),height:Math.max(0,m.rect.height)}}>{moduleLabel(m)}</div>)}
                {marquee && <div className="le-marquee" style={{left:marquee.x,top:marquee.y,width:marquee.width,height:marquee.height}}/>}</div></div></div>
                {sidebarOpen && <div className="le-sidebar-resizer" role="separator" aria-label="Sidebar width" aria-orientation="vertical" aria-valuemin={240} aria-valuemax={560} aria-valuenow={sidebarWidth} tabIndex={0} onPointerDown={startSidebar} onPointerMove={moveSidebar} onPointerUp={finishSidebar} onPointerCancel={finishSidebar} onLostPointerCapture={finishSidebar} onDoubleClick={() => setSidebarWidth(320)} onKeyDown={event => {
                    if (activeGesture || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                    event.preventDefault(); event.stopPropagation();
                    setSidebarWidth(width => clampSidebar(event.key === "Home" ? 240 : event.key === "End" ? 560 : width + (event.key === "ArrowLeft" ? 16 : -16)));
                }}><GripVertical size={14}/></div>}
                <aside id="le-sidebar" className="le-sidebar" hidden={!sidebarOpen} style={{width: sidebarWidth}}><div className="le-tabs"><button aria-pressed={panel === "modules"} onClick={() => setPanel("modules")}><LayoutGrid size={16}/> Modules</button><button aria-pressed={panel === "layers"} onClick={() => setPanel("layers")}><Layers size={16}/> Layers</button></div><div className="le-panel">
                    {panel === "modules" ? <>
                        <input className="le-search" type="search" placeholder="Search modules" aria-label="Search modules" value={query} onChange={event => setQuery(event.target.value)} />
                        <div className="le-library">{MODULE_LIBRARY.filter(item => item.name.toLowerCase().includes(query.trim().toLowerCase())).map(item => <button key={item.type} onClick={() => add(item)}><item.Icon size={19}/><span>{item.name}</span><Plus size={15}/></button>)}</div>
                    </> : <div className="le-library">{modules.length === 0 && <p className="le-muted">No modules yet.</p>}{modules.map(module => { const { Icon } = moduleInfo(module.type); return <button key={module.id} aria-pressed={ids.includes(module.id)} onClick={e => select(module.id,e.shiftKey)}><Icon size={18}/><span>{moduleLabel(module)}</span></button>; })}</div>}
                    
                </div><div className="le-inspector"><strong>Properties</strong>{ids.length>1 ? <p className="le-selection-count">{ids.length} modules selected</p> : selected ? <><p>{moduleLabel(selected)}</p><dl className="le-properties">{Object.entries(selected.rect).map(([key,value]) => <div key={key}><dt>{key}</dt><dd><GeometryField key={`${selected.id}-${key}`} value={value} label={key} disabled={activeGesture} onCommit={next=>commitRect(selected.id,{...selected.rect,[key]:next})}/></dd></div>)}</dl><p className="le-muted">{Number((selected.rect.width/grid).toFixed(2))} × {Number((selected.rect.height/grid).toFixed(2))} cells</p></> : <><p>Canvas: 1920 × 1080 px</p><p>Grid: {grid} px</p><p>Snap: {snap ? "On" : "Off"}</p></>}</div></aside>
            </div>
            <footer className="le-status">{notice && <span role="status">{notice} · </span>}1920 × 1080 logical px · {Math.floor(1920/grid)} × {Math.floor(1080/grid)} cells · {modules.length} modules · {ids.length>1 ? `${ids.length} selected` : selected ? moduleLabel(selected) : "No selection"} · Preview only</footer>
        </section>
    );
}

function GeometryField({value,label,disabled,onCommit}) {
    const [draft,setDraft]=useState(String(value));
    useEffect(()=>setDraft(String(value)),[value]);
    return <input className="le-geometry-input" aria-label={label+" in pixels"} type="number" step="1" disabled={disabled} value={draft} onChange={e=>setDraft(e.target.value)} onBlur={()=>{const next=Number(draft); if(!draft.trim() || !Number.isInteger(next) || (next!==value && !onCommit(next))) setDraft(String(value));}} onKeyDown={e=>{if(e.key==='Enter') e.currentTarget.blur();}}/>;
}

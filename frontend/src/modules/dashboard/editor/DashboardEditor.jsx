import { useEffect, useRef, useState } from "react";
import { Grid3X3, Magnet, MousePointer2, Minus, Plus, Maximize, Layers, LayoutGrid, X, Trash2 } from "lucide-react";
import { CANVAS, GRID_SIZES, fitScale } from "./geometry";
import "./dashboard-editor.css";
import { useDashboard } from "../useDashboard";
import { useSettings } from "../../settings/useSettings";
import { previewModules, findFreeRect, validRect, gestureRect } from "./moduleGeometry";
import { MODULE_LIBRARY, moduleInfo, moduleLabel, StaticModule } from "./moduleLibrary";

export default function DashboardEditor({ onClose }) {
    const { dashboard, loading } = useDashboard();
    const { settings } = useSettings();
    if (loading) return <section className="layout-editor"><p>Loading dashboard…</p><button onClick={onClose}>Cancel</button></section>;
    return <EditorSession dashboard={dashboard} settings={settings} onClose={onClose} />;
}

function EditorSession({ dashboard, settings, onClose }) {
    const [modules, setModules] = useState(() => previewModules(dashboard));
    const [selectedId, setSelectedId] = useState(null);
    const [query, setQuery] = useState("");
    const [notice, setNotice] = useState("");
    const [dirty, setDirty] = useState(false);
    const selected = modules.find(module => module.id === selectedId);
    const close = () => { if (!dirty || window.confirm("Discard unsaved preview changes?")) onClose(); };
    const viewport = useRef(null);
    const [size, setSize] = useState({ width: 0, height: 0 });
    const [grid, setGrid] = useState(24);
    const [visible, setVisible] = useState(true);
    const [snap, setSnap] = useState(true);
    const [zoom, setZoom] = useState(null);
    const [panel, setPanel] = useState("modules");
    const add = item => {
        const width = Math.ceil(item.width / grid) * grid;
        const height = Math.ceil(item.height / grid) * grid;
        const rect = findFreeRect(modules, width, height, grid);
        if (!rect) { setNotice("No free space for this module."); return; }
        const id = crypto.randomUUID();
        setModules(previous => [...previous, { id, type: item.type, settings: structuredClone(settings?.moduleDefaults?.[item.type] ?? {}), rect }]);
        setSelectedId(id);
        setDirty(true);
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
    const gesture = useRef(null);
    const [activeGesture, setActiveGesture] = useState(false);
    const commitRect = (id, rect) => {
        if (!validRect(rect, modules, id)) { setNotice("Invalid placement: overlap, bounds or minimum size."); return false; }
        setModules(previous => previous.map(m => m.id === id ? {...m, rect} : m));
        setDirty(true); setNotice(""); return true;
    };
    const start = (event, module, direction) => {
        if (event.button !== 0 || !scale || gesture.current) return;
        event.stopPropagation(); event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        setSelectedId(module.id);
        gesture.current = {id:module.id, rect:module.rect, direction, x:event.clientX, y:event.clientY, scale, pointerId:event.pointerId, dirty};
        setActiveGesture(true);
    };
    const move = event => {
        const g = gesture.current;
        if (!g || g.pointerId !== event.pointerId) return;
        const rect = gestureRect(g.rect,g.direction,(event.clientX-g.x)/g.scale,(event.clientY-g.y)/g.scale,grid,snap);
        if (Object.keys(rect).every(k => rect[k] === modules.find(m=>m.id===g.id)?.rect[k])) return;
        commitRect(g.id,rect);
    };
    const finish = (event, cancel = false) => {
        const g = gesture.current;
        if (!g || g.pointerId !== event.pointerId) return;
        if (cancel) { setModules(previous=>previous.map(m=>m.id===g.id?{...m,rect:g.rect}:m)); setDirty(g.dirty); }
        gesture.current=null; setActiveGesture(false); setNotice("");
    };
    const remove = () => {
        if (!selected || activeGesture) return;
        setModules(previous=>previous.filter(m=>m.id!==selectedId)); setSelectedId(null); setDirty(true); setNotice("");
    };
    return (
        <section className="layout-editor" aria-label="Dashboard layout editor">
            <header className="le-header"><strong>Layout Editor</strong><span className="le-muted">{dirty ? "Unsaved preview changes" : "Module preview · Not saved"}</span><div className="le-spacer"/><button onClick={close}><X size={16}/> Cancel</button><button disabled title="Persistence is not implemented">Save</button><button disabled>Save &amp; exit</button></header>
            <nav className="le-toolbar" aria-label="Editor tools">
                <button aria-pressed="true" title="Select"><MousePointer2 size={17}/></button>
                <button aria-pressed={visible} onClick={() => setVisible(!visible)} title="Show grid"><Grid3X3 size={17}/> Grid</button>
                <label>Size <select value={grid} onChange={e => setGrid(Number(e.target.value))}>{GRID_SIZES.map(n => <option key={n} value={n}>{n} px</option>)}</select></label>
                <button aria-pressed={snap} onClick={() => setSnap(!snap)} title="Snap to grid"><Magnet size={17}/> Snap</button>
                <button disabled={!selected || activeGesture} onClick={remove}><Trash2 size={16}/> Delete</button><div className="le-spacer"/><span>1920 × 1080</span>
                <button onClick={() => changeZoom(1/1.25)} aria-label="Zoom out"><Minus size={16}/></button><span>{Math.round(scale*100)}%</span><button onClick={() => changeZoom(1.25)} aria-label="Zoom in"><Plus size={16}/></button><button onClick={() => setZoom(null)}><Maximize size={16}/> Fit</button><button onClick={() => setZoom(1)}>100%</button>
            </nav>
            <div className="le-body">
                <div className="le-viewport" ref={viewport}><div className="le-stage" style={{width: CANVAS.width*scale, height: CANVAS.height*scale}}><div className={`le-canvas ${visible ? "le-grid" : ""}`} style={{width: CANVAS.width,height: CANVAS.height,transform:`scale(${scale})`, "--le-grid":`${grid}px`}} onPointerDown={e => { if(e.target===e.currentTarget) setSelectedId(null); }}>
                    {modules.map(module => <StaticModule key={module.id} module={module} selected={selectedId === module.id} onSelect={setSelectedId} onStart={start} onMove={move} onFinish={finish} scale={scale} />)}
                </div></div></div>
                <aside className="le-sidebar"><div className="le-tabs"><button aria-pressed={panel === "modules"} onClick={() => setPanel("modules")}><LayoutGrid size={16}/> Modules</button><button aria-pressed={panel === "layers"} onClick={() => setPanel("layers")}><Layers size={16}/> Layers</button></div><div className="le-panel">
                    {panel === "modules" ? <>
                        <input className="le-search" type="search" placeholder="Search modules" aria-label="Search modules" value={query} onChange={event => setQuery(event.target.value)} />
                        <div className="le-library">{MODULE_LIBRARY.filter(item => item.name.toLowerCase().includes(query.trim().toLowerCase())).map(item => <button key={item.type} onClick={() => add(item)}><item.Icon size={19}/><span>{item.name}</span><Plus size={15}/></button>)}</div>
                    </> : <div className="le-library">{modules.length === 0 && <p className="le-muted">No modules yet.</p>}{modules.map(module => { const { Icon } = moduleInfo(module.type); return <button key={module.id} aria-pressed={selectedId === module.id} onClick={() => setSelectedId(module.id)}><Icon size={18}/><span>{moduleLabel(module)}</span></button>; })}</div>}
                    
                </div><div className="le-inspector"><strong>Properties</strong>{selected ? <><p>{moduleLabel(selected)}</p><dl className="le-properties">{Object.entries(selected.rect).map(([key,value]) => <div key={key}><dt>{key}</dt><dd><GeometryField key={`${selected.id}-${key}`} value={value} label={key} disabled={activeGesture} onCommit={next=>commitRect(selected.id,{...selected.rect,[key]:next})}/></dd></div>)}</dl><p className="le-muted">{Number((selected.rect.width/grid).toFixed(2))} × {Number((selected.rect.height/grid).toFixed(2))} cells</p></> : <><p>Canvas: 1920 × 1080 px</p><p>Grid: {grid} px</p><p>Snap: {snap ? "On" : "Off"}</p></>}</div></aside>
            </div>
            <footer className="le-status">{notice && <span role="status">{notice} · </span>}1920 × 1080 logical px · {Math.floor(1920/grid)} × {Math.floor(1080/grid)} cells · {modules.length} modules · {selected ? moduleLabel(selected) : "No selection"} · Preview only</footer>
        </section>
    );
}

function GeometryField({value,label,disabled,onCommit}) {
    const [draft,setDraft]=useState(String(value));
    useEffect(()=>setDraft(String(value)),[value]);
    return <input className="le-geometry-input" aria-label={label+" in pixels"} type="number" step="1" disabled={disabled} value={draft} onChange={e=>setDraft(e.target.value)} onBlur={()=>{const next=Number(draft); if(!draft.trim() || !Number.isInteger(next) || (next!==value && !onCommit(next))) setDraft(String(value));}} onKeyDown={e=>{if(e.key==='Enter') e.currentTarget.blur();}}/>;
}

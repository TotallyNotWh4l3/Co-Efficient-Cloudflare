import { useEffect, useRef, useState } from "react";
import { Grid3X3, Magnet, MousePointer2, Minus, Plus, Maximize, Layers, LayoutGrid, X } from "lucide-react";
import { CANVAS, GRID_SIZES, fitScale } from "./geometry";
import "./dashboard-editor.css";

export default function DashboardEditor({ onClose }) {
    const viewport = useRef(null);
    const [size, setSize] = useState({ width: 0, height: 0 });
    const [grid, setGrid] = useState(24);
    const [visible, setVisible] = useState(true);
    const [snap, setSnap] = useState(true);
    const [zoom, setZoom] = useState(null);
    const [panel, setPanel] = useState("modules");
    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
        observer.observe(viewport.current);
        return () => observer.disconnect();
    }, []);
    const fit = Math.max(0, fitScale(size.width - 48, size.height - 48));
    const scale = zoom ?? fit;
    const changeZoom = (factor) => setZoom(Math.max(0.05, Math.min(4, (scale || 1) * factor)));
    return (
        <section className="layout-editor" aria-label="Dashboard layout editor">
            <header className="le-header"><strong>Layout Editor</strong><span className="le-muted">Foundation preview · Not saved</span><div className="le-spacer"/><button onClick={onClose}><X size={16}/> Cancel</button><button disabled title="Persistence is not implemented">Save</button><button disabled>Save &amp; exit</button></header>
            <nav className="le-toolbar" aria-label="Editor tools">
                <button aria-pressed="true" title="Select"><MousePointer2 size={17}/></button>
                <button aria-pressed={visible} onClick={() => setVisible(!visible)} title="Show grid"><Grid3X3 size={17}/> Grid</button>
                <label>Size <select value={grid} onChange={e => setGrid(Number(e.target.value))}>{GRID_SIZES.map(n => <option key={n} value={n}>{n} px</option>)}</select></label>
                <button aria-pressed={snap} onClick={() => setSnap(!snap)} title="Snap preference (editing not implemented)"><Magnet size={17}/> Snap</button>
                <div className="le-spacer"/><span>1920 × 1080</span>
                <button onClick={() => changeZoom(1/1.25)} aria-label="Zoom out"><Minus size={16}/></button><span>{Math.round(scale*100)}%</span><button onClick={() => changeZoom(1.25)} aria-label="Zoom in"><Plus size={16}/></button><button onClick={() => setZoom(null)}><Maximize size={16}/> Fit</button><button onClick={() => setZoom(1)}>100%</button>
            </nav>
            <div className="le-body">
                <div className="le-viewport" ref={viewport}><div className="le-stage" style={{width: CANVAS.width*scale, height: CANVAS.height*scale}}><div className={`le-canvas ${visible ? "le-grid" : ""}`} style={{width: CANVAS.width,height: CANVAS.height,transform:`scale(${scale})`, "--le-grid":`${grid}px`}} /></div></div>
                <aside className="le-sidebar"><div className="le-tabs"><button aria-pressed={panel === "modules"} onClick={() => setPanel("modules")}><LayoutGrid size={16}/> Modules</button><button aria-pressed={panel === "layers"} onClick={() => setPanel("layers")}><Layers size={16}/> Layers</button></div><div className="le-panel le-muted">{panel === "modules" ? "Module library arrives in the next phase." : "No preview modules yet."}</div><div className="le-inspector"><strong>Properties</strong><p>Canvas: 1920 × 1080 px</p><p>Grid: {grid} px</p><p>Snap: {snap ? "On" : "Off"}</p></div></aside>
            </div>
            <footer className="le-status">1920 × 1080 logical px · {Math.floor(1920/grid)} × {Math.floor(1080/grid)} cells · Preview only</footer>
        </section>
    );
}

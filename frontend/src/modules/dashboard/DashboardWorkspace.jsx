// ===================================================
// ファイル名: DashboardWorkspace.jsx
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: ダッシュボードワークスペースコンポーネント
// ===================================================

import { useEffect, useRef, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { useAuth } from "../auth/useAuth";
import { useSettings } from "../settings/useSettings";
import { canWrite } from "../../shared/utils/roles";
import InstanceSettings, { customizable } from "../settings/components/InstanceSettings";
import { instanceText } from "../settings/components/instanceLabels";
import "./quick-settings.css";
import { renderRect } from "./layoutService";
import { useDashboard } from "./useDashboard";
import ModuleRenderer from "../../common/ModuleHost/ModuleRenderer";
import ModuleSettings from "../settings/pages/ModuleSettings";
import "./dashboard-workspace.css";

export default function DashboardWorkspace({ onFullSettings, editing = false }) {
    const {user} = useAuth();
    const { dashboard, selectModule } = useDashboard();
    const columnCount = dashboard.layout.columns;

    if (editing) return <ModuleSettings />;
    if (dashboard.canvas) return <LogicalWorkspace key={JSON.stringify([dashboard.id,user?.id,user?.networkId,user?.role])} onFullSettings={onFullSettings} dashboard={dashboard} selectModule={selectModule} />;

    return (
        <div className="dashboard__workspace-frame">
        <div
            className="dashboard__workspace"
            style={{
                "--cell-size": `${(dashboard.layout.gridSize ?? 1) * 8}px`,
                "--workspace-gap": `${dashboard.layout.gap}px`,
                "--workspace-padding": `${dashboard.layout.padding}px`,
            }}
        >
            {dashboard.modules.map((module) => {
                // cell_index is the module's top-left cell, row-major,
                // 0-based (see Dashboard.js on the backend). Translate it
                // into a 1-based CSS grid-column/row start rather than
                // relying on array order, so a module renders at the exact
                // cell it's assigned to — any cell no module's
                // start+span reaches over is left as an empty grid track,
                // i.e. an invisible placeholder.
                const cellIndex = module.cellIndex ?? 0;
                const colStart = (cellIndex % columnCount) + 1;
                const rowStart = Math.floor(cellIndex / columnCount) + 1;

                return (
                    <div
                        className="dashboard__cell"
                        key={module.id}
                        style={{
                            "--module-col-start": colStart,
                            "--module-row-start": rowStart,
                            "--module-col-span": module.layout?.w ?? 1,
                            "--module-row-span": module.layout?.h ?? 1,
                        }}
                    >
                        <ModuleRenderer module={module} onSelect={selectModule} />
                    </div>
                );
            })}
        </div>
        </div>
    );
}

function LogicalWorkspace({dashboard, selectModule,onFullSettings}) {
    const [quickId,setQuickId] = useState(null);
    const [hiddenQuickId, setHiddenQuickId] = useState(null);
    const {user} = useAuth();
    const {settings} = useSettings();
    const text = instanceText(settings?.preferences?.language === "ja");
    const enabled = user?.id && canWrite(user) && onFullSettings;
    const counts = new Map();
    const frame = useRef(null);
    const [size, setSize] = useState({width:0,height:0});
    const {canvas, modules, layout} = dashboard;
    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => setSize({width:entry.contentRect.width,height:entry.contentRect.height}));
        observer.observe(frame.current);
        return () => observer.disconnect();
    }, []);
    const scale = Math.min(size.width/canvas.width,size.height/canvas.height);
    return <div ref={frame} className="dashboard__workspace-frame dashboard__logical-frame">
        <div className="dashboard__logical-stage" style={{width:canvas.width*scale,height:canvas.height*scale}}
            onPointerMove={hiddenQuickId != null && quickId == null ? () => setHiddenQuickId(null) : undefined}>
            <div className="dashboard__logical-canvas" style={{width:canvas.width,height:canvas.height,transform:`scale(${scale})`}}>
                {modules.map(module => {
                    const r = renderRect(module.rect,canvas,layout.gap,layout.padding);
                    const number = (counts.get(module.type) ?? 0) + 1;
                    counts.set(module.type,number);
                    const label = [text("quick"),text(module.type),String(number).padStart(2,"0"),module.settings?.title].filter(Boolean).join(" ");
                    return <div key={module.id} className="dashboard__cell dashboard__logical-cell"
                        style={{left:r.x,top:r.y,width:r.width,height:r.height}}>
                        <ModuleRenderer module={module} onSelect={selectModule}/>
                        {enabled && customizable(module) && <button type="button" className="dashboard-quick"
                            aria-label={label} title={label} aria-haspopup="dialog"
                            data-hover-hidden={hiddenQuickId === module.id || undefined}
                            onPointerDown={e => e.stopPropagation()}
                            onClick={e => {
                                e.stopPropagation();
                                if (e.detail > 0) {
                                    // Keep the dialog from restoring pointer focus to the launcher.
                                    e.currentTarget.blur();
                                    setHiddenQuickId(module.id);
                                }
                                setQuickId(module.id);
                            }}>
                            <SlidersHorizontal size={16} />
                        </button>}
                    </div>;
                })}
            </div>
        </div>
        {enabled && quickId != null && <InstanceSettings layoutId={dashboard.id} initialId={quickId}
            onDismiss={() => setQuickId(null)} onFull={onFullSettings} />}
    </div>;
}


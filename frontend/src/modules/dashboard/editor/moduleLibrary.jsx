import { useMemo } from "react";
import { useSettings } from "../../settings/useSettings";
import { resolveSettings } from "../../../../../shared/modules/moduleSettings.mjs";
import ModuleMini from "../../../common/Mini/ModuleMini";
import { renderRect } from "../layoutService";
import "./editor-mini.css";
import { useLanguage } from "../../settings/useLanguage";
import { getModuleDefinition, moduleInfo, moduleLabel } from "../../../shared/modules/moduleRegistry";
export { editorModules as MODULE_LIBRARY, moduleInfo, moduleLabel } from "../../../shared/modules/moduleRegistry";

export function StaticModule({ module, canvas, gap, padding, selected, handles, onSelect, onStart, onMove, onFinish, scale }) {
    const t = useLanguage().layoutEditor;
    const { Icon } = moduleInfo(module.type);
    const { settings } = useSettings();
    const personal = settings?.moduleDefaults?.[module.type];
    const previewSettings = useMemo(() => getModuleDefinition(module.type)?.Mini
        ? resolveSettings(module.type, { personal, layout: module.settings }, { through: "layout" }).values
        : module.settings, [module.type, module.settings, personal]);
    const { x, y, width, height } = module.rect;
    const visible = canvas ? renderRect(module.rect, canvas, gap, padding) : module.rect;
    const label = moduleLabel(module, t);
    const dimensions = `${width} × ${height} px`;
    const handlers = direction => ({onPointerDown:e=>onStart(e,module,direction),onPointerMove:onMove,onPointerUp:e=>onFinish(e),onPointerCancel:e=>onFinish(e,true),onLostPointerCapture:e=>onFinish(e,true)});
    return <div className="le-module-wrap" style={{left:x,top:y,width,height,zIndex:selected?2:1}}>
        <span className="le-mini-surface" aria-hidden="true" style={{
            left: visible.x - x, top: visible.y - y, width: visible.width, height: visible.height,
        }}>
            <ModuleMini type={module.type} Icon={Icon} label={label} dimensions={dimensions}
                settings={previewSettings} width={visible.width} height={visible.height} />
        </span>
        <button type="button" className="le-static-module le-mini-target" aria-pressed={selected} aria-label={label} title={`${label} · ${dimensions}`} {...handlers('move')} onClick={e=>{if(e.detail===0)onSelect(module.id,e.shiftKey);}} />
        {selected && handles && ['n','ne','e','se','s','sw','w','nw'].map(direction=><div key={direction} className={`le-handle le-handle-${direction}`} style={{width:10/Math.max(scale,.01),height:10/Math.max(scale,.01)}} {...handlers(direction)} />)}
    </div>;
}

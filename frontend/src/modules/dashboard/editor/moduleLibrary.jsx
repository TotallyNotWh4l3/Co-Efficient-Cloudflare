import { useLanguage } from "../../settings/useLanguage";
import { moduleInfo, moduleLabel } from "../../../shared/modules/moduleRegistry";
export { editorModules as MODULE_LIBRARY, moduleInfo, moduleLabel } from "../../../shared/modules/moduleRegistry";

export function StaticModule({ module, selected, handles, onSelect, onStart, onMove, onFinish, scale }) {
    const t = useLanguage().layoutEditor;
    const { Icon } = moduleInfo(module.type);
    const { x, y, width, height } = module.rect;
    const handlers = direction => ({onPointerDown:e=>onStart(e,module,direction),onPointerMove:onMove,onPointerUp:e=>onFinish(e),onPointerCancel:e=>onFinish(e,true),onLostPointerCapture:e=>onFinish(e,true)});
    return <div className="le-module-wrap" style={{left:x,top:y,width,height,zIndex:selected?2:1}}>
        <button type="button" className="le-static-module" aria-pressed={selected} aria-label={moduleLabel(module,t)} title={`${moduleLabel(module,t)} · ${width} × ${height} px`} {...handlers('move')} onClick={e=>{if(e.detail===0)onSelect(module.id,e.shiftKey);}}>
            <Icon size={32} aria-hidden="true"/><strong>{moduleLabel(module,t)}</strong><span>{width} × {height} px</span>
        </button>
        {selected && handles && ['n','ne','e','se','s','sw','w','nw'].map(direction=><div key={direction} className={`le-handle le-handle-${direction}`} style={{width:10/Math.max(scale,.01),height:10/Math.max(scale,.01)}} {...handlers(direction)} />)}
    </div>;
}

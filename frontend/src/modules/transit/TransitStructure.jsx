import CollapsibleHeader from "../../common/ModuleHost/CollapsibleHeader";
import { Pause } from "lucide-react";
import Tooltip from "../../common/ui/Tooltip";
import "./transit-face.css";

export function TransitShell({ options, title, context, header, children }) {
    const bar = <div className="ct-header">{title}{context}</div>;
    return <div className="ce-transit" data-design={options.design}
        data-orientation={options.vertical ? "vertical" : "horizontal"} data-theme={options.themed || undefined}>
        {header ? <CollapsibleHeader collapsed={header.collapsed} onToggle={header.toggle}>{bar}</CollapsibleHeader> : bar}
        {children}
    </div>;
}

export function TransitGrid({ options, columns, first, children }) {
    const feature = !options.line && options.design === "next" && first;
    return <div className="ct-grid" data-line={options.line || undefined}
        data-feature={feature || undefined} style={{ "--ct-cols": columns }}>{children}</div>;
}

export function Rail({ heading, marker, position, opacity, label, stopped }) {
    const hint = opacity > 0 ? label : undefined;
    return <span className="ct-rail" aria-hidden={label ? undefined : true} data-heading={heading}>
        {[0,1,2,3,4].map(i => <i key={i} data-here={i === 2 || undefined} aria-hidden="true" />)}
        {position != null && <Tooltip label={hint}>
            <span className="ct-vehicle" data-stopped={stopped || undefined} style={{ "--pos": position + "%", opacity }}
                tabIndex={hint ? 0 : undefined} role={hint ? "img" : undefined} aria-label={hint}>
                {marker}
                {stopped && <span className="ct-stop-badge"><Pause size={9} aria-hidden="true" /></span>}
            </span>
        </Tooltip>}
    </span>;
}

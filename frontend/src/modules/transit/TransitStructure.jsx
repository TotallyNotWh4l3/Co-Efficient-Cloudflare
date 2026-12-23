import CollapsibleHeader from "../../common/ModuleHost/CollapsibleHeader";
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

export function Rail({ heading, marker, position, opacity }) {
    return <span className="ct-rail" aria-hidden="true" data-heading={heading}>
        {[0,1,2,3,4].map(i => <i key={i} data-here={i === 2 || undefined} />)}
        {position != null && <span className="ct-vehicle" style={{ "--pos": position + "%", opacity }}>{marker}</span>}
    </span>;
}

import { Suspense, useMemo, useRef } from "react";
import { EmptyState, ErrorState } from "../ui/StateMessage";
import ModuleMini from "../Mini/ModuleMini";
import { resolveModuleLayout } from "../../shared/modules/moduleLayout.mjs";
import useModuleSize from "../../shared/modules/useModuleSize";
import "./module-host.css";

// Observe the actual content slot after any local header, border or footer.
// Existing modules keep their own chrome and fill the original renderer.
export default function ModuleHost({ module, onSelect, header, footer, children,
    size, state = "ready", message, action, retryLabel, onRetry, loadingLabel }) {
    const ref = useRef(null);
    const measured = useModuleSize(ref, !size);
    const { width, height } = size ?? measured;
    const layout = useMemo(() => resolveModuleLayout(module.type, { width, height }, module.settings ?? {}),
        [module.type, module.settings, width, height]);
    const loading = <div className="module-host__feedback" role="status" aria-label={loadingLabel}>
        <ModuleMini type={module.type} width={width} height={height} settings={module.settings} loading />
    </div>;
    const framed = Boolean(header || footer);
    const body = (
        <div ref={ref} className={framed ? "module-host__body" : "module-renderer"}
            data-module-type={module.type} data-density={layout.density} data-shape={layout.shape}
            data-state={state} onClick={!framed && onSelect ? () => onSelect(module.id) : undefined}>
            {state === "loading" ? loading :
                state === "error" ? <ErrorState title={message} retryLabel={retryLabel} onRetry={onRetry} /> :
                state === "empty" || state === "unavailable" ? <EmptyState title={message} action={action} /> :
                <Suspense fallback={loading}>{typeof children === "function" ? children(layout) : children}</Suspense>}
        </div>
    );
    if (!framed) return body;
    return <div className="module-renderer module-host--framed" onClick={onSelect ? () => onSelect(module.id) : undefined}>
        {header}{body}{footer}
    </div>;
}

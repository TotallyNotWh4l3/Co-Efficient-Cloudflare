import { legacyPresentation } from "../../../../shared/modules/legacyPresentation.mjs";
import { useSettings } from "../../modules/settings/useSettings";
import { Suspense, useMemo } from "react";
import { getModuleDefinition } from "../../shared/modules/moduleRegistry";
import ModuleBoundary, { UnsupportedModule } from "./ModuleBoundary";
import { Skeleton } from "../ui/StateMessage";
import "./module-renderer.css";

export default function ModuleRenderer({ module, onSelect }) {
    const { settings } = useSettings();
    const defaults = settings?.moduleDefaults;
    const presentation = useMemo(() => legacyPresentation(module, defaults), [module, defaults]);
    const Renderer = getModuleDefinition(module.type)?.Renderer;
    return (
        <div className="module-renderer" onClick={() => onSelect?.(module.id)}>
            <ModuleBoundary key={JSON.stringify([module.id, module.type])} module={module}>
                <Suspense fallback={<Skeleton height="100%" />}>
                    {Renderer ? <Renderer module={presentation} /> : <UnsupportedModule module={module} />}
                </Suspense>
            </ModuleBoundary>
        </div>
    );
}

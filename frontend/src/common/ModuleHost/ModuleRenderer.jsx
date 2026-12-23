import { Suspense } from "react";
import { getModuleDefinition } from "../../shared/modules/moduleRegistry";
import ModuleBoundary, { UnsupportedModule } from "./ModuleBoundary";
import { Skeleton } from "../ui/StateMessage";
import "./module-renderer.css";

export default function ModuleRenderer({ module, onSelect }) {
    const Renderer = getModuleDefinition(module.type)?.Renderer;
    return (
        <div className="module-renderer" onClick={() => onSelect?.(module.id)}>
            <ModuleBoundary key={JSON.stringify([module.id, module.type])} module={module}>
                <Suspense fallback={<Skeleton height="100%" />}>
                    {Renderer ? <Renderer module={module} /> : <UnsupportedModule module={module} />}
                </Suspense>
            </ModuleBoundary>
        </div>
    );
}

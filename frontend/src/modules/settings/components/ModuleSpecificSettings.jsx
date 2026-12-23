import ModuleBoundary from "../../../common/ModuleHost/ModuleBoundary";
import { Suspense } from "react";
import { getModuleDefinition } from "../../../shared/modules/moduleRegistry";
import { Skeleton } from "../../../common/ui/StateMessage";
import "./module-specific-settings.css";

export default function ModuleSpecificSettings({ module, copy = {} }) {
    const Form = getModuleDefinition(module.type)?.Settings;
    if (!Form) return <p className="mss__hint">{copy.noOptions}</p>;

    return (
        <ModuleBoundary key={JSON.stringify([module.id, module.type])} module={module}>
            <Suspense fallback={<Skeleton height="3rem" />}>
                <Form module={module} copy={copy} />
            </Suspense>
        </ModuleBoundary>
    );
}

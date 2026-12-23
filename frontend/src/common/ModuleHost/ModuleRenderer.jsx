import { legacyPresentation } from "../../../../shared/modules/legacyPresentation.mjs";
import { useSettings } from "../../modules/settings/useSettings";
import { useMemo } from "react";
import { getModuleDefinition } from "../../shared/modules/moduleRegistry";
import ModuleBoundary, { UnsupportedModule } from "./ModuleBoundary";
import ModuleHost from "./ModuleHost";
import { useLanguage } from "../../modules/settings/useLanguage";
import "./module-renderer.css";

export default function ModuleRenderer({ module, onSelect }) {
    const { settings } = useSettings();
    const loadingLabel = useLanguage().settings.status.loading;
    const defaults = settings?.moduleDefaults;
    const presentation = useMemo(() => legacyPresentation(module, defaults), [module, defaults]);
    const Renderer = getModuleDefinition(module.type)?.Renderer;
    return (
        <ModuleBoundary key={JSON.stringify([module.id, module.type])} module={module}>
            <ModuleHost module={presentation} onSelect={onSelect} loadingLabel={loadingLabel}>
                {layout => Renderer
                    ? <Renderer module={presentation} layout={layout} />
                    : <UnsupportedModule module={module} />}
            </ModuleHost>
        </ModuleBoundary>
    );
}

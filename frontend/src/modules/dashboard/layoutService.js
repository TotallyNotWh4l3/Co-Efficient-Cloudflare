import { supportsLayout } from "../../../../shared/modules/moduleMigration.mjs";
import apiClient from "../../shared/api/apiClient";

const base = "/layouts";
export const layoutService = {
    list: () => apiClient.get(base).then(r => r.data),
    create: payload => apiClient.post(base, payload).then(r => r.data),
    save: (id, payload) => apiClient.put(`${base}/${encodeURIComponent(id)}`, payload).then(r => r.data),
    apply: (id, presentation) => apiClient.post(`${base}/${encodeURIComponent(id)}/apply`, { presentation }).then(r => r.data),
    applyInstances: (id, payload) => apiClient.patch(`${base}/${encodeURIComponent(id)}/module-settings`, payload).then(r => r.data),
    updateModuleSetting: (id,moduleId,key,value) => apiClient.patch(`${base}/${encodeURIComponent(id)}/modules/${encodeURIComponent(moduleId)}/settings`,{key,value}).then(r=>r.data),
    remove: id => apiClient.delete(`${base}/${encodeURIComponent(id)}`).then(r => r.data),
};
export function resourceDashboard(resource, overrides = [], networkId = resource.networkId) {
    const {data, presentation} = resource;
    const readOnly = !supportsLayout(data);
    const modules = data.modules.map((module) => {
        const instance = Object.fromEntries((overrides ?? [])
            .filter(row => row.moduleId === module.id &&
                (row.layoutId == null || row.layoutId === resource.id) &&
                (row.networkId == null || row.networkId === networkId))
            .map(row => [row.key, row.value]));
        return {
            ...module,
            settingsLayers: { layout: module.settings ?? {}, instance, readOnly },
            settings: { ...module.settings, ...instance },
        };
    });
    return { ...resource, layout: { gap: presentation?.gap ?? data.gap ?? 16, padding: presentation?.padding ?? data.padding ?? 16 }, canvas: data.canvas, modules };
}

export { renderRect } from "./renderRect.mjs";

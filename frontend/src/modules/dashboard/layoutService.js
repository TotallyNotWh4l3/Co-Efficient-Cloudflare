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

// Render-only inset: never changes saved rectangles or editor snap geometry.
export function renderRect(rect, canvas, gap = 0, padding = 0) {
    const px = Math.min(padding, Math.max(0,(canvas.width - 1) / 2));
    const py = Math.min(padding, Math.max(0,(canvas.height - 1) / 2));
    const sx = (canvas.width - 2 * px) / canvas.width;
    const sy = (canvas.height - 2 * py) / canvas.height;
    const width = rect.width * sx, height = rect.height * sy;
    const gx = Math.min(gap / 2, Math.max(0, (width - 1) / 2));
    const gy = Math.min(gap / 2, Math.max(0, (height - 1) / 2));
    return { x: px + rect.x * sx + gx, y: py + rect.y * sy + gy, width: width - 2 * gx, height: height - 2 * gy };
}


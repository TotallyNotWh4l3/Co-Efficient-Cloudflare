export function draftKey(user, dashboard) {
    const id = user?.id ?? user?._id;
    if (id == null || user?.networkId == null || dashboard?.id == null) return null;
    return 'co-efficient-editor-draft-v1:' + JSON.stringify([id, user.networkId, dashboard.id]);
}
export function sourceVersion(dashboard) {
    return JSON.stringify([dashboard.version ?? null, dashboard.layout, dashboard.modules]);
}
export function readDraft(storage, key, source, fallback) {
    if (!key) return { modules: fallback, saved: false, notice: 'Local checkpoint unavailable: missing account scope.' };
    try {
        const raw = storage.getItem(key);
        if (!raw) return { modules: fallback, saved: false, notice: '' };
        const data = JSON.parse(raw);
        if (data.source !== source) return { modules: fallback, saved: false, notice: 'Dashboard changed on server; previous local checkpoint was not loaded.' };
        if (data.schema !== 1 || !Array.isArray(data.modules) || !data.modules.every(m => m && typeof m.id === 'string' && typeof m.type === 'string' && m.rect && ['x','y','width','height'].every(k => Number.isFinite(m.rect[k])))) throw new Error('Invalid checkpoint');
        return { modules: data.modules, saved: true, notice: '' };
    } catch { return { modules: fallback, saved: false, notice: 'Could not read local checkpoint.' }; }
}
export function writeDraft(storage, key, source, modules) {
    if (!key) throw new Error('Missing account scope');
    storage.setItem(key, JSON.stringify({ schema: 1, source, modules }));
}

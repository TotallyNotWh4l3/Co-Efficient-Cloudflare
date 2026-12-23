// Only the layout layer belongs in the editor. Older checkpoints may also
// contain settingsLayers alongside newer, unsaved edits in settings.
export function authoredModules(modules, { copy = false, checkpoint = false } = {}) {
    return modules.map(module => {
        const { settingsLayers, ...stored } = structuredClone(module);
        if (!checkpoint && settingsLayers?.layout != null) stored.settings = settingsLayers.layout;
        if (copy) stored.id = crypto.randomUUID();
        return stored;
    });
}

export function privateCopy(payload, name) {
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 100) throw new RangeError("Invalid layout name");
    return {
        name: trimmed, scope: "private", device: payload.device,
        data: { ...structuredClone(payload.data), modules: authoredModules(payload.data.modules, { copy: true }) },
    };
}

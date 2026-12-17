const errorKeys = {
    "Layout library is not available to anonymous sessions.": "anonymous",
    "Invalid device.": "invalidDevice",
    "Invalid layout.": "invalidLayout",
    "Forbidden.": "forbidden",
    "Not found.": "notFound",
    "Layout changed. Reload before saving.": "conflict",
    "Invalid spacing or padding.": "invalidSpacing",
    "Module not found.": "moduleNotFound",
    "Invalid setting.": "invalidSetting",
    "You do not have permission to perform this action.": "permission",
    "Default layout is missing.": "defaultMissing",
    "Add modules in the Layout Editor.": "addInEditor"
};

export function layoutErrorText(error, fallback) {
    return errorKeys[error?.response?.data?.message ?? error?.message] ?? (error?.response?.status === 409 ? "conflict" : fallback);
}

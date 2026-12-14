import { createToaster } from "@ark-ui/react/toast";

export const toaster = createToaster({ placement: "bottom-end", gap: 8, max: 4, overlap: false });

/** toast.success("Saved"), toast.error("Failed", "details"). Errors stay longer. */
export const toast = {
    success: (title, description) => toaster.create({ type: "success", title, description }),
    info: (title, description) => toaster.create({ type: "info", title, description }),
    warning: (title, description) => toaster.create({ type: "warning", title, description }),
    error: (title, description) => toaster.create({ type: "error", title, description, duration: 8000 }),
};

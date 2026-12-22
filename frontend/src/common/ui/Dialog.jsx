import { useState } from "react";
import { Dialog as Ark } from "@ark-ui/react/dialog";
import { Portal } from "@ark-ui/react/portal";
import { DialogScope } from "./dialogScope";
import Button from "./Button";
import { useLanguage } from "../../modules/settings/useLanguage";
import "./dialog.css";
import "./drawer.css";

/** Always open while mounted. Drawer and Dialog share the same overlay behavior. */
export default function Dialog({ children, onClose, zIndex = 1100, className = "", busy = false, guardEdits = false, presentation = "dialog", title, size }) {
    const copy = useLanguage().unsaved;
    const [dirty, setDirty] = useState(false);
    const [asking, setAsking] = useState(false);
    const markDirty = guardEdits ? () => setDirty(true) : undefined;
    const drawer = presentation === "drawer";

    return (
        <Ark.Root
            open
            closeOnEscape={!busy}
            closeOnInteractOutside={!busy}
            onOpenChange={(e) => {
                if (e.open || busy) return;
                if (dirty) setAsking(true);
                else onClose();
            }}
        >
            <Portal>
                <Ark.Backdrop className="dialog__overlay" style={{ zIndex }} />
                <Ark.Positioner className={`dialog__positioner${drawer ? " drawer__positioner" : ""}`} style={{ zIndex: zIndex + 1 }}>
                    <Ark.Content
                        data-dialog-size={drawer ? undefined : size}
                        className={`dialog ${drawer ? "drawer" : ""} ${className}`}
                        onInputCapture={markDirty}
                        onChangeCapture={markDirty}
                    >
                        {title && <Ark.Title className="drawer__title">{title}</Ark.Title>}
                        <DialogScope.Provider value={true}>{children}</DialogScope.Provider>
                        {asking && (
                            <div className="dialog__unsaved" role="alert">
                                <span>{copy.message}</span>
                                <Button type="button" variant="secondary" onClick={() => setAsking(false)}>
                                    {copy.keep}
                                </Button>
                                <Button type="button" variant="danger" disabled={busy} onClick={onClose}>
                                    {copy.discard}
                                </Button>
                            </div>
                        )}
                    </Ark.Content>
                </Ark.Positioner>
            </Portal>
        </Ark.Root>
    );
}

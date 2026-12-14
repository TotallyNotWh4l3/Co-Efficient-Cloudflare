import { useState } from "react";
import { Dialog as Ark } from "@ark-ui/react/dialog";
import { Portal } from "@ark-ui/react/portal";
import Button from "./Button";
import { useLanguage } from "../../modules/settings/useLanguage";
import "./dialog.css";

/**
 * Always open while mounted. busy blocks closing by Escape or a click outside.
 * guardEdits asks first if a field was edited before closing that way.
 */
export default function Dialog({ children, onClose, zIndex = 1100, className = "", busy = false, guardEdits = false }) {
    const copy = useLanguage().unsaved;
    const [dirty, setDirty] = useState(false);
    const [asking, setAsking] = useState(false);
    const markDirty = guardEdits ? () => setDirty(true) : undefined;

    return (
        <Ark.Root
            open
            closeOnEscape={!busy}
            closeOnInteractOutside={!busy}
            onOpenChange={(e) => {
                if (e.open) return;
                if (dirty) setAsking(true);
                else onClose();
            }}
        >
            <Portal>
                <Ark.Backdrop className="dialog__overlay" style={{ zIndex }} />
                <Ark.Positioner className="dialog__positioner" style={{ zIndex: zIndex + 1 }}>
                    <Ark.Content
                        className={`dialog ${className}`}
                        onInputCapture={markDirty}
                        onChangeCapture={markDirty}
                    >
                        {children}
                        {asking && (
                            <div className="dialog__unsaved" role="alert">
                                <span>{copy.message}</span>
                                <Button type="button" variant="secondary" onClick={() => setAsking(false)}>
                                    {copy.keep}
                                </Button>
                                <Button type="button" variant="danger" onClick={onClose}>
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

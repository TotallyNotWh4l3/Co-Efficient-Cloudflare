import { Dialog as Ark } from "@ark-ui/react/dialog";
import { Portal } from "@ark-ui/react/portal";
import "./dialog.css";

/** Always open while mounted. busy blocks closing by Escape or a click outside. */
export default function Dialog({ children, onClose, zIndex = 1100, className = "", busy = false }) {
    return (
        <Ark.Root
            open
            closeOnEscape={!busy}
            closeOnInteractOutside={!busy}
            onOpenChange={(e) => {
                if (!e.open) onClose();
            }}
        >
            <Portal>
                <Ark.Backdrop className="dialog__overlay" style={{ zIndex }} />
                <Ark.Positioner className="dialog__positioner" style={{ zIndex: zIndex + 1 }}>
                    <Ark.Content className={`dialog ${className}`}>{children}</Ark.Content>
                </Ark.Positioner>
            </Portal>
        </Ark.Root>
    );
}

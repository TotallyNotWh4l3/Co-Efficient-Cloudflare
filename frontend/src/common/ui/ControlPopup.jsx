import { useContext } from "react";
import { Portal } from "@ark-ui/react/portal";
import { DialogScope } from "./dialogScope";

// Keep interactive popups inside the active dialog's focus boundary.
export default function ControlPopup({ children }) {
    const insideDialog = useContext(DialogScope);
    return insideDialog ? children : <Portal>{children}</Portal>;
}

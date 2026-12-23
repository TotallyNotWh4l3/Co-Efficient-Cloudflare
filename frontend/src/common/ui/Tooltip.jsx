import { Tooltip as Ark } from "@ark-ui/react/tooltip";
import ControlPopup from "./ControlPopup";
import "./tooltip.css";

/** Wraps a single button. Give the button its own aria-label; this is the visual hint. */
export default function Tooltip({ label, children }) {
    if (!label) return children;
    return (
        <Ark.Root openDelay={300} closeDelay={0} positioning={{ placement: "top", strategy: "fixed" }}>
            <Ark.Trigger asChild>{children}</Ark.Trigger>
            <ControlPopup>
                <Ark.Positioner>
                    <Ark.Content className="ui-tooltip">{label}</Ark.Content>
                </Ark.Positioner>
            </ControlPopup>
        </Ark.Root>
    );
}

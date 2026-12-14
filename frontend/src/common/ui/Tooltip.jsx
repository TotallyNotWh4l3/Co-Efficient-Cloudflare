import { Tooltip as Ark } from "@ark-ui/react/tooltip";
import { Portal } from "@ark-ui/react/portal";
import "./tooltip.css";

/** Wraps a single button. Give the button its own aria-label; this is the visual hint. */
export default function Tooltip({ label, children }) {
    if (!label) return children;
    return (
        <Ark.Root openDelay={300} closeDelay={0} positioning={{ placement: "top" }}>
            <Ark.Trigger asChild>{children}</Ark.Trigger>
            <Portal>
                <Ark.Positioner>
                    <Ark.Content className="ui-tooltip">{label}</Ark.Content>
                </Ark.Positioner>
            </Portal>
        </Ark.Root>
    );
}

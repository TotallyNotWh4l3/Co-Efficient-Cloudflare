import { Menu as Ark } from "@ark-ui/react/menu";
import ControlPopup from "./ControlPopup";
import "./menu.css";

/** trigger is a single button element. placement: e.g. "bottom-start" or "bottom-end". */
export default function Menu({ trigger, children, className = "", placement = "bottom-end", onOpenChange }) {
    return (
        <Ark.Root
            positioning={{ placement, gutter: 8, strategy: "fixed", hideWhenDetached: true }}
            onOpenChange={(e) => onOpenChange?.(e.open)}
        >
            <Ark.Trigger asChild>{trigger}</Ark.Trigger>
            <ControlPopup>
                <Ark.Positioner>
                    <Ark.Content className={`ui-menu ${className}`}>{children}</Ark.Content>
                </Ark.Positioner>
            </ControlPopup>
        </Ark.Root>
    );
}

export const MenuItem = Ark.Item;
export const MenuSeparator = Ark.Separator;
export const MenuRadioGroup = Ark.RadioItemGroup;
export const MenuRadioItem = Ark.RadioItem;
export const MenuItemIndicator = Ark.ItemIndicator;

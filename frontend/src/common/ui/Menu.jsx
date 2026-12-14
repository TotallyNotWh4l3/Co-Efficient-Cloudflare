import { Menu as Ark } from "@ark-ui/react/menu";
import { Portal } from "@ark-ui/react/portal";
import "./menu.css";

/** trigger is a single button element. placement: e.g. "bottom-start" or "bottom-end". */
export default function Menu({ trigger, children, className = "", placement = "bottom-end", onOpenChange }) {
    return (
        <Ark.Root
            positioning={{ placement, gutter: 8 }}
            onOpenChange={(e) => onOpenChange?.(e.open)}
        >
            <Ark.Trigger asChild>{trigger}</Ark.Trigger>
            <Portal>
                <Ark.Positioner>
                    <Ark.Content className={`ui-menu ${className}`}>{children}</Ark.Content>
                </Ark.Positioner>
            </Portal>
        </Ark.Root>
    );
}

export const MenuItem = Ark.Item;
export const MenuSeparator = Ark.Separator;
export const MenuRadioGroup = Ark.RadioItemGroup;
export const MenuRadioItem = Ark.RadioItem;
export const MenuItemIndicator = Ark.ItemIndicator;

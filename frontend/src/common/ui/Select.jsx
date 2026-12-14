import { useContext, useMemo } from "react";
import { DialogScope } from "./dialogScope";
import { Select as Ark, createListCollection } from "@ark-ui/react/select";
import { Portal } from "@ark-ui/react/portal";
import { Check, ChevronDown } from "lucide-react";
import "./select.css";

// Ark values are strings and "" means "nothing chosen", so an empty id gets a stand-in.
const EMPTY = "__empty__";
const toValue = (id) => (id === "" || id == null ? EMPTY : String(id));

/** options: [{ id, label, group? }]. onValueChange receives the chosen id as a string, like a native select. */
export default function Select({ options = [], value, onValueChange, disabled, label, className = "", emptyLabel = "N/A" }) {
    const insideDialog = useContext(DialogScope);
    const collection = useMemo(() => createListCollection({
        items: options.length ? options.map((o) => ({ ...o, value: toValue(o.id) })) : [
            { value: "__no_options__", label: emptyLabel, disabled: true },
        ],
        itemToString: (item) => item.label,
        itemToValue: (item) => item.value,
        isItemDisabled: (item) => Boolean(item.disabled),
    }), [options, emptyLabel]);

    const groups = new Map();
    for (const item of collection.items) {
        const key = item.group ?? "";
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
    }

    const Popup = insideDialog ? InlinePopup : Portal;

    return (
        <Ark.Root
            className={`ui-select ${className}`}
            collection={collection}
            value={options.some((o) => toValue(o.id) === toValue(value)) ? [toValue(value)] : []}
            disabled={disabled}
            positioning={{ sameWidth: true, strategy: "fixed", hideWhenDetached: true }}
            onValueChange={(e) => {
                const item = e.items[0];
                if (item && !item.disabled) onValueChange?.(String(item.id ?? ""));
            }}
        >
            <Ark.Control>
                <Ark.Trigger className="ui-select__trigger" aria-label={label}>
                    <Ark.ValueText placeholder={emptyLabel} />
                    <ChevronDown size={16} />
                </Ark.Trigger>
            </Ark.Control>
            <Popup>
                <Ark.Positioner className="ui-select__positioner">
                    <Ark.Content className="ui-select__content">
                        {[...groups].map(([group, items]) => (
                            <Ark.ItemGroup key={group}>
                                {group && (
                                    <Ark.ItemGroupLabel className="ui-select__group">{group}</Ark.ItemGroupLabel>
                                )}
                                {items.map((item) => (
                                    <Ark.Item key={item.value} item={item} className="ui-select__item">
                                        <Ark.ItemText>{item.label}</Ark.ItemText>
                                        <Ark.ItemIndicator>
                                            <Check size={16} />
                                        </Ark.ItemIndicator>
                                    </Ark.Item>
                                ))}
                            </Ark.ItemGroup>
                        ))}
                    </Ark.Content>
                </Ark.Positioner>
            </Popup>
            <Ark.HiddenSelect />
        </Ark.Root>
    );
}

function InlinePopup({ children }) {
    return children;
}

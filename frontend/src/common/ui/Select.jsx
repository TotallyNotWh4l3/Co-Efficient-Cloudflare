import { Select as Ark, createListCollection } from "@ark-ui/react/select";
import { Portal } from "@ark-ui/react/portal";
import { Check, ChevronDown } from "lucide-react";
import "./select.css";

// Ark values are strings and "" means "nothing chosen", so an empty id gets a stand-in.
const EMPTY = "__empty__";
const toValue = (id) => (id === "" || id == null ? EMPTY : String(id));

/** options: [{ id, label, group? }]. onValueChange receives the chosen id as a string, like a native select. */
export default function Select({ options = [], value, onValueChange, disabled, label, className = "" }) {
    const collection = createListCollection({
        items: options.map((o) => ({ ...o, value: toValue(o.id) })),
    });

    const groups = new Map();
    for (const item of collection.items) {
        const key = item.group ?? "";
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
    }

    return (
        <Ark.Root
            className={`ui-select ${className}`}
            collection={collection}
            value={[toValue(value)]}
            disabled={disabled}
            positioning={{ sameWidth: true }}
            onValueChange={(e) => onValueChange(String(e.items[0].id))}
        >
            <Ark.Control>
                <Ark.Trigger className="ui-select__trigger" aria-label={label}>
                    <Ark.ValueText />
                    <ChevronDown size={16} />
                </Ark.Trigger>
            </Ark.Control>
            <Portal>
                <Ark.Positioner>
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
            </Portal>
            <Ark.HiddenSelect />
        </Ark.Root>
    );
}

import { useMemo } from "react";
import { useField } from "./useField";
import { Select as Ark, createListCollection } from "@ark-ui/react/select";
import ControlPopup from "./ControlPopup";
import { Check, ChevronDown } from "lucide-react";
import "./select.css";

// Ark values are strings and "" means "nothing chosen", so an empty id gets a stand-in.
const EMPTY = "__empty__";
const toValue = (id) => (id === "" || id == null ? EMPTY : String(id));

/** options: [{ id, label, group? }]. onValueChange receives the chosen id as a string, like a native select. */
export default function Select({ options = [], value, onValueChange, disabled, label, size, fontSize, multiple = false, formatCount, className = "", emptyLabel = "N/A" }) {
    const field = useField();
    const selected = multiple ? (Array.isArray(value) ? value.map(toValue) : []) : [toValue(value)];
    const chosen = selected.filter((id) => options.some((o) => toValue(o.id) === id));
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

    return (
        <Ark.Root
            className={`ui-select ${className}`}
            data-ui-size={size}
            multiple={multiple}
            closeOnSelect={!multiple}
            ids={field ? { trigger: field.id } : undefined}
            collection={collection}
            value={chosen}
            disabled={disabled}
            positioning={{ sameWidth: true, strategy: "fixed", hideWhenDetached: true }}
            onValueChange={(e) => {
                if (multiple) {
                    onValueChange?.(e.items.map((item) => String(item.id ?? "")));
                    return;
                }
                const item = e.items[0];
                if (item && !item.disabled) onValueChange?.(String(item.id ?? ""));
            }}
        >
            <Ark.Control>
                <Ark.Trigger className="ui-select__trigger" style={{ fontSize }} aria-label={label}
                    aria-labelledby={!label ? field?.labelId : undefined}
                    aria-describedby={field?.describedBy}
                    aria-invalid={field?.invalid || undefined}>
                    {multiple ? (
                        <span>{!options.length ? emptyLabel : formatCount?.(chosen.length) ?? (label ? `${label} (${chosen.length})` : String(chosen.length))}</span>
                    ) : <Ark.ValueText placeholder={emptyLabel} />}
                    <ChevronDown size={16} />
                </Ark.Trigger>
            </Ark.Control>
            <ControlPopup>
                <Ark.Positioner className="ui-select__positioner">
                    <Ark.Content className="ui-select__content" style={{ fontSize }}>
                        {[...groups].map(([group, items]) => (
                            <Ark.ItemGroup key={group}>
                                {group && (
                                    <Ark.ItemGroupLabel className="ui-select__group">{group}</Ark.ItemGroupLabel>
                                )}
                                {items.map((item) => (
                                    <Ark.Item key={item.value} item={item} className="ui-select__item">
                                        {multiple && (
                                            <span className="ui-select__check" aria-hidden="true">
                                                <Ark.ItemIndicator><Check size={12} /></Ark.ItemIndicator>
                                            </span>
                                        )}
                                        <Ark.ItemText>{item.label}</Ark.ItemText>
                                        {!multiple && <Ark.ItemIndicator><Check size={16} /></Ark.ItemIndicator>}
                                    </Ark.Item>
                                ))}
                            </Ark.ItemGroup>
                        ))}
                    </Ark.Content>
                </Ark.Positioner>
            </ControlPopup>
            <Ark.HiddenSelect />
        </Ark.Root>
    );
}

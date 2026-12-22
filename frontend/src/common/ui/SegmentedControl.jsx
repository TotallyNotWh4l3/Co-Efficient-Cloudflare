import { SegmentGroup } from "@ark-ui/react/segment-group";
import "./segmented-control.css";

/** options: [{ id, label }]. onValueChange receives the chosen id. */
export default function SegmentedControl({ options, value, onValueChange, label, disabled, size, equalWidth = false }) {
    return (
        <SegmentGroup.Root
            data-ui-size={size}
            className={`ui-segmented${equalWidth ? " ui-segmented--equal" : ""}`}
            value={value}
            disabled={disabled}
            orientation="horizontal"
            aria-label={label}
            onValueChange={(e) => onValueChange(e.value)}
        >
            {options.map((option) => (
                <SegmentGroup.Item key={option.id} value={option.id} disabled={option.disabled} className="ui-segmented__item">
                    <SegmentGroup.ItemText>{option.label}</SegmentGroup.ItemText>
                    <SegmentGroup.ItemHiddenInput />
                </SegmentGroup.Item>
            ))}
        </SegmentGroup.Root>
    );
}

import { SegmentGroup } from "@ark-ui/react/segment-group";
import "./segmented-control.css";

/** options: [{ id, label }]. onValueChange receives the chosen id. */
export default function SegmentedControl({ options, value, onValueChange, label, disabled }) {
    return (
        <SegmentGroup.Root
            className="ui-segmented"
            value={value}
            disabled={disabled}
            orientation="horizontal"
            aria-label={label}
            onValueChange={(e) => onValueChange(e.value)}
        >
            {options.map((option) => (
                <SegmentGroup.Item key={option.id} value={option.id} className="ui-segmented__item">
                    <SegmentGroup.ItemText>{option.label}</SegmentGroup.ItemText>
                    <SegmentGroup.ItemHiddenInput />
                </SegmentGroup.Item>
            ))}
        </SegmentGroup.Root>
    );
}

import { Popover } from "@ark-ui/react/popover";
import { Pipette } from "lucide-react";
import { ColorPicker as Palette, useColor } from "react-color-palette";
import "react-color-palette/css";
import ControlPopup from "./ControlPopup";
import "./color-picker.css";

// The satellite palette is mounted for each opening. Its transient color model
// stays local while consumers receive an opaque #rrggbb string.
function PaletteBody({ value, onValueChange }) {
    const [color, setColor] = useColor(value);
    return (
        <Palette
            color={color}
            height={144}
            hideAlpha
            hideInput
            onChange={(next) => {
                setColor(next);
                const hex = [next.rgb.r, next.rgb.g, next.rgb.b]
                    .map((channel) => Math.round(channel).toString(16).padStart(2, "0"))
                    .join("");
                onValueChange?.(`#${hex}`);
            }}
        />
    );
}

export default function ColorPicker({ value = "#000000", onValueChange, label, disabled, className = "" }) {
    return (
        <Popover.Root
            lazyMount
            unmountOnExit
            positioning={{ placement: "bottom-start", gutter: 6, strategy: "fixed", hideWhenDetached: true }}
        >
            <Popover.Trigger type="button" className={`ui-color-picker__trigger ${className}`}
                disabled={disabled} aria-label={label} title={label}>
                <Pipette size={16} aria-hidden="true" />
            </Popover.Trigger>
            <ControlPopup>
                <Popover.Positioner className="ui-color-picker__positioner">
                    <Popover.Content className="ui-color-picker__content" aria-label={label}>
                        <PaletteBody value={value} onValueChange={onValueChange} />
                    </Popover.Content>
                </Popover.Positioner>
            </ControlPopup>
        </Popover.Root>
    );
}

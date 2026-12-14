import { Switch as Ark } from "@ark-ui/react/switch";
import "./switch.css";

/** onCheckedChange receives a boolean; className goes on the wrapping label. */
export default function Switch({ label, checked, onCheckedChange, disabled, className = "", "aria-label": ariaLabel }) {
    return (
        <Ark.Root
            className={`ui-switch ${className}`}
            checked={checked}
            disabled={disabled}
            onCheckedChange={(e) => onCheckedChange(e.checked)}
        >
            <Ark.Control className="ui-switch__track">
                <Ark.Thumb className="ui-switch__thumb" />
            </Ark.Control>
            {label && <Ark.Label className="ui-switch__label">{label}</Ark.Label>}
            <Ark.HiddenInput aria-label={ariaLabel} />
        </Ark.Root>
    );
}

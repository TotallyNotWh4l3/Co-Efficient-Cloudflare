import { Checkbox as Ark } from "@ark-ui/react/checkbox";
import "./checkbox.css";

/** onCheckedChange receives a boolean; className goes on the wrapping label. */
export default function Checkbox({ label, checked, onCheckedChange, disabled, className = "", "aria-label": ariaLabel }) {
    return (
        <Ark.Root
            className={`checkbox ${className}`}
            checked={checked}
            disabled={disabled}
            onCheckedChange={(e) => onCheckedChange(e.checked === true)}
        >
            <Ark.Control className="checkbox__mark">
                <svg className="checkbox__tick" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M3.5 8.5 L6.5 11.5 L12.5 4.5" pathLength="1" />
                </svg>
            </Ark.Control>
            {label && <Ark.Label className="checkbox__label">{label}</Ark.Label>}
            <Ark.HiddenInput aria-label={ariaLabel} />
        </Ark.Root>
    );
}

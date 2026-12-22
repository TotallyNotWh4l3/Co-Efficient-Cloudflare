import { useId } from "react";
import { useField } from "./useField";
import "./radio-group.css";

// Native radio behavior preserves arrow-key navigation and form submission.
export default function RadioGroup({
    name, label, options = [], value, onValueChange, orientation = "horizontal",
    disabled, required, size = "md", className = "",
}) {
    const uid = useId();
    const field = useField();
    const firstEnabled = options.findIndex((item) => !item.disabled);
    return (
        <fieldset
            className={`ui-radios ${className}`}
            data-ui-size={size}
            disabled={disabled}
            aria-labelledby={!label ? field?.labelId : undefined}
            aria-describedby={field?.describedBy}
            aria-invalid={field?.invalid || undefined}
        >
            {label && <legend>{label}</legend>}
            <div data-orientation={orientation}>
                {options.map((item, index) => {
                    const id = item.id ?? item.value;
                    return (
                        <label key={id}>
                            <input
                                type="radio"
                                id={index === firstEnabled ? field?.id : undefined}
                                name={name ?? uid}
                                value={id}
                                checked={Object.is(value, id)}
                                required={required ?? field?.required}
                                disabled={item.disabled}
                                onChange={() => onValueChange?.(id)}
                            />
                            {item.label}
                        </label>
                    );
                })}
            </div>
        </fieldset>
    );
}

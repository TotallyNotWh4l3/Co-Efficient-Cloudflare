import { useState } from "react";
import TextInput from "./TextInput";

// Keep partial edits local. Commit on blur or Enter. Escape discards the draft.
export default function NumberInput({
    value, onValueChange, min, max, step = 1, unit, size = "md", onBlur, onKeyDown, ...props
}) {
    const [draft, setDraft] = useState(null);
    const current = draft && Object.is(draft.base, value) ? draft.text : String(value ?? "");

    function commit(event) {
        const input = event.currentTarget;
        const next = input.valueAsNumber;
        setDraft(null);
        if (Number.isFinite(next)) {
            const bounded = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, next));
            if (bounded !== value && (!input.validity.stepMismatch || bounded !== next)) {
                onValueChange?.(bounded);
            }
        }
        onBlur?.(event);
    }

    const control = (
        <TextInput
            {...props}
            type="number"
            size={size}
            value={current}
            min={min}
            max={max}
            step={step}
            onValueChange={(text) => setDraft({ base: value, text })}
            onBlur={commit}
            onKeyDown={(event) => {
                onKeyDown?.(event);
                if (event.defaultPrevented || event.nativeEvent.isComposing) return;
                if (event.key === "Enter") {
                    event.preventDefault();
                    event.currentTarget.blur();
                } else if (event.key === "Escape" && draft) {
                    event.preventDefault();
                    event.stopPropagation();
                    setDraft(null);
                }
            }}
        />
    );

    return unit ? <span className="ui-number">{control}<span>{unit}</span></span> : control;
}

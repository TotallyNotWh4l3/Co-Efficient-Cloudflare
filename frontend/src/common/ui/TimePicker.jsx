import { useState } from "react";
import { Popover as Ark } from "@ark-ui/react/popover";
import ControlPopup from "./ControlPopup";
import { Clock } from "lucide-react";
import "./time-picker.css";

const pad = (n) => String(n).padStart(2, "0");
const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));
const MINUTES = Array.from({ length: 12 }, (_, i) => pad(i * 5));

// Scrolls the column so the selected value is in the middle when the panel opens.
const reveal = (el) => {
    if (el) el.parentElement.scrollTop = el.offsetTop - el.parentElement.clientHeight / 2;
};

function Column({ options, selected, onSelect }) {
    return (
        <div className="ui-time__column">
            {options.map((option) => (
                <button
                    type="button"
                    key={option}
                    ref={option === selected ? reveal : null}
                    className="ui-time__option"
                    data-selected={option === selected ? "" : undefined}
                    onClick={() => onSelect(option)}
                >
                    {option}
                </button>
            ))}
        </div>
    );
}

/** value: 'HH:MM' (24 hour). Picking a minute closes the panel. */
export default function TimePicker({ value, label, onChange, onValueChange, disabled }) {
    const [open, setOpen] = useState(false);
    const [hour, minute] = value.split(":");
    // Keep an existing off-step minute (e.g. 09:07) selectable.
    const minutes = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort();

    return (
        <Ark.Root
            open={open}
            onOpenChange={(e) => setOpen(e.open)}
            positioning={{ placement: "bottom-start", strategy: "fixed", hideWhenDetached: true }}
            lazyMount
            unmountOnExit
        >
            <Ark.Trigger className="ui-time__trigger" disabled={disabled} aria-label={`${label}: ${value}`}>
                <span>{value}</span>
                <Clock size={16} />
            </Ark.Trigger>
            <ControlPopup>
                <Ark.Positioner className="ui-time__positioner">
                    <Ark.Content className="ui-time__panel">
                        <Column options={HOURS} selected={hour} onSelect={(h) => (onValueChange ?? onChange)?.(`${h}:${minute}`)} />
                        <Column
                            options={minutes}
                            selected={minute}
                            onSelect={(m) => {
                                (onValueChange ?? onChange)?.(`${hour}:${m}`);
                                setOpen(false);
                            }}
                        />
                    </Ark.Content>
                </Ark.Positioner>
            </ControlPopup>
        </Ark.Root>
    );
}

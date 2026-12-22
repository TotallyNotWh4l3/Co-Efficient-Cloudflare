import { Slider as Ark } from "@ark-ui/react/slider";
import "./slider.css";

/** Single-value slider. onValueChange receives a number. */
export default function Slider({ value, onValueChange, onValueChangeEnd, min = 0, max = 100, step = 1, disabled, label, size, formatValue, className = "" }) {
    return (
        <Ark.Root
            data-ui-size={size}
            className={`ui-slider ${className}`}
            value={[value]}
            min={min}
            max={max}
            step={step}
            disabled={disabled}
            aria-label={[label]}
            onValueChange={(e) => onValueChange(e.value[0])}
            onValueChangeEnd={onValueChangeEnd && ((e) => onValueChangeEnd(e.value[0]))}
        >
            {formatValue && <output className="ui-slider__value">{formatValue(value)}</output>}
            <Ark.Control className="ui-slider__control">
                <Ark.Track className="ui-slider__track">
                    <Ark.Range className="ui-slider__range" />
                </Ark.Track>
                <Ark.Thumb index={0} className="ui-slider__thumb">
                    <Ark.HiddenInput />
                </Ark.Thumb>
            </Ark.Control>
        </Ark.Root>
    );
}

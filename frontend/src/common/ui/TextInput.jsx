import { useField, fieldProps } from "./useField";
import "./text-input.css";

export default function TextInput({ className = "", size, onChange, onValueChange, ...props }) {
    const field = useField();
    const nativeSize = typeof size === "number" ? size : undefined;
    return (
        <input
            className={`ui-input ${className}`}
            type="text"
            {...fieldProps(field, props)}
            size={nativeSize}
            data-ui-size={typeof size === "string" ? size : undefined}
            onChange={onValueChange ? (event) => onValueChange(event.target.value) : onChange}
        />
    );
}

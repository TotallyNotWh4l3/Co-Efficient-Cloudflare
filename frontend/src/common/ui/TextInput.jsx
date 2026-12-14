import { useField, fieldProps } from "./useField";
import "./text-input.css";

export default function TextInput({ className = "", ...props }) {
    const field = useField();
    return <input className={`ui-input ${className}`} type="text" {...fieldProps(field, props)} />;
}

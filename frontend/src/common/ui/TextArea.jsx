import { useField, fieldProps } from "./useField";
import "./text-input.css";

export default function TextArea({ className = "", ...props }) {
    const field = useField();
    return <textarea className={`ui-input ${className}`} {...fieldProps(field, props)} />;
}

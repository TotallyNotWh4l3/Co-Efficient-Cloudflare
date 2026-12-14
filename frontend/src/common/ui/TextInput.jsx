import "./text-input.css";

export default function TextInput({ className = "", ...props }) {
    return <input className={`ui-input ${className}`} type="text" {...props} />;
}

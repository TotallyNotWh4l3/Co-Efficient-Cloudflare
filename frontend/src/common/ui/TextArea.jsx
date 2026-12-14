import "./text-input.css";

export default function TextArea({ className = "", ...props }) {
    return <textarea className={`ui-input ${className}`} {...props} />;
}

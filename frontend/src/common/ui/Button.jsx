import Spinner from "./Spinner";
import "./button.css";

// Preserve native form behavior for existing callers. Use type="button" for non-submit actions.
export default function Button({ children, variant = "primary", size, loading = false, disabled, className = "", ...props }) {
    return (
        <button
            {...props}
            className={`ui-button ui-button--${variant} ${className}`}
            data-ui-size={size}
            disabled={disabled || loading}
            aria-busy={loading || props["aria-busy"]}
        >
            {loading && <Spinner size={size === "sm" ? 12 : 16} />}
            {children}
        </button>
    );
}

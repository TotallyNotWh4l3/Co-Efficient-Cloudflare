import "./button.css";

/** variant: primary | secondary | danger. loading blocks clicks while work is running. */
export default function Button({ children, variant = "primary", loading = false, disabled, className = "", ...props }) {
    return (
        <button
            className={`ui-button ui-button--${variant} ${className}`}
            disabled={disabled || loading}
            aria-busy={loading || undefined}
            {...props}
        >
            {children}
        </button>
    );
}

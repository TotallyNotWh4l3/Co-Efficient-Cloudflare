import Button from "./Button";
import Tooltip from "./Tooltip";

export default function IconButton({ icon: Icon, label, size = "md", variant = "ghost", className = "", loading = false, ...props }) {
    return (
        <Tooltip label={label}>
            <Button type="button" {...props} loading={loading} variant={variant} size={size} aria-label={label}
                className={`ui-icon-button ${className}`}>
                {!loading && <Icon aria-hidden="true" size={size === "sm" ? 14 : size === "lg" ? 20 : 16} />}
            </Button>
        </Tooltip>
    );
}

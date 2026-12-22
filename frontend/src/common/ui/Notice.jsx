import "./notice.css";

/** Result message. tone: error | success | warning | info. */
export default function Notice({ children, tone = "success", className = "" }) {
    return (
        <p className={`ui-notice ui-notice--${tone} ${className}`} role={tone === "error" ? "alert" : "status"}>
            {children}
        </p>
    );
}

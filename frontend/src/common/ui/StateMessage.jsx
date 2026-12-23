import { AlertCircle, Inbox } from "lucide-react";
import Button from "./Button";
import Spinner from "./Spinner";
import "./state-message.css";

function StateMessage({ icon: Icon, title, children, action, tone, className = "" }) {
    return (
        <div className={`ui-state-message ${className}`} data-tone={tone}
            role={tone === "error" ? "alert" : "status"}>
            {Icon && <Icon size={20} aria-hidden="true" />}
            <div className="ui-state-message__copy">
                <strong>{title}</strong>
                {children && <div>{children}</div>}
            </div>
            {action}
        </div>
    );
}

export function EmptyState({ icon = Inbox, title, children, action, className }) {
    return <StateMessage icon={icon} title={title} action={action} className={className}>{children}</StateMessage>;
}

export function ErrorState({ title, children, retryLabel, onRetry, className }) {
    return <StateMessage icon={AlertCircle} title={title} tone="error" className={className}
        action={retryLabel && onRetry ? <Button type="button" size="sm" variant="secondary" onClick={onRetry}>{retryLabel}</Button> : null}>
        {children}
    </StateMessage>;
}

export function LoadingState({ label, className = "" }) {
    return <div className={`ui-state-message ${className}`}><Spinner label={label} /></div>;
}

export function Badge({ tone = "neutral", children, className = "" }) {
    return <span className={`ui-badge ${className}`} data-tone={tone}>{children}</span>;
}

export function Skeleton({ width = "100%", height = "1em", className = "" }) {
    return <span className={`ui-skeleton ${className}`} style={{ width, height }} aria-hidden="true" />;
}

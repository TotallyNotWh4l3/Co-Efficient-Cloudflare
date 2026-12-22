import { LoaderCircle } from "lucide-react";
import "./spinner.css";

export default function Spinner({ label, size = 16 }) {
    return (
        <span className="ui-spinner" role={label ? "status" : undefined} aria-hidden={!label || undefined}>
            <LoaderCircle size={size} aria-hidden="true" />
            {label}
        </span>
    );
}

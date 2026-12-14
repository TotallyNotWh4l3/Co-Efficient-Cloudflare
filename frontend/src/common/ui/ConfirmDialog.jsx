import Button from "./Button";
import { useLanguage } from "../../modules/settings/useLanguage";
import "./confirm-dialog.css";

/** Content for a Dialog (DialogManager wraps it). danger turns the confirm button red. */
export default function ConfirmDialog({ title, description, confirmText, cancelText, danger = false, onConfirm, onClose }) {
    const { common } = useLanguage();

    return (
        <div className="confirm-dialog">
            <h1 className="confirm-dialog__title">{title}</h1>
            {description && <p className="confirm-dialog__text">{description}</p>}
            <div className="confirm-dialog__actions">
                <Button variant="secondary" onClick={onClose}>
                    {cancelText ?? common.cancel}
                </Button>
                <Button variant={danger ? "danger" : "primary"} onClick={onConfirm}>
                    {confirmText ?? common.confirm}
                </Button>
            </div>
        </div>
    );
}

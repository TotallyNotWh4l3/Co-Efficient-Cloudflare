// ===================================================
// ファイル名: ConfirmDialog.jsx
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: 確認ダイアログ コンポーネント
// ===================================================

import Settings from "./components/SettingsComponents";
import { useLanguage } from "./useLanguage";
import "./confirm-dialog.css";
import Button from "../../common/ui/Button";

export default function ConfirmDialog({
    title,
    description,

    confirmText,
    cancelText,

    danger = false,

    onConfirm,
    onClose,
}) {
    const { common } = useLanguage();

    return (
        <div className="confirm-dialog">
            <Settings.Title>{title}</Settings.Title>

            <Settings.Description>{description}</Settings.Description>

            <Settings.Divider />

            <Settings.Row>
                <Button variant="secondary" onClick={onClose}>
                    {cancelText ?? common.cancel}
                </Button>

                <Button variant={danger ? "danger" : "primary"} onClick={onConfirm}>
                    {confirmText ?? common.confirm}
                </Button>
            </Settings.Row>
        </div>
    );
}

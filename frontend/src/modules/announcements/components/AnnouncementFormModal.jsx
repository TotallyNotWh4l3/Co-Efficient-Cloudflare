import Button from "../../../common/ui/Button";
import FormField from "../../../common/ui/FormField";
import TextArea from "../../../common/ui/TextArea";
import TextInput from "../../../common/ui/TextInput";

// ===================================================
// ファイル名: AnnouncementFormModal.jsx
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: お知らせフォームモーダルコンポーネント
// ===================================================

import Checkbox from "../../../common/ui/Checkbox";
import Dialog from "../../../common/ui/Dialog";
import { Pin } from "lucide-react";
import { useLanguage } from "../../settings/useLanguage";
import { CATEGORY_CONFIG } from "../../../shared/constants/modules/announcementConstants";

export default function AnnouncementFormModal({
    editingId,
    busy = false,
    errorMessage,
    formTitle,
    formContent,
    formCategories,
    formIsPinned,
    onTitleChange,
    onContentChange,
    onToggleCategory,
    onPinnedChange,
    onSubmit,
    onClose,
}) {
    const lang = useLanguage();
    const t = lang.modules.announcement;
    const f = t.form;

    return (
        <Dialog busy={busy} onClose={onClose} title={editingId ? f.titleEdit : f.titleCreate} className="ann-form-dialog">
            <div className="ann-form-dialog__body">
                <form onSubmit={onSubmit} className="ann-form">
                    <FormField label={f.titleField} required>
                            <TextInput
                            type="text"
                            required
                            placeholder={f.titlePlaceholder}
                            value={formTitle}
                            onChange={(e) => onTitleChange(e.target.value)}
                            className="ann-input"
                        />
                        </FormField>

                    <div>
                        <label className="ann-label">{f.categoriesField}</label>
                        <div className="ann-tag-picker">
                            {Object.entries(CATEGORY_CONFIG).map(([id, cfg]) => {
                                const isSel = formCategories.includes(id);
                                return (
                                    <button
                                        type="button"
                                        key={id}
                                        onClick={() => onToggleCategory(id)}
                                        className={`ann-tag-pick ${cfg.className} ${isSel ? "selected" : ""}`}
                                    >
                                        {t.categories[id]}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="ann-pin-row">
                        <span className="ann-pin-hint">
                            {formCategories.includes("urgent") ? f.pinAutoHint : f.pinManualHint}
                        </span>
                        <Checkbox
                            className="ann-checkbox-label"
                            label={
                                <>
                                    <Pin className="icon-xs ann-pin-icon" />
                                    {f.pinBulletin}
                                </>
                            }
                            disabled={formCategories.includes("urgent")}
                            checked={formCategories.includes("urgent") || formIsPinned}
                            onCheckedChange={(checked) => onPinnedChange(checked)}
                        />
                    </div>

                    <FormField className="ann-form-grow" label={f.contentField} required>
                            <TextArea
                            required
                            rows={4}
                            placeholder={f.contentPlaceholder}
                            value={formContent}
                            onChange={(e) => onContentChange(e.target.value)}
                            className="ann-textarea"
                        />
                        </FormField>

                    {errorMessage && <p role="alert">{errorMessage}</p>}
                    <div className="ann-form-actions">
                        <Button disabled={busy} variant="secondary" type="button" className="ann-btn-secondary" onClick={onClose}>
                            {f.cancel}
                        </Button>
                        <Button disabled={busy} variant="primary" type="submit" className="ann-btn-primary">
                            {editingId ? f.update : f.publish}
                        </Button>
                    </div>
                </form>
            </div>
        </Dialog>
    );
}


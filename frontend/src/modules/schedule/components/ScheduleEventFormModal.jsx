import Button from "../../../common/ui/Button";
import FormField from "../../../common/ui/FormField";
import TextArea from "../../../common/ui/TextArea";
import TextInput from "../../../common/ui/TextInput";
// ===================================================
// ファイル名: ScheduleEventFormModal.jsx
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: スケジュールイベントフォームモーダル コンポーネント
// ===================================================

import Dialog from "../../../common/ui/Dialog";
import { useState } from "react";
import { X, Trash2, Clock, Plus } from "lucide-react";
import { useLanguage } from "../../settings/useLanguage";
import ScheduleTagPicker from "./ScheduleTagPicker";
import DatePicker from "../../../common/ui/DatePicker";
import TimePicker from "../../../common/ui/TimePicker";

export default function ScheduleEventFormModal({
    mode,
    initialValues,
    authorName,
    tags,
    onClose,
    onSubmit,
    onDelete,
    onCreateTag,
}) {
    const lang = useLanguage();
    const t = lang.modules.schedule.form;

    const [form, setForm] = useState(initialValues);
    const [submitting, setSubmitting] = useState(false);
    const [newTag, setNewTag] = useState(null); // { name, color } while creating

    const createTag = async () => {
        const name = newTag.name.trim();
        if (!name) return;
        try {
            const tag = await onCreateTag(name, newTag.color);
            setForm((f) => (f.tags.includes(tag.id) ? f : { ...f, tags: [...f.tags, tag.id] }));
            setNewTag(null);
        } catch (err) {
            console.error("[ScheduleEventFormModal] Tag create failed:", err);
        }
    };

    const isEndValid = `${form.endDate}T${form.endTime}` >= `${form.eventDate}T${form.eventTime}`;

    // Moving the start moves the end along if it would fall before it.
    const setStart = (changes) =>
        setForm((f) => {
            const next = { ...f, ...changes };
            if (`${next.endDate}T${next.endTime}` < `${next.eventDate}T${next.eventTime}`) {
                next.endDate = next.eventDate;
                next.endTime = next.eventTime;
            }
            return next;
        });

    const toggleTag = (tagId) => {
        setForm((f) => {
            const has = f.tags.includes(tagId);
            return { ...f, tags: has ? f.tags.filter((t) => t !== tagId) : [...f.tags, tagId] };
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.title.trim() || !isEndValid) return;
        setSubmitting(true);
        try {
            await onSubmit(form);
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!window.confirm(t.confirmDelete)) return;
        setSubmitting(true);
        try {
            await onDelete();
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog className="sch-form-dialog" onClose={onClose} busy={submitting} guardEdits title={mode === "edit" ? t.titleEdit : t.titleAdd}>
            <div className="sch-form-dialog__body">
                <form className="sch-form" onSubmit={handleSubmit}>
                    <FormField label={t.titleField} required>
                        <TextInput
                            className="sch-input"
                            type="text"
                            required
                            value={form.title}
                            onChange={(e) => setForm({ ...form, title: e.target.value })}
                            placeholder={t.titlePlaceholder}
                        />
                    </FormField>

                    <FormField label={t.subtitleField}>
                        <TextInput
                            className="sch-input"
                            type="text"
                            value={form.subtitle}
                            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                            placeholder={t.subtitlePlaceholder}
                        />
                    </FormField>

                    <div>
                        <label className="sch-label">{t.startField}</label>
                        <div className="sch-form-row">
                            <DatePicker
                                value={form.eventDate}
                                onChange={(eventDate) => setStart({ eventDate })}
                            />
                            <TimePicker
                                label={t.startField}
                                value={form.eventTime}
                                onChange={(eventTime) => setStart({ eventTime })}
                            />
                        </div>
                    </div>

                    <div>
                        <label className="sch-label">{t.endField}</label>
                        <div className="sch-form-row">
                            <DatePicker
                                value={form.endDate}
                                min={form.eventDate}
                                onChange={(endDate) => setForm({ ...form, endDate })}
                            />
                            <TimePicker
                                label={t.endField}
                                value={form.endTime}
                                onChange={(endTime) => setForm({ ...form, endTime })}
                            />
                        </div>
                        {!isEndValid && <p className="sch-error-text">{t.endBeforeStart}</p>}
                    </div>

                    <div>
                        <label className="sch-label">{t.tagsField}</label>
                        <ScheduleTagPicker
                            tags={tags}
                            selectedTags={form.tags}
                            onToggle={toggleTag}
                        />
                        {onCreateTag && !newTag && (
                            <Button variant="secondary"
                                type="button"
                                className="sch-btn-secondary sch-new-tag-btn"
                                onClick={() => setNewTag({ name: "", color: "#3b82f6" })}
                            >
                                <Plus className="icon-xs" />
                                <span>{t.createTag}</span>
                            </Button>
                        )}
                        {newTag && (
                            <div className="sch-new-tag">
                                <TextInput
                                    className="sch-input"
                                    autoFocus
                                    value={newTag.name}
                                    placeholder={lang.modules.schedule.tagManager.namePlaceholder}
                                    onChange={(e) => setNewTag({ ...newTag, name: e.target.value })}
                                    onKeyDown={(e) => {
                                        if (e.key !== "Enter") return;
                                        e.preventDefault(); // don't submit the event
                                        createTag();
                                    }}
                                />
                                <input
                                    type="color"
                                    className="sch-color-input"
                                    value={newTag.color}
                                    onChange={(e) => setNewTag({ ...newTag, color: e.target.value })}
                                />
                                <Button variant="primary" type="button" className="sch-btn-primary" onClick={createTag}>
                                    {lang.modules.schedule.tagManager.add}
                                </Button>
                                <button
                                    type="button"
                                    className="sch-icon-btn"
                                    aria-label={t.cancel}
                                    onClick={() => setNewTag(null)}
                                >
                                    <X className="icon-xs" />
                                </button>
                            </div>
                        )}
                        {form.tags.length > 0 && (
                            <p className="sch-tag-priority-hint">{t.tagPriorityHint}</p>
                        )}
                    </div>

                    <FormField label={t.descriptionField}>
                        <TextArea
                            className="sch-textarea"
                            rows={3}
                            value={form.description}
                            onChange={(e) => setForm({ ...form, description: e.target.value })}
                            placeholder={t.descriptionPlaceholder}
                        />
                    </FormField>

                    {mode === "edit" && authorName && (
                        <p className="sch-meta-line">
                            <Clock className="icon-xxs" /> {t.addedBy} {authorName}
                        </p>
                    )}

                    <div className="sch-form-actions">
                        {mode === "edit" && onDelete ? (
                            <Button variant="danger"
                                type="button"
                                className="sch-btn-danger"
                                onClick={handleDelete}
                                disabled={submitting}
                            >
                                <Trash2 className="icon-xs" />
                                <span>{t.delete}</span>
                            </Button>
                        ) : (
                            <div />
                        )}
                        <div className="sch-form-actions-right">
                            <Button variant="secondary" type="button" className="sch-btn-secondary" disabled={submitting} onClick={onClose}>
                                {t.cancel}
                            </Button>
                            <Button variant="primary" type="submit" className="sch-btn-primary" disabled={submitting || !isEndValid}>
                                {mode === "edit" ? t.saveChanges : t.addEvent}
                            </Button>
                        </div>
                    </div>
                </form>
            </div>
        </Dialog>
    );
}

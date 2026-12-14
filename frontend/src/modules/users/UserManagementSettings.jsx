
// ===================================================
// ファイル名: UserManagementSettings.jsx
// 作成日: 2026/08/27
// 作成者: ゴンザガ　ウェイン
// 概要: ユーザー管理設定ページ コンポーネント
// ===================================================

import { useState } from "react";
import { Users, Trash2, KeyRound } from "lucide-react";

import "./user-management-settings.css";

import useUsers from "./useUsers";
import { useAuth } from "../auth/useAuth";
import { useLanguage } from "../settings/useLanguage";

import Settings from "../settings/components/SettingsComponents";
import BatchUserSettings from "./BatchUserSettings";
import SetPasswordDialog from "../settings/SetPasswordDialog";
import { ROLE_ORDER, rankOf } from "../../shared/utils/roles";
import Button from "../../common/ui/Button";
import TextInput from "../../common/ui/TextInput";
import Select from "../../common/ui/Select";
import Notice from "../../common/ui/Notice";
import Tooltip from "../../common/ui/Tooltip";

export default function UserManagementSettings() {
    const { users, isLoading, error, reload, createUser, createUsersBatch, updateUserRole, updateUserPassword, deleteUser } =
        useUsers();
    const { user: currentUser } = useAuth();

    const T = useLanguage();
    const copy = T?.settings?.users ?? {};
    const roleLabels = copy.roles ?? {
        guest: "Guest",
        user: "User",
        manager: "Manager",
        moderator: "Moderator",
        admin: "Admin",
    };
    const passwordCopy = copy.setPassword ?? {};

    // Nobody can grant a role above their own (the server checks this too).
    const myRank = rankOf(currentUser);
    const ALL_ROLE_OPTIONS = ROLE_ORDER.map((id) => ({ id, label: roleLabels[id] ?? id }));
    const ROLE_OPTIONS = ALL_ROLE_OPTIONS.filter((option) => rankOf(option.id) <= myRank);
    const isAboveMe = (u) => rankOf(u.role) > myRank;

    const [form, setForm] = useState({ username: "", password: "", role: "user" });
    const [formError, setFormError] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [passwordDialogUser, setPasswordDialogUser] = useState(null);
    const [passwordToast, setPasswordToast] = useState("");

    const handleCreate = async (e) => {
        e.preventDefault();
        setFormError(null);

        if (!form.username.trim() || !form.password) {
            setFormError(copy.addUser?.validationError);
            return;
        }

        setSubmitting(true);
        try {
            await createUser(form);
            setForm({ username: "", password: "", role: "user" });
        } catch (err) {
            setFormError(err.response?.data?.message || copy.addUser.genericError);
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (id, username) => {
        const confirmText = copy.delete.confirm.replace("{username}", username);
        if (!window.confirm(confirmText)) return;
        try {
            await deleteUser(id);
        } catch (err) {
            alert(err.response?.data?.message || copy.delete.genericError);
        }
    };

    const handleSetPassword = async (password) => {
        await updateUserPassword(passwordDialogUser.id, password);
        const username = passwordDialogUser.username;
        setPasswordDialogUser(null);
        setPasswordToast(
            passwordCopy.successToast.replace(
                "{username}",
                username,
            ),
        );
        setTimeout(() => setPasswordToast(""), 3000);
    };

    return (
        <div className="user-mgmt-settings">
            <Settings.Title Icon={Users}>{copy.title}</Settings.Title>
            <Settings.Description>
                {copy.description}
            </Settings.Description>

            <Settings.Divider mod="thick" />

            <Settings.Section>
                <Settings.SectionTitle>{copy.addUser?.title}</Settings.SectionTitle>

                <form onSubmit={handleCreate} className="user-mgmt-settings__form">
                    <Settings.Row>
                        <Settings.RowContent>
                            <Settings.RowLabel>
                                {copy.addUser?.usernameLabel}
                            </Settings.RowLabel>
                        </Settings.RowContent>
                        <TextInput
                            value={form.username}
                            onChange={(e) => setForm({ ...form, username: e.target.value })}
                            placeholder={copy.addUser?.usernamePlaceholder}
                        />
                    </Settings.Row>

                    <Settings.Row>
                        <Settings.RowContent>
                            <Settings.RowLabel>
                                {copy.addUser?.passwordLabel}
                            </Settings.RowLabel>
                        </Settings.RowContent>
                        <TextInput
                            type="password"
                            value={form.password}
                            onChange={(e) => setForm({ ...form, password: e.target.value })}
                            placeholder={copy.addUser?.passwordPlaceholder}
                        />
                    </Settings.Row>

                    <Settings.Row className="settings__row--stacked">
                        <Settings.RowContent>
                            <Settings.RowLabel>
                                {copy.addUser?.roleLabel}
                            </Settings.RowLabel>
                        </Settings.RowContent>
                        <Select
                            options={ROLE_OPTIONS}
                            value={form.role}
                            onValueChange={(e) => setForm({ ...form, role: e })}
                        />
                    </Settings.Row>

                    {formError && <Notice tone="error">{formError}</Notice>}

                    <Button type="submit" disabled={submitting}>
                        {submitting
                            ? (copy.addUser?.submitting)
                            : (copy.addUser?.submit)}
                    </Button>
                </form>
            </Settings.Section>

            <Settings.Divider />

            <BatchUserSettings
                copy={copy}
                roleOptions={ROLE_OPTIONS}
                users={users}
                createUsersBatch={createUsersBatch}
                onChanged={() => reload({ silent: true })}
            />

            <Settings.Section>
                <Settings.SectionTitle>{copy.allUsers?.title}</Settings.SectionTitle>

                {passwordToast && (
                    <Settings.Description className="user-mgmt-settings__toast">
                        {passwordToast}
                    </Settings.Description>
                )}

                {isLoading ? (
                    <Settings.Description>
                        {copy.allUsers?.loading}
                    </Settings.Description>
                ) : error ? (
                    <Settings.Description>{error}</Settings.Description>
                ) : (
                    users.map((u) => (
                        <Settings.Row key={u.id}>
                            <Settings.RowContent>
                                <Settings.RowLabel>{u.username}</Settings.RowLabel>
                                <Settings.RowDescription>
                                    {(copy.allUsers?.joined).replace(
                                        "{date}",
                                        new Date(u.created_at).toLocaleDateString(),
                                    )}
                                </Settings.RowDescription>
                            </Settings.RowContent>

                            <Select
                                options={isAboveMe(u) ? ALL_ROLE_OPTIONS : ROLE_OPTIONS}
                                value={u.role}
                                disabled={u.id === currentUser?.id || isAboveMe(u)}
                                onValueChange={(e) =>
                                    updateUserRole(u.id, e).catch((err) =>
                                        setFormError(
                                            err.response?.data?.message || copy.addUser?.genericError,
                                        ),
                                    )
                                }
                            />

                            <Tooltip label={passwordCopy.buttonTitle}>
                                <button
                                    className="user-mgmt-settings__password-btn"
                                    onClick={() => setPasswordDialogUser(u)}
                                    aria-label={passwordCopy.buttonTitle}
                                >
                                    <KeyRound size={16} />
                                </button>
                            </Tooltip>

                            <Tooltip label={copy.delete?.title}>
                                <button
                                    className="user-mgmt-settings__delete-btn"
                                    disabled={u.id === currentUser?.id || isAboveMe(u)}
                                    onClick={() => handleDelete(u.id, u.username)}
                                    aria-label={copy.delete?.title}
                                >
                                    <Trash2 size={16} />
                                </button>
                            </Tooltip>
                        </Settings.Row>
                    ))
                )}
            </Settings.Section>

            {passwordDialogUser && (
                <SetPasswordDialog
                    username={passwordDialogUser.username}
                    onConfirm={handleSetPassword}
                    onClose={() => setPasswordDialogUser(null)}
                />
            )}
        </div>
    );
}

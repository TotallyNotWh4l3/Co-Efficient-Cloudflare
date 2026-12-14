import FormField from "../../common/ui/FormField";
// ===================================================
// ファイル名: AccountSettings.jsx
// 概要: アカウント設定ページ (設定 > アカウント)。表示名、アイコン、パスワードの変更。
//       パスワード変更後はサーバーが返す新しいトークンを保存する (古いトークンは無効になる)。
// ===================================================

import { useRef, useState } from "react";
import { LockKeyhole, UserRound } from "lucide-react";

import "./account-settings.css";

import { changePassword, removeIcon, updateDisplayName, uploadIcon } from "./accountService";
import { isAcceptedImage, resizeToIcon } from "./imageResize";
import UserAvatar from "./UserAvatar";
import { useAuth } from "../auth/useAuth";
import { useLanguage } from "../settings/useLanguage";

import Settings from "../settings/components/SettingsComponents";
import Button from "../../common/ui/Button";
import TextInput from "../../common/ui/TextInput";
import Notice from "../../common/ui/Notice";

export default function AccountSettings() {
    const { user, replaceToken, refreshUser } = useAuth();
    const copy = useLanguage()?.settings?.account ?? {};
    const profile = copy.profile ?? {};
    const icon = copy.icon ?? {};
    const pw = copy.password ?? {};

    // ---- display name ----
    const [displayName, setDisplayName] = useState(user?.displayName ?? user?.username ?? "");
    const [nameBusy, setNameBusy] = useState(false);
    const [nameMessage, setNameMessage] = useState(null);

    const handleName = async (e) => {
        e.preventDefault();
        setNameMessage(null);
        const trimmed = displayName.trim();
        if (!trimmed || trimmed.length > 64) {
            setNameMessage({ error: profile.invalid });
            return;
        }
        setNameBusy(true);
        try {
            await updateDisplayName(trimmed);
            await refreshUser();
            setNameMessage({ ok: profile.saved });
        } catch (err) {
            setNameMessage({ error: err.response?.data?.message || profile.genericError });
        } finally {
            setNameBusy(false);
        }
    };

    // ---- icon ----
    const fileInput = useRef(null);
    const [iconBusy, setIconBusy] = useState(false);
    const [iconMessage, setIconMessage] = useState(null);

    const iconError = (err) =>
        err.response?.status === 501 ? icon.unavailable : err.response?.data?.message || icon.genericError;

    const handleFile = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = ""; // allows choosing the same file again
        if (!file) return;
        setIconMessage(null);
        if (!isAcceptedImage(file)) {
            setIconMessage({ error: icon.notImage });
            return;
        }
        setIconBusy(true);
        try {
            const blob = await resizeToIcon(file);
            if (!blob) {
                setIconMessage({ error: icon.tooLarge });
                return;
            }
            await uploadIcon(blob);
            await refreshUser();
            setIconMessage({ ok: icon.saved });
        } catch (err) {
            setIconMessage({ error: iconError(err) });
        } finally {
            setIconBusy(false);
        }
    };

    const handleRemoveIcon = async () => {
        setIconMessage(null);
        setIconBusy(true);
        try {
            await removeIcon();
            await refreshUser();
            setIconMessage({ ok: icon.removed });
        } catch (err) {
            setIconMessage({ error: iconError(err) });
        } finally {
            setIconBusy(false);
        }
    };

    // ---- password ----
    const [current, setCurrent] = useState("");
    const [next, setNext] = useState("");
    const [confirm, setConfirm] = useState("");
    const [pwBusy, setPwBusy] = useState(false);
    const [pwMessage, setPwMessage] = useState(null);

    const handlePassword = async (e) => {
        e.preventDefault();
        setPwMessage(null);
        if (next.length < 8) {
            setPwMessage({ error: pw.tooShort });
            return;
        }
        if (next !== confirm) {
            setPwMessage({ error: pw.mismatch });
            return;
        }
        setPwBusy(true);
        try {
            const { token } = await changePassword(current, next);
            replaceToken(token); // the old token no longer works
            setCurrent("");
            setNext("");
            setConfirm("");
            setPwMessage({ ok: pw.changed });
        } catch (err) {
            setPwMessage({ error: err.response?.data?.message || pw.genericError });
        } finally {
            setPwBusy(false);
        }
    };

    const note = (message) =>
        message && (
            <Notice tone={message.error ? "error" : "success"}>
                {message.error ?? message.ok}
            </Notice>
        );

    return (
        <div className="account-settings">
            <Settings.Title Icon={UserRound}>{copy.title}</Settings.Title>
            <Settings.Description>{copy.description}</Settings.Description>

            <Settings.Divider mod="thick" />

            <Settings.Section>
                <Settings.SectionTitle>{profile.title}</Settings.SectionTitle>

                <div className="account-settings__profile">
                    <div className="account-settings__avatar">
                        <div className="account-settings__avatar-frame">
                            <UserAvatar user={user} size={user?.icon ? 80 : 48} />
                        </div>
                        <input
                            ref={fileInput}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            hidden
                            onChange={handleFile}
                        />
                        <div className="account-settings__actions">
                            <Button type="button" disabled={iconBusy} onClick={() => fileInput.current?.click()}>
                                {iconBusy ? icon.uploading : icon.upload}
                            </Button>
                            {user?.icon && (
                                <Button type="button" variant="secondary" disabled={iconBusy} onClick={handleRemoveIcon}>
                                    {icon.remove}
                                </Button>
                            )}
                        </div>
                        <Settings.Description>{icon.description}</Settings.Description>
                        {note(iconMessage)}
                    </div>
                    <form onSubmit={handleName} className="account-settings__form">
                        <div className="account-settings__identifier">
                            <Settings.RowLabel>{profile.usernameLabel}</Settings.RowLabel>
                            <div className="account-settings__username">
                                <code>{user?.username}</code>
                                <span className="account-settings__readonly">
                                    <LockKeyhole size={14} aria-hidden="true" />
                                    {profile.usernameReadOnly}
                                </span>
                            </div>
                        </div>
                        <FormField label={profile.displayNameLabel}>
                            <TextInput
                                value={displayName}
                                maxLength={64}
                                onChange={(e) => setDisplayName(e.target.value)}
                            />
                        </FormField>
                        {note(nameMessage)}
                        <div className="account-settings__actions account-settings__actions--end">
                            <Button type="submit" disabled={nameBusy}>
                                {nameBusy ? profile.saving : profile.save}
                            </Button>
                        </div>
                    </form>
                </div>
            </Settings.Section>

            <Settings.Divider />

            <Settings.Section>
                <Settings.SectionTitle>{pw.title}</Settings.SectionTitle>

                <form onSubmit={handlePassword} className="account-settings__form">
                    <FormField label={pw.currentLabel}>
                        <TextInput
                            type="password"
                            autoComplete="current-password"
                            value={current}
                            onChange={(e) => setCurrent(e.target.value)}
                        />
                    </FormField>

                    <div className="account-settings__password-pair">
                        <FormField label={pw.newLabel}>
                            <TextInput
                                type="password"
                                autoComplete="new-password"
                                value={next}
                                placeholder={pw.newPlaceholder}
                                onChange={(e) => setNext(e.target.value)}
                            />
                        </FormField>

                        <FormField label={pw.confirmLabel}>
                            <TextInput
                                type="password"
                                autoComplete="new-password"
                                value={confirm}
                                onChange={(e) => setConfirm(e.target.value)}
                            />
                        </FormField>

                    </div>
                    {note(pwMessage)}
                    <div className="account-settings__actions account-settings__actions--end">
                        <Button type="submit" disabled={pwBusy || !current}>
                            {pwBusy ? pw.submitting : pw.submit}
                        </Button>
                    </div>
                </form>
            </Settings.Section>
        </div>
    );
}

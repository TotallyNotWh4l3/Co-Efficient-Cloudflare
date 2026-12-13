// ===================================================
// ファイル名: ProfileSettings.jsx
// 概要: プロフィール設定ページ (設定 > プロフィール)。User 以上。
//       表示名・アイコン・パスワードの変更。
// ===================================================

import { useState } from "react";
import { UserRound } from "lucide-react";

import "./profile-settings.css";

import API from "../../shared/api/apiClient";
import { useAuth } from "../auth/useAuth";
import { useLanguage } from "../settings/useLanguage";
import { useUserIcon } from "./useUserIcon";

import Settings from "../settings/components/SettingsComponents";

const ICON_SIZE = 256;

// Centre-crops to a square and shrinks, so the upload stays far below the server's limit.
async function toIcon(file) {
    const image = await createImageBitmap(file);
    const side = Math.min(image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = ICON_SIZE;

    const context = canvas.getContext("2d");
    context.fillStyle = "#fff"; // JPEG has no transparency
    context.fillRect(0, 0, ICON_SIZE, ICON_SIZE);
    context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, ICON_SIZE, ICON_SIZE);
    image.close();

    return new Promise((resolve, reject) =>
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), "image/jpeg", 0.85),
    );
}

export default function ProfileSettings() {
    const { user, refreshUser, replaceToken } = useAuth();
    const copy = useLanguage().settings?.profile ?? {};

    const [name, setName] = useState(user.displayName ?? user.username);
    const [passwords, setPasswords] = useState({ current: "", next: "", again: "" });
    const iconUrl = useUserIcon(user);
    const [message, setMessage] = useState(null); // { text, isError }
    const [busy, setBusy] = useState(false);

    const run = async (action, done) => {
        setMessage(null);
        setBusy(true);
        try {
            await action();
            setMessage({ text: done });
        } catch (err) {
            const text = err.response?.status === 501 ? copy.noStorage : err.response?.data?.message;
            setMessage({ text: text || copy.genericError, isError: true });
        } finally {
            setBusy(false);
        }
    };

    const saveName = (event) => {
        event.preventDefault();
        run(async () => {
            await API.patch("/users/me", { displayName: name.trim() });
            await refreshUser();
        }, copy.nameSaved);
    };

    const uploadIcon = (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;

        run(async () => {
            const blob = await toIcon(file);
            await API.put("/users/me/icon", blob, { headers: { "Content-Type": blob.type } });
            await refreshUser();
        }, copy.iconSaved);
    };

    const removeIcon = () =>
        run(async () => {
            await API.delete("/users/me/icon");
            await refreshUser();
        }, copy.iconRemoved);

    const changePassword = (event) => {
        event.preventDefault();
        if (passwords.next !== passwords.again) {
            setMessage({ text: copy.mismatch, isError: true });
            return;
        }

        run(async () => {
            const { data } = await API.patch("/users/me/password", {
                currentPassword: passwords.current,
                newPassword: passwords.next,
            });
            replaceToken(data.token); // the old token stopped working
            setPasswords({ current: "", next: "", again: "" });
        }, copy.passwordSaved);
    };

    const passwordField = (key, label, autoComplete) => (
        <Settings.TextInput
            type="password"
            value={passwords[key]}
            placeholder={label}
            aria-label={label}
            autoComplete={autoComplete}
            minLength={key === "current" ? undefined : 8}
            maxLength={200}
            required
            onChange={(e) => setPasswords((prev) => ({ ...prev, [key]: e.target.value }))}
        />
    );

    return (
        <div className="profile-settings">
            <Settings.Title Icon={UserRound}>{copy.title}</Settings.Title>
            <Settings.Description>{user.username}</Settings.Description>
            <Settings.Divider mod="thick" />

            {message && (
                <p
                    className={`profile-settings__message${message.isError ? " profile-settings__message--error" : ""}`}
                    role="status"
                >
                    {message.text}
                </p>
            )}

            <Settings.Section>
                <Settings.SectionTitle>{copy.icon}</Settings.SectionTitle>
                <div className="profile-settings__row">
                    {iconUrl ? (
                        <img className="profile-settings__icon" src={iconUrl} alt="" />
                    ) : (
                        <UserRound className="profile-settings__icon" />
                    )}
                    <label className="settings__button settings__button--primary">
                        {copy.upload}
                        <input
                            className="profile-settings__file"
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            disabled={busy}
                            onChange={uploadIcon}
                        />
                    </label>
                    {user.icon && (
                        <Settings.Button type="button" variant="secondary" disabled={busy} onClick={removeIcon}>
                            {copy.remove}
                        </Settings.Button>
                    )}
                </div>
            </Settings.Section>

            <Settings.Divider />

            <Settings.Section>
                <Settings.SectionTitle>{copy.displayName}</Settings.SectionTitle>
                <form className="profile-settings__row" onSubmit={saveName}>
                    <Settings.TextInput
                        value={name}
                        maxLength={64}
                        aria-label={copy.displayName}
                        onChange={(e) => setName(e.target.value)}
                    />
                    <Settings.Button type="submit" disabled={busy || !name.trim()}>
                        {copy.save}
                    </Settings.Button>
                </form>
            </Settings.Section>

            <Settings.Divider />

            <Settings.Section>
                <Settings.SectionTitle>{copy.password}</Settings.SectionTitle>
                <form className="profile-settings__row" onSubmit={changePassword}>
                    {passwordField("current", copy.currentPassword, "current-password")}
                    {passwordField("next", copy.newPassword, "new-password")}
                    {passwordField("again", copy.repeatPassword, "new-password")}
                    <Settings.Button type="submit" disabled={busy}>
                        {copy.changePassword}
                    </Settings.Button>
                </form>
            </Settings.Section>
        </div>
    );
}

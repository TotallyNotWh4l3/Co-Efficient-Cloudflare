// ===================================================
// ファイル名: GuestAccessSettings.jsx
// 概要: ゲストアクセス設定ページ (設定 > ゲスト)。Moderator 以上。
//       ゲストセッションを作り、QRコードを表示する。コードは作成時の1回しか表示されない
//       (サーバーはハッシュしか保存しない)。QRのリンクは <origin>/#guest=<code>。
// ===================================================

import { useCallback, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { QrCode, Trash2 } from "lucide-react";

import "./guest-access-settings.css";

import { createSession, getSessions, revokeSession } from "./guestService";
import { getNetworks } from "../network/networkService";
import { useAuth } from "../auth/useAuth";
import { useLanguage } from "../settings/useLanguage";

import Settings from "../settings/components/SettingsComponents";
import Button from "../../common/ui/Button";
import TextInput from "../../common/ui/TextInput";
import Select from "../../common/ui/Select";
import Notice from "../../common/ui/Notice";

const DURATION_HOURS = { never: null, h8: 8, h24: 24, d7: 168 };

export default function GuestAccessSettings() {
    const { user } = useAuth();
    const copy = useLanguage()?.settings?.guest ?? {};
    const form = copy.create ?? {};
    const result = copy.result ?? {};
    const list = copy.sessions ?? {};

    const [sessions, setSessions] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [listError, setListError] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);
    const [subNetworkOptions, setSubNetworkOptions] = useState([]);

    const [name, setName] = useState("");
    const [duration, setDuration] = useState("h24");
    const [chosenSubs, setChosenSubs] = useState([]);
    const [useMyLayout, setUseMyLayout] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState(null);

    const [created, setCreated] = useState(null); // { name, link }
    const [copied, setCopied] = useState(false);

    const reload = useCallback(() => setReloadKey((k) => k + 1), []);

    useEffect(() => {
        let cancelled = false;

        getSessions()
            .then((data) => {
                if (cancelled) return;
                setSessions(data);
                setListError(null);
            })
            .catch(() => !cancelled && setListError(list.loadError))
            .finally(() => !cancelled && setIsLoading(false));

        return () => {
            cancelled = true;
        };
    }, [reloadKey, list.loadError]);

    // Only direct sub-networks of the active network can be added to a session.
    useEffect(() => {
        let cancelled = false;

        getNetworks()
            .then((all) => {
                if (!cancelled) setSubNetworkOptions(all.filter((n) => n.parentId === user?.networkId));
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [user?.networkId]);

    const is247 = DURATION_HOURS[duration] === null;

    const toggleSub = (id) =>
        setChosenSubs((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

    const handleCreate = async (event) => {
        event.preventDefault();
        setFormError(null);

        if (!name.trim()) {
            setFormError(form.nameRequired);
            return;
        }

        setSubmitting(true);
        try {
            const payload = { name: name.trim() };
            const hours = DURATION_HOURS[duration];
            if (hours !== null) payload.expiresInHours = hours;
            if (!is247 && chosenSubs.length > 0) payload.subNetworks = chosenSubs;
            if (useMyLayout) payload.layout = "mine";

            const session = await createSession(payload);

            setCreated({
                name: session.name,
                link: `${window.location.origin}/#guest=${session.code}`,
            });
            setCopied(false);
            setName("");
            setChosenSubs([]);
            reload();
        } catch (err) {
            setFormError(err.response?.data?.message || form.genericError);
        } finally {
            setSubmitting(false);
        }
    };

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(created.link);
            setCopied(true);
        } catch {
            // The link is also in the text box, so it can be copied by hand.
        }
    };

    const handleRevoke = async (session) => {
        if (!window.confirm((list.confirm ?? "").replace("{name}", session.name))) return;

        try {
            await revokeSession(session.id);
            reload();
        } catch {
            alert(list.genericError);
        }
    };

    const statusOf = (s) => (s.revokedAt ? "revoked" : s.active ? "active" : "expired");

    return (
        <div className="guest-settings">
            <Settings.Title Icon={QrCode}>{copy.title}</Settings.Title>
            <Settings.Description>{copy.description}</Settings.Description>

            <Settings.Divider mod="thick" />

            {created && (
                <>
                    <Settings.Section>
                        <Settings.SectionTitle>
                            {result.title} · {created.name}
                        </Settings.SectionTitle>

                        <div className="guest-settings__qr">
                            <QRCodeSVG value={created.link} size={224} marginSize={2} level="M" />
                        </div>

                        <TextInput
                            type="text"
                            readOnly
                            value={created.link}
                            onFocus={(e) => e.target.select()}
                            aria-label={result.link}
                        />

                        <Notice tone="warning">{result.warning}</Notice>

                        <div className="guest-settings__actions">
                            <Button type="button" onClick={handleCopy}>
                                {copied ? result.copied : result.copy}
                            </Button>
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setCreated(null)}
                            >
                                {result.done}
                            </Button>
                        </div>
                    </Settings.Section>

                    <Settings.Divider />
                </>
            )}

            <Settings.Section>
                <Settings.SectionTitle>{form.title}</Settings.SectionTitle>

                <form onSubmit={handleCreate} className="guest-settings__form">
                    <Settings.Row>
                        <Settings.RowContent>
                            <Settings.RowLabel>{form.name}</Settings.RowLabel>
                        </Settings.RowContent>
                        <TextInput
                            value={name}
                            maxLength={100}
                            onChange={(e) => setName(e.target.value)}
                            placeholder={form.namePlaceholder}
                        />
                    </Settings.Row>

                    <Settings.Row>
                        <Settings.RowContent>
                            <Settings.RowLabel>{form.duration}</Settings.RowLabel>
                        </Settings.RowContent>
                        <Select
                            options={Object.keys(DURATION_HOURS).map((id) => ({
                                id,
                                label: form.durations?.[id] ?? id,
                            }))}
                            value={duration}
                            onValueChange={(e) => setDuration(e)}
                        />
                    </Settings.Row>

                    {subNetworkOptions.length > 0 && (
                        <fieldset className="guest-settings__subs" disabled={is247}>
                            <legend className="guest-settings__legend">{form.subNetworks}</legend>
                            {subNetworkOptions.map((n) => (
                                <label key={n.id} className="guest-settings__check">
                                    <input
                                        type="checkbox"
                                        checked={!is247 && chosenSubs.includes(n.id)}
                                        onChange={() => toggleSub(n.id)}
                                    />
                                    {n.name}
                                </label>
                            ))}
                            {is247 && <p className="guest-settings__note">{form.subNetworksNote}</p>}
                        </fieldset>
                    )}

                    <label className="guest-settings__check">
                        <input
                            type="checkbox"
                            checked={useMyLayout}
                            onChange={(e) => setUseMyLayout(e.target.checked)}
                        />
                        {form.useLayout}
                    </label>

                    {formError && <Notice tone="error">{formError}</Notice>}

                    <Button type="submit" disabled={submitting}>
                        {submitting ? form.submitting : form.submit}
                    </Button>
                </form>
            </Settings.Section>

            <Settings.Divider />

            <Settings.Section>
                <Settings.SectionTitle>{list.title}</Settings.SectionTitle>

                {isLoading ? (
                    <Settings.Description>{list.loading}</Settings.Description>
                ) : listError ? (
                    <Settings.Description>{listError}</Settings.Description>
                ) : sessions.length === 0 ? (
                    <Settings.Description>{list.empty}</Settings.Description>
                ) : (
                    sessions.map((s) => {
                        const status = statusOf(s);

                        return (
                            <Settings.Row key={s.id}>
                                <Settings.RowContent>
                                    <Settings.RowLabel>{s.name}</Settings.RowLabel>
                                    <Settings.RowDescription>
                                        {list.status?.[status]} ·{" "}
                                        {s.expiresAt
                                            ? (list.until ?? "").replace(
                                                  "{date}",
                                                  new Date(s.expiresAt).toLocaleString(),
                                              )
                                            : list.never}
                                    </Settings.RowDescription>
                                </Settings.RowContent>

                                <button
                                    className="guest-settings__revoke-btn"
                                    disabled={status !== "active"}
                                    onClick={() => handleRevoke(s)}
                                    title={list.revoke}
                                    aria-label={list.revoke}
                                >
                                    <Trash2 size={16} />
                                </button>
                            </Settings.Row>
                        );
                    })
                )}
            </Settings.Section>
        </div>
    );
}
